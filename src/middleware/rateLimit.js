import rateLimit from 'express-rate-limit';

export const publicReviewLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

export const uploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
});

export const widgetLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
});
