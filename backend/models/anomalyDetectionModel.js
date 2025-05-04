const tf = require('@tensorflow/tfjs-node');

async function createModel() {
  const model = tf.sequential();

  // Add layers
  model.add(tf.layers.conv2d({
    inputShape: [224, 224, 3],
    filters: 32,
    kernelSize: 3,
    activation: 'relu'
  }));
  model.add(tf.layers.maxPooling2d({ poolSize: 2 }));

  model.add(tf.layers.conv2d({
    filters: 64,
    kernelSize: 3,
    activation: 'relu'
  }));
  model.add(tf.layers.maxPooling2d({ poolSize: 2 }));

  model.add(tf.layers.conv2d({
    filters: 64,
    kernelSize: 3,
    activation: 'relu'
  }));
  model.add(tf.layers.maxPooling2d({ poolSize: 2 }));

  model.add(tf.layers.flatten());
  model.add(tf.layers.dense({ units: 64, activation: 'relu' }));
  model.add(tf.layers.dense({ units: 1, activation: 'sigmoid' }));

  // Compile the model
  model.compile({
    optimizer: 'adam',
    loss: 'binaryCrossentropy',
    metrics: ['accuracy']
  });

  return model;
}

async function trainModel(model, trainingData) {
  // Convert training data to tensors
  const xs = tf.tensor4d(trainingData.images);
  const ys = tf.tensor2d(trainingData.labels);

  // Train the model
  await model.fit(xs, ys, {
    epochs: 10,
    batchSize: 32,
    validationSplit: 0.2
  });

  return model;
}

async function saveModel(model, path) {
  await model.save(`file://${path}`);
}

async function loadModel(path) {
  return await tf.loadLayersModel(`file://${path}/model.json`);
}

module.exports = {
  createModel,
  trainModel,
  saveModel,
  loadModel
}; 