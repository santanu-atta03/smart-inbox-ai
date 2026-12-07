import { User } from '../models/User.model.js';
import { verifyAccessToken } from '../utils/jwt.util.js';

export const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required. Provide a Bearer token.',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Authentication token is missing.',
      });
    }

    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.sub).select('-passwordHash');

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        error: 'User account is inactive or no longer exists.',
      });
    }

    req.user = user;
    return next();
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Authentication token has expired.'
        : 'Invalid authentication token.';
    return res.status(401).json({
      success: false,
      error: message,
    });
  }
};