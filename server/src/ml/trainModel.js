import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as tf from '@tensorflow/tfjs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { DEFAULT_CATEGORIES } from '../models/Email.model.js';
import { EmailFeedback } from '../models/EmailFeedback.model.js';
import { logger } from '../utils/logger.util.js';
import { buildTrainingCorpus } from './datasetBuilder.js';
import {
  buildVocabulary,
  encodeAndPadSequence,
  DEFAULT_MAX_VOCAB_SIZE,
  DEFAULT_MAX_SEQ_LEN,
} from './vocabulary.js';
import { evaluatePredictions } from './evaluateModel.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const MODEL_DIR = path.resolve(__dirname, '../../saved_models/email_classifier');
export const MANIFEST_PATH = path.resolve(__dirname, '../../data/processed/dataset_manifest.json');

// Custom file system IOHandler for pure @tensorflow/tfjs in Node.js
const createFileSystemIOHandler = (targetDir) => ({
  save: async (modelArtifacts) => {
    await fs.mkdir(targetDir, { recursive: true });
    const weightDataBuffer = Buffer.from(modelArtifacts.weightData);
    const weightFileName = 'weights.bin';

    await fs.writeFile(path.join(targetDir, weightFileName), weightDataBuffer);

    const modelJson = {
      modelTopology: modelArtifacts.modelTopology,
      weightsManifest: [
        {
          paths: [weightFileName],
          weights: modelArtifacts.weightSpecs,
        },
      ],
    };

    await fs.writeFile(
      path.join(targetDir, 'model.json'),
      JSON.stringify(modelJson, null, 2),
      'utf-8'
    );

    return {
      modelArtifactsInfo: {
        dateSaved: new Date(),
        totalBytes: modelJson.weightsManifest[0].weights.reduce(
          (acc, w) => acc + w.size * 4,
          0
        ),
      },
    };
  },
});

const deterministicShuffle = (items, seed = 42) => {
  const arr = [...items];
  let state = seed;
  const nextRand = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };

  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

const createClassifierModel = (vocabSize, seqLen, numClasses) => {
  const model = tf.sequential();

  model.add(
    tf.layers.embedding({
      inputDim: vocabSize,
      outputDim: 32,
      inputLength: seqLen,
    })
  );

  model.add(tf.layers.globalAveragePooling1d());
  model.add(tf.layers.dropout({ rate: 0.25 }));
  model.add(
    tf.layers.dense({
      units: 32,
      activation: 'relu',
      kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }),
    })
  );
  model.add(tf.layers.dropout({ rate: 0.2 }));
  model.add(
    tf.layers.dense({
      units: numClasses,
      activation: 'softmax',
    })
  );

  model.compile({
    optimizer: tf.train.adam(0.005),
    loss: 'categoricalCrossentropy',
    metrics: ['accuracy'],
  });

  return model;
};

export const runTrainingPipeline = async ({
  epochs = 45,
  batchSize = 16,
  includeDbFeedback = true,
  markFeedbackTrained = false,
} = {}) => {
  const corpus = await buildTrainingCorpus({ includeDbFeedback });
  const shuffled = deterministicShuffle(corpus, 42);

  const splitIdx = Math.max(1, Math.floor(shuffled.length * 0.8));
  const trainRows = shuffled.slice(0, splitIdx);
  const valRows = shuffled.slice(splitIdx);

  const tokenToIndex = buildVocabulary(
    trainRows.map((r) => r.text),
    DEFAULT_MAX_VOCAB_SIZE
  );
  const vocabSize = Object.keys(tokenToIndex).length;
  const labels = [...DEFAULT_CATEGORIES];
  const labelToIndex = Object.fromEntries(labels.map((label, idx) => [label, idx]));

  const xTrainArr = trainRows.map((r) =>
    encodeAndPadSequence(r.text, tokenToIndex, DEFAULT_MAX_SEQ_LEN)
  );
  const yTrainIndices = trainRows.map((r) => labelToIndex[r.category] ?? labelToIndex.Other);

  const xValArr = valRows.map((r) =>
    encodeAndPadSequence(r.text, tokenToIndex, DEFAULT_MAX_SEQ_LEN)
  );
  const yValIndices = valRows.map((r) => labelToIndex[r.category] ?? labelToIndex.Other);

  const xsTrain = tf.tensor2d(xTrainArr, [xTrainArr.length, DEFAULT_MAX_SEQ_LEN], 'int32');
  const ysTrain = tf.oneHot(tf.tensor1d(yTrainIndices, 'int32'), labels.length);
  const xsVal = tf.tensor2d(xValArr, [xValArr.length, DEFAULT_MAX_SEQ_LEN], 'int32');
  const ysVal = tf.oneHot(tf.tensor1d(yValIndices, 'int32'), labels.length);

  const model = createClassifierModel(vocabSize, DEFAULT_MAX_SEQ_LEN, labels.length);

  await model.fit(xsTrain, ysTrain, {
    epochs,
    batchSize,
    validationData: [xsVal, ysVal],
    shuffle: true,
    verbose: 0,
  });

  const valProbsTensor = model.predict(xsVal);
  const valProbs = await valProbsTensor.array();
  const yPredIndices = valProbs.map((row) => {
    let bestIdx = 0;
    for (let i = 1; i < row.length; i += 1) {
      if (row[i] > row[bestIdx]) bestIdx = i;
    }
    return bestIdx;
  });

  const evaluation = evaluatePredictions(yValIndices, yPredIndices, labels);
  const feedbackCount = corpus.filter((r) => r.source === 'feedback').length;
  const modelVersion = `v1.${feedbackCount > 0 ? feedbackCount : 0}.0-tfjs`;

  await model.save(createFileSystemIOHandler(MODEL_DIR));

  const metadata = {
    modelVersion,
    trainedAt: new Date().toISOString(),
    maxSeqLen: DEFAULT_MAX_SEQ_LEN,
    vocabSize,
    labels,
    tokenToIndex,
    evaluation,
  };

  await fs.writeFile(
    path.join(MODEL_DIR, 'metadata.json'),
    JSON.stringify(metadata, null, 2),
    'utf-8'
  );

  await fs.mkdir(path.dirname(MANIFEST_PATH), { recursive: true });
  await fs.writeFile(
    MANIFEST_PATH,
    JSON.stringify(
      {
        modelVersion,
        totalSamples: corpus.length,
        trainSamples: trainRows.length,
        validationSamples: valRows.length,
        seedSamples: corpus.filter((r) => r.source === 'seed').length,
        feedbackSamples: feedbackCount,
        generatedAt: metadata.trainedAt,
      },
      null,
      2
    ),
    'utf-8'
  );

  if (markFeedbackTrained && mongoose.connection.readyState === 1) {
    await EmailFeedback.updateMany(
      { usedInTraining: false },
      { $set: { usedInTraining: true, trainedAt: new Date() } }
    );
  }

  xsTrain.dispose();
  ysTrain.dispose();
  xsVal.dispose();
  ysVal.dispose();
  valProbsTensor.dispose();
  model.dispose();

  return metadata;
};

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  (async () => {
    let connectedHere = false;
    try {
      if (env.mongodbUri && !env.mongodbUri.includes('<username>')) {
        await connectDB();
        connectedHere = true;
      }

      const summary = await runTrainingPipeline({
        epochs: 50,
        batchSize: 16,
        includeDbFeedback: connectedHere,
        markFeedbackTrained: connectedHere,
      });

      logger.info('TensorFlow.js email classifier training complete', {
        version: summary.modelVersion,
        accuracy: summary.evaluation.accuracy,
        macroPrecision: summary.evaluation.macroPrecision,
        macroRecall: summary.evaluation.macroRecall,
        macroF1Score: summary.evaluation.macroF1Score,
      });

      console.table(summary.evaluation.perClass);
    } catch (err) {
      logger.error('Training failed', { message: err.message });
      process.exitCode = 1;
    } finally {
      if (connectedHere) {
        await disconnectDB();
      }
    }
  })();
}