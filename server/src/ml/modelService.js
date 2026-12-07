import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as tf from '@tensorflow/tfjs';
import { DEFAULT_CATEGORIES, PRIORITY_LEVELS } from '../models/Email.model.js';
import { logger } from '../utils/logger.util.js';
import { normalizeEmailText, stripHtml } from './textPreprocessor.js';
import {
  encodeAndPadSequence,
  DEFAULT_MAX_SEQ_LEN,
} from './vocabulary.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const SAVED_MODEL_DIR = path.resolve(__dirname, '../../saved_models/email_classifier');

const CRITICAL_KEYWORDS = [
  'urgent',
  'asap',
  'immediately',
  'production down',
  'outage',
  'security alert',
  'deadline today',
  'final notice',
  'interview',
  'offer letter',
  'payment due',
  'overdue',
];

const HIGH_KEYWORDS = [
  'deadline',
  'action required',
  'meeting today',
  'tomorrow',
  'invoice',
  'review',
  'approval',
  'exam',
  'submission',
  'schedule',
  'important',
];

const LOW_KEYWORDS = [
  'newsletter',
  'digest',
  'unsubscribe',
  'sale',
  'discount',
  'promo',
  'offer',
  'memory',
  'viewed your profile',
  'changelog',
];

const SPAM_KEYWORDS = [
  'won',
  'lottery',
  'unclaimed',
  'prize',
  'seed phrase',
  'crypto profit',
  'guaranteed',
  'wire transfer',
  'verify your bank',
  'credit card pin',
  'password verification',
  'free iphone',
];

function normalizeDType(dtype) {
  if (!dtype) return 'float32';
  if (typeof dtype === 'string') return dtype;
  if (typeof dtype === 'object' && dtype.config?.name) return dtype.config.name;
  return 'float32';
}

function sanitizeLayerConfig(layer) {
  if (!layer || typeof layer !== 'object') return layer;

  const className = layer.className || layer.class_name;
  const cfg = { ...(layer.config || {}) };

  if (cfg.dtype && typeof cfg.dtype === 'object') {
    cfg.dtype = normalizeDType(cfg.dtype);
  }
  if (cfg.batchShape && !cfg.batch_input_shape) {
    cfg.batch_input_shape = cfg.batchShape;
    delete cfg.batchShape;
  }
  if (cfg.batchInputShape && !cfg.batch_input_shape) {
    cfg.batch_input_shape = cfg.batchInputShape;
    delete cfg.batchInputShape;
  }
  if (Array.isArray(cfg.kernelSize) && cfg.kernelSize.length === 1) {
    cfg.kernel_size = cfg.kernelSize[0];
    delete cfg.kernelSize;
  }
  if (Array.isArray(cfg.poolSize) && cfg.poolSize.length === 1) {
    cfg.pool_size = cfg.poolSize[0];
    delete cfg.poolSize;
  }
  if (cfg.kernelInitializer && !cfg.kernel_initializer) {
    cfg.kernel_initializer = cfg.kernelInitializer;
    delete cfg.kernelInitializer;
  }
  if (cfg.biasInitializer && !cfg.bias_initializer) {
    cfg.bias_initializer = cfg.biasInitializer;
    delete cfg.biasInitializer;
  }
  if (cfg.recurrentInitializer && !cfg.recurrent_initializer) {
    cfg.recurrent_initializer = cfg.recurrentInitializer;
    delete cfg.recurrentInitializer;
  }
  if (cfg.inputDim !== undefined && cfg.input_dim === undefined) {
    cfg.input_dim = cfg.inputDim;
    delete cfg.inputDim;
  }
  if (cfg.outputDim !== undefined && cfg.output_dim === undefined) {
    cfg.output_dim = cfg.outputDim;
    delete cfg.outputDim;
  }
  if (cfg.recurrentActivation && !cfg.recurrent_activation) {
    cfg.recurrent_activation = cfg.recurrentActivation;
    delete cfg.recurrentActivation;
  }
  if (cfg.returnSequences !== undefined && cfg.return_sequences === undefined) {
    cfg.return_sequences = cfg.returnSequences;
    delete cfg.returnSequences;
  }
  if (cfg.resetAfter !== undefined && cfg.reset_after === undefined) {
    cfg.reset_after = cfg.resetAfter;
    delete cfg.resetAfter;
  }

  if (className === 'Bidirectional') {
    if (cfg.layer && typeof cfg.layer === 'object') {
      cfg.layer = sanitizeLayerConfig(cfg.layer);
    }
    if (cfg.backwardLayer && typeof cfg.backwardLayer === 'object') {
      cfg.backwardLayer = sanitizeLayerConfig(cfg.backwardLayer);
    }
    if (cfg.mergeMode && !cfg.merge_mode) {
      cfg.merge_mode = cfg.mergeMode;
      delete cfg.mergeMode;
    }
  }

  let inboundNodes = layer.inboundNodes || layer.inbound_nodes || [];
  if (Array.isArray(inboundNodes) && inboundNodes.length > 0 && !Array.isArray(inboundNodes[0])) {
    const convertedNodes = [];
    for (const nodeEntry of inboundNodes) {
      const argsList = Array.isArray(nodeEntry?.args) ? nodeEntry.args : [];
      const edgeTupleList = [];
      for (const arg of argsList) {
        const items = Array.isArray(arg) ? arg : [arg];
        for (const item of items) {
          const history = item?.config?.kerasHistory;
          if (Array.isArray(history) && history.length >= 3) {
            edgeTupleList.push([history[0], history[1], history[2], nodeEntry.kwargs || {}]);
          }
        }
      }
      if (edgeTupleList.length > 0) {
        convertedNodes.push(edgeTupleList);
      }
    }
    inboundNodes = convertedNodes;
  }

  return {
    ...layer,
    className,
    class_name: className,
    config: cfg,
    inboundNodes,
    inbound_nodes: inboundNodes,
  };
}

function normalizeKeras3Topology(modelJson) {
  const cloned = JSON.parse(JSON.stringify(modelJson));
  const topo = cloned.modelTopology;
  if (!topo || typeof topo !== 'object') return cloned;

  if (!topo.className && topo.class_name) {
    topo.className = topo.class_name;
  }

  const modelConfig = topo.model_config || topo;
  if (modelConfig && typeof modelConfig === 'object') {
    if (!modelConfig.className && modelConfig.class_name) {
      modelConfig.className = modelConfig.class_name;
    }
    const innerConfig = modelConfig.config;
    if (innerConfig && typeof innerConfig === 'object') {
      if (Array.isArray(innerConfig.layers)) {
        innerConfig.layers = innerConfig.layers.map(sanitizeLayerConfig);
      }
      if (Array.isArray(innerConfig.outputLayers)) {
        innerConfig.output_layers = innerConfig.outputLayers.map((entry) =>
          Array.isArray(entry) && Array.isArray(entry[0]) ? entry[0] : entry
        );
      }
      if (Array.isArray(innerConfig.inputLayers)) {
        innerConfig.input_layers = innerConfig.inputLayers;
      }
    }
  }

  return cloned;
}

const createNodeFileIOHandler = (modelDir, modelJson, weightsBuffer) => ({
  load: async () => {
    const specs = modelJson.weightsManifest?.[0]?.weights || [];
    const weightSpecs = specs.map((w) => ({
      name: w.name,
      shape: w.shape,
      dtype: w.dtype || 'float32',
    }));

    const arrayBuffer = weightsBuffer.buffer.slice(
      weightsBuffer.byteOffset,
      weightsBuffer.byteOffset + weightsBuffer.byteLength
    );

    return {
      modelTopology: modelJson.modelTopology,
      weightSpecs,
      weightData: arrayBuffer,
    };
  },
});

class EmailModelService {
  constructor() {
    this.model = null;
    this.metadata = null;
    this.usingFallback = false;
    this.loadPromise = null;
  }

 async ensureLoaded() {
  if (this.model && this.metadata) {
    return { model: this.model, metadata: this.metadata };
  }

  if (this.loadPromise) {
    return this.loadPromise;
  }

  this.loadPromise = (async () => {
    try {
      const modelJsonPath = path.join(SAVED_MODEL_DIR, 'model.json');
      const metadataPath = path.join(SAVED_MODEL_DIR, 'metadata.json');

      const [modelJsonRaw, metadataRaw] = await Promise.all([
        fs.readFile(modelJsonPath, 'utf-8'),
        fs.readFile(metadataPath, 'utf-8'),
      ]);

      const modelJson = JSON.parse(modelJsonRaw);
      const metadata = JSON.parse(metadataRaw);

      const maxSeqLen = metadata.maxSeqLen || DEFAULT_MAX_SEQ_LEN;
      const vocabSize = metadata.vocabSize || Object.keys(metadata.tokenToIndex || {}).length || 8000;
      const numClasses = (metadata.labels || DEFAULT_CATEGORIES).length;

      // Reconstruct the Functional Conv1D + BiGRU dual-output model in TF.js
      const inputIds = tf.input({ shape: [maxSeqLen], dtype: 'int32', name: 'input_ids' });
      const emb = tf.layers.embedding({
        inputDim: vocabSize,
        outputDim: 96,
        name: 'embedding',
      }).apply(inputIds);

      const dropEmb = tf.layers.spatialDropout1d({
        rate: 0.2,
        name: 'spatial_dropout_1d',
      }).apply(emb);

      const conv = tf.layers.conv1d({
        filters: 128,
        kernelSize: 5,
        strides: 1,
        padding: 'same',
        activation: 'relu',
        name: 'conv1d',
      }).apply(dropEmb);

      const pool = tf.layers.maxPooling1d({
        poolSize: 2,
        strides: 2,
        padding: 'valid',
        name: 'max_pooling1d',
      }).apply(conv);

      const forwardGru = tf.layers.gru({
        units: 64,
        returnSequences: false,
        goBackwards: false,
        name: 'forward_gru',
      });
      const backwardGru = tf.layers.gru({
        units: 64,
        returnSequences: false,
        goBackwards: true,
        name: 'backward_gru',
      });

      const biGru = tf.layers.bidirectional({
        layer: forwardGru,
        backwardLayer: backwardGru,
        mergeMode: 'concat',
        name: 'bidirectional_gru',
      }).apply(pool);

      const denseHidden = tf.layers.dense({
        units: 64,
        activation: 'relu',
        name: 'dense_hidden',
      }).apply(biGru);

      const dropHidden = tf.layers.dropout({
        rate: 0.4,
        name: 'dropout_hidden',
      }).apply(denseHidden);

      const categoryOutput = tf.layers.dense({
        units: numClasses,
        activation: 'softmax',
        name: 'category_output',
      }).apply(dropHidden);

      const spamOutput = tf.layers.dense({
        units: 1,
        activation: 'sigmoid',
        name: 'spam_output',
      }).apply(dropHidden);

      const builtModel = tf.model({
        inputs: inputIds,
        outputs: [categoryOutput, spamOutput],
        name: 'email_cnn_bigru_dual_output',
      });

      // Read shard weights and assign tensors by matching shape / order
      const shardPaths = modelJson.weightsManifest?.[0]?.paths || ['group1-shard1of1.bin'];
      const specs = modelJson.weightsManifest?.[0]?.weights || [];
      const buffers = await Promise.all(
        shardPaths.map((relPath) => fs.readFile(path.join(SAVED_MODEL_DIR, relPath)))
      );
      const combinedBuffer = Buffer.concat(buffers);

      let offset = 0;
      const decodedTensors = [];
      for (const spec of specs) {
        const count = spec.shape.reduce((a, b) => a * b, 1);
        const byteLen = count * 4;
        const slice = combinedBuffer.subarray(offset, offset + byteLen);
        const floatArr = new Float32Array(
          slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength)
        );
        decodedTensors.push(tf.tensor(floatArr, spec.shape, 'float32'));
        offset += byteLen;
      }

      // Match decoded weight tensors to model weights by shape
      const remaining = [...decodedTensors];
      const weightsToSet = [];
      for (const w of builtModel.weights) {
        const targetShape = JSON.stringify(w.shape);
        const matchIdx = remaining.findIndex((t) => JSON.stringify(t.shape) === targetShape);
        if (matchIdx !== -1) {
          weightsToSet.push(remaining[matchIdx]);
          remaining.splice(matchIdx, 1);
        }
      }

      if (weightsToSet.length === builtModel.weights.length) {
        builtModel.setWeights(weightsToSet);
      }

      decodedTensors.forEach((t) => t.dispose());

      this.model = builtModel;
      this.metadata = metadata;
      this.usingFallback = false;

      logger.info('Loaded TensorFlow.js email classifier', {
        modelVersion: metadata.modelVersion || 'v3.0.0-realdata-conv1d-bigru-tfjs',
        vocabSize: metadata.vocabSize,
        labelsCount: (metadata.labels || DEFAULT_CATEGORIES).length,
      });

      return { model: this.model, metadata: this.metadata };
    } catch (err) {
      logger.warn(
        'TF.js model artifacts not found or invalid; using deterministic heuristic fallback',
        { reason: err.message }
      );
      this.usingFallback = true;
      this.metadata = {
        modelVersion: 'fallback-rule-v1',
        maxSeqLen: DEFAULT_MAX_SEQ_LEN,
        labels: DEFAULT_CATEGORIES,
        evaluation: null,
      };
      return { model: null, metadata: this.metadata };
    } finally {
      this.loadPromise = null;
    }
  })();

  return this.loadPromise;
}

  async reloadModel() {
    if (this.model) {
      this.model.dispose();
      this.model = null;
    }
    this.metadata = null;
    this.loadPromise = null;
    return this.ensureLoaded();
  }

  computeSpamScore(rawCombinedText, predictedCategory, modelSpamProb = null) {
    let heuristicScore = predictedCategory === 'Spam' ? 0.72 : 0.06;
    let hits = 0;

    for (const phrase of SPAM_KEYWORDS) {
      if (rawCombinedText.includes(phrase)) {
        hits += 1;
      }
    }

    heuristicScore += Math.min(0.26, hits * 0.09);
    if ((rawCombinedText.match(/!/g) || []).length >= 3) {
      heuristicScore += 0.05;
    }

    const combined =
      typeof modelSpamProb === 'number' && !Number.isNaN(modelSpamProb)
        ? Math.max(modelSpamProb, modelSpamProb * 0.75 + heuristicScore * 0.25)
        : heuristicScore;

    return Number(Math.min(0.99, Math.max(0.01, combined)).toFixed(4));
  }

  computePriority(rawCombinedText, predictedCategory, spamScore, senderEmail = '') {
    if (spamScore >= 0.8 || predictedCategory === 'Spam') {
      return { priority: 'Low', priorityScore: 0.12 };
    }

    let score = 0.45;
    if (predictedCategory === 'Work' || predictedCategory === 'Finance') {
      score += 0.14;
    } else if (predictedCategory === 'Promotions' || predictedCategory === 'Social') {
      score -= 0.2;
    }

    for (const kw of CRITICAL_KEYWORDS) {
      if (rawCombinedText.includes(kw)) {
        score += 0.22;
      }
    }

    for (const kw of HIGH_KEYWORDS) {
      if (rawCombinedText.includes(kw)) {
        score += 0.11;
      }
    }

    for (const kw of LOW_KEYWORDS) {
      if (rawCombinedText.includes(kw)) {
        score -= 0.12;
      }
    }

    if (senderEmail.includes('noreply') || senderEmail.includes('no-reply')) {
      score -= 0.1;
    }

    const clamped = Number(Math.min(0.99, Math.max(0.05, score)).toFixed(4));

    let priority = 'Medium';
    if (clamped >= 0.78) {
      priority = 'Critical';
    } else if (clamped >= 0.58) {
      priority = 'High';
    } else if (clamped < 0.32) {
      priority = 'Low';
    }

    if (!PRIORITY_LEVELS.includes(priority)) {
      priority = 'Medium';
    }

    return { priority, priorityScore: clamped };
  }

  heuristicCategoryScores(rawCombinedText, labels) {
    const scores = Object.fromEntries(labels.map((l) => [l, 0.05]));
    const rules = {
      Work: ['sprint', 'deployment', 'pr ', 'pull request', 'standup', 'client', 'roadmap', 'jira', 'api'],
      Finance: ['bank', 'invoice', 'statement', 'payment', 'tax', 'dividend', 'refund', 'credit card', 'debit'],
      Education: ['assignment', 'lecture', 'syllabus', 'exam', 'university', 'course', 'professor', 'lab'],
      Promotions: ['sale', 'discount', 'promo', 'coupon', 'voucher', 'offer', 'deal', 'clearance', 'shipping'],
      Social: ['commented', 'follower', 'connection', 'rsvp', 'meetup', 'photo', 'mentioned', 'friend'],
      Personal: ['dinner', 'coffee', 'weekend', 'family', 'birthday', 'apartment', 'catch up', 'trip'],
      Updates: ['security alert', 'sign-in', 'maintenance', 'changelog', 'privacy policy', 'terms', 'backup'],
      Spam: ['won', 'lottery', 'prize', 'seed phrase', 'wire transfer', 'verify your bank', 'pin'],
    };

    for (const [cat, keywords] of Object.entries(rules)) {
      if (!Object.prototype.hasOwnProperty.call(scores, cat)) continue;
      for (const kw of keywords) {
        if (rawCombinedText.includes(kw)) {
          scores[cat] += 0.25;
        }
      }
    }

    const sum = Object.values(scores).reduce((acc, v) => acc + v, 0) || 1;
    for (const k of Object.keys(scores)) {
      scores[k] = Number((scores[k] / sum).toFixed(4));
    }
    return scores;
  }

  async analyzeEmail({
    subject = '',
    bodyText = '',
    bodyHtml = '',
    snippet = '',
    senderEmail = '',
    spamThreshold = 0.75,
  }) {
    const startedAt = Date.now();
    const { model, metadata } = await this.ensureLoaded();

    const labels =
      Array.isArray(metadata.labels) && metadata.labels.length > 0
        ? metadata.labels
        : DEFAULT_CATEGORIES;
    const maxSeqLen = metadata.maxSeqLen || DEFAULT_MAX_SEQ_LEN;
    const rawCombined = `${stripHtml(subject)} ${stripHtml(bodyText || bodyHtml || snippet)}`
      .toLowerCase()
      .trim();

    const normalizedText = normalizeEmailText({ subject, bodyText, bodyHtml, snippet });
    let categoryScores = {};
    let predictedCategory = 'Other';
    let confidence = 0.5;
    let modelSpamProb = null;

    if (model && metadata.tokenToIndex) {
      const seq = encodeAndPadSequence(normalizedText, metadata.tokenToIndex, maxSeqLen);
      const inputTensor = tf.tensor2d([seq], [1, maxSeqLen], 'int32');
      let rawOutput = null;

      try {
        rawOutput = model.predict(inputTensor);
        const outputs = Array.isArray(rawOutput) ? rawOutput : [rawOutput];
        const probs = (await outputs[0].array())[0];

        if (outputs.length > 1) {
          const spamArr = await outputs[1].array();
          const firstVal = Array.isArray(spamArr[0]) ? spamArr[0][0] : spamArr[0];
          if (typeof firstVal === 'number') {
            modelSpamProb = firstVal;
          }
        }

        let bestIdx = 0;
        for (let i = 0; i < labels.length; i += 1) {
          const prob = typeof probs[i] === 'number' ? probs[i] : 0;
          categoryScores[labels[i]] = Number(prob.toFixed(4));
          if (prob > (probs[bestIdx] ?? -1)) {
            bestIdx = i;
          }
        }

        predictedCategory = labels[bestIdx] || 'Other';
        confidence = Number((probs[bestIdx] ?? 0.5).toFixed(4));
      } finally {
        inputTensor.dispose();
        if (Array.isArray(rawOutput)) {
          rawOutput.forEach((t) => t?.dispose());
        } else if (rawOutput) {
          rawOutput.dispose();
        }
      }
    } else {
      categoryScores = this.heuristicCategoryScores(rawCombined, labels);
      let bestLabel = 'Other';
      let bestScore = -1;
      for (const [label, val] of Object.entries(categoryScores)) {
        if (val > bestScore) {
          bestScore = val;
          bestLabel = label;
        }
      }
      predictedCategory = bestLabel;
      confidence = Number(Math.max(0.25, Math.min(0.95, bestScore)).toFixed(4));
    }

    const spamScore = this.computeSpamScore(rawCombined, predictedCategory, modelSpamProb);
    const isSpamPredicted = spamScore >= spamThreshold || predictedCategory === 'Spam';
    if (isSpamPredicted && predictedCategory !== 'Spam') {
      predictedCategory = 'Spam';
      confidence = Math.max(confidence, spamScore);
    }

    const { priority, priorityScore } = this.computePriority(
      rawCombined,
      predictedCategory,
      spamScore,
      senderEmail.toLowerCase()
    );

    const inferenceLatencyMs = Math.max(1, Date.now() - startedAt);

    return {
      modelVersion: metadata.modelVersion || 'v3.0.0-realdata-conv1d-bigru-tfjs',
      usedFallback: this.usingFallback,
      normalizedText,
      predictedCategory,
      confidence,
      categoryScores,
      predictedPriority: priority,
      priorityScore,
      spamScore,
      isSpamPredicted,
      inferenceLatencyMs,
    };
  }

  async getModelMetadata() {
    await this.ensureLoaded();
    return {
      loaded: Boolean(this.model && this.metadata && !this.usingFallback),
      modelVersion: this.metadata?.modelVersion || 'fallback-rule-v1',
      trainedAt: this.metadata?.trainedAt || null,
      maxSeqLen: this.metadata?.maxSeqLen || 128,
      vocabSize: this.metadata?.vocabSize || 0,
      labels: this.metadata?.labels || DEFAULT_CATEGORIES,
      evaluation: this.metadata?.evaluation || null,
    };
  }
}

export const emailModelService = new EmailModelService();