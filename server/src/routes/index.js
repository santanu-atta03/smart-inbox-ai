import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import aiRoutes from './ai.routes.js';
import gmailRoutes from './gmail.routes.js';
import emailRoutes from './email.routes.js';
import categoryRoutes from './category.routes.js';
import labelRoutes from './label.routes.js';
import analyticsRoutes from './analytics.routes.js';

const router = Router();

router.get('/health', (req, res) => {
  const dbReadyState = mongoose.connection.readyState;
  const dbStatusMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  res.status(200).json({
    success: true,
    service: 'smart-inbox-ai-api',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      status: dbStatusMap[dbReadyState] || 'unknown',
    },
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/ai', aiRoutes);
router.use('/gmail', gmailRoutes);
router.use('/emails', emailRoutes);
router.use('/categories', categoryRoutes);
router.use('/labels', labelRoutes);
router.use('/analytics', analyticsRoutes);

export default router;