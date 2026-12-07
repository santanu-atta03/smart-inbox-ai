
import mongoose from 'mongoose';
import dns from 'node:dns';

import { env } from './env.js';
import { logger } from '../utils/logger.util.js';

// Configure DNS before MongoDB connects
dns.setServers(['8.8.8.8', '8.8.4.4']);

export const connectDB = async () => {
  try {
    logger.info('Connecting to MongoDB...');

    await mongoose.connect(env.mongodbUri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 15000,
    });

    logger.info('MongoDB connection established');

  } catch (error) {
    logger.error('MongoDB connection failed', {
      message: error.message,
      code: error.code,
    });

    throw error;
  }
};

export const disconnectDB = async () => {
  await mongoose.disconnect();
  logger.info('MongoDB connection closed cleanly');
};
