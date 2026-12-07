export const evaluatePredictions = (yTrueIndices, yPredIndices, labels) => {
  const numClasses = labels.length;
  const confusionMatrix = Array.from({ length: numClasses }, () =>
    Array.from({ length: numClasses }, () => 0)
  );

  let correct = 0;
  for (let i = 0; i < yTrueIndices.length; i += 1) {
    const actual = yTrueIndices[i];
    const predicted = yPredIndices[i];
    if (actual >= 0 && actual < numClasses && predicted >= 0 && predicted < numClasses) {
      confusionMatrix[actual][predicted] += 1;
      if (actual === predicted) correct += 1;
    }
  }

  const total = yTrueIndices.length;
  const accuracy = total > 0 ? correct / total : 0;

  let macroPrecisionSum = 0;
  let macroRecallSum = 0;
  let macroF1Sum = 0;

  const perClass = labels.map((label, c) => {
    const tp = confusionMatrix[c][c];
    let fp = 0;
    let fn = 0;

    for (let r = 0; r < numClasses; r += 1) {
      if (r !== c) fp += confusionMatrix[r][c];
    }
    for (let col = 0; col < numClasses; col += 1) {
      if (col !== c) fn += confusionMatrix[c][col];
    }

    const support = tp + fn;
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    macroPrecisionSum += precision;
    macroRecallSum += recall;
    macroF1Sum += f1;

    return {
      label,
      support,
      precision: Number(precision.toFixed(4)),
      recall: Number(recall.toFixed(4)),
      f1Score: Number(f1.toFixed(4)),
    };
  });

  return {
    totalSamples: total,
    accuracy: Number(accuracy.toFixed(4)),
    macroPrecision: Number((macroPrecisionSum / numClasses).toFixed(4)),
    macroRecall: Number((macroRecallSum / numClasses).toFixed(4)),
    macroF1Score: Number((macroF1Sum / numClasses).toFixed(4)),
    perClass,
    confusionMatrix,
  };
};