import { Router } from 'express';
import Review from '../models/Review.js';
import { widgetLimiter } from '../middleware/rateLimit.js';

const r = Router();
r.use(widgetLimiter);

// GET /api/widget/reviews?shop=xxx.myshopify.com&productId=123
r.get('/reviews', async (req, res) => {
  const { shop, productId, page = 1, limit = 10 } = req.query;
  if (!shop || !productId) return res.status(400).json({ error: 'bad_params' });
  const q = { shop, productId: String(productId), status: 'approved' };
  const [items, total, agg] = await Promise.all([
    Review.find(q)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Math.min(50, Number(limit)))
      .select('rating text media createdAt customer verified')
      .populate('customer', 'firstName tier'),
    Review.countDocuments(q),
    Review.aggregate([
      { $match: q },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]),
  ]);
  const summary = agg[0] || { avg: 0, count: 0 };
  res.json({
    total,
    average: +Number(summary.avg || 0).toFixed(2),
    items: items.map(r => ({
      id: r._id,
      rating: r.rating,
      text: r.text,
      media: (r.media || []).filter(m => m.moderation !== 'rejected'),
      createdAt: r.createdAt,
      author: r.customer?.firstName || 'Customer',
      tier: r.customer?.tier,
      verified: r.verified,
    })),
  });
});

export default r;
