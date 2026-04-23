import { Router } from 'express';
import { z } from 'zod';
import { requireSession } from '../middleware/sessionAuth.js';
import Review from '../models/Review.js';
import Customer from '../models/Customer.js';
import Order from '../models/Order.js';
import Reward from '../models/Reward.js';

const r = Router();
r.use(requireSession);

// --- Settings ---
r.get('/settings', (req, res) => res.json(req.shopDoc));

const SettingsSchema = z.object({
  settings: z.object({
    delayDays: z.number().int().min(0).max(60).optional(),
    trigger: z.enum(['fulfilled', 'paid']).optional(),
    defaultLocale: z.enum(['ar', 'en']).optional(),
    moderation: z.enum(['auto', 'manual']).optional(),
    allowMedia: z.boolean().optional(),
    maxImages: z.number().int().min(0).max(10).optional(),
    maxVideos: z.number().int().min(0).max(3).optional(),
  }).partial().optional(),
  points: z.object({
    perReview: z.number().int().min(0),
    perImage: z.number().int().min(0),
    perVideo: z.number().int().min(0),
    maxPerOrder: z.number().int().min(0),
  }).partial().optional(),
  tiers: z.array(z.object({ name: z.string(), minPoints: z.number().int().min(0), badge: z.string().optional(), perks: z.array(z.string()).optional() })).optional(),
  rewardRules: z.array(z.object({
    pointsRequired: z.number().int().min(1),
    discountType: z.enum(['percentage', 'fixed_amount']),
    value: z.number().min(0),
    minimumSubtotal: z.number().min(0).optional(),
    usageLimit: z.number().int().min(1).optional(),
  })).optional(),
  templates: z.array(z.object({
    locale: z.enum(['ar', 'en']),
    name: z.string(),
    variables: z.array(z.string()),
    preview: z.string(),
  })).optional(),
});

r.put('/settings', async (req, res, next) => {
  try {
    const body = SettingsSchema.parse(req.body);
    Object.assign(req.shopDoc, body);
    await req.shopDoc.save();
    res.json(req.shopDoc);
  } catch (e) { next(e); }
});

// --- Reviews moderation ---
r.get('/reviews', async (req, res) => {
  const { status, productId, page = 1, limit = 20 } = req.query;
  const q = { shop: req.shop };
  if (status) q.status = status;
  if (productId) q.productId = productId;
  const [items, total] = await Promise.all([
    Review.find(q).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit)).populate('customer'),
    Review.countDocuments(q),
  ]);
  res.json({ items, total });
});

r.post('/reviews/:id/approve', async (req, res) => {
  const r1 = await Review.findOneAndUpdate({ _id: req.params.id, shop: req.shop }, { status: 'approved' }, { new: true });
  res.json(r1);
});
r.post('/reviews/:id/reject', async (req, res) => {
  const r1 = await Review.findOneAndUpdate({ _id: req.params.id, shop: req.shop }, { status: 'rejected' }, { new: true });
  res.json(r1);
});
r.put('/reviews/:id', async (req, res) => {
  const patch = { text: req.body.text, rating: req.body.rating };
  const r1 = await Review.findOneAndUpdate({ _id: req.params.id, shop: req.shop }, patch, { new: true });
  res.json(r1);
});
r.delete('/reviews/:id', async (req, res) => {
  await Review.deleteOne({ _id: req.params.id, shop: req.shop });
  res.json({ ok: true });
});

// --- Analytics ---
r.get('/analytics/overview', async (req, res) => {
  const shop = req.shop;
  const [orders, sent, reviews, approved, topCustomers] = await Promise.all([
    Order.countDocuments({ shop }),
    Order.countDocuments({ shop, 'reviewRequest.status': 'sent' }),
    Review.countDocuments({ shop }),
    Review.countDocuments({ shop, status: 'approved' }),
    Customer.find({ shop }).sort({ lifetimePoints: -1 }).limit(10).lean(),
  ]);
  const reviewRate = sent ? +(reviews / sent).toFixed(3) : 0;
  // Conversion from review to purchase: orders from customers who reviewed / total reviewers
  const reviewerIds = await Review.distinct('customer', { shop });
  const convertedCount = await Order.countDocuments({
    shop,
    customer: { $in: reviewerIds },
    createdAt: { $gt: new Date(Date.now() - 90 * 24 * 3600_000) },
  });
  const conversion = reviewerIds.length ? +(convertedCount / reviewerIds.length).toFixed(3) : 0;
  res.json({ orders, sent, reviews, approved, reviewRate, conversion, topCustomers });
});

// --- Ratings breakdown ---
r.get('/analytics/ratings', async (req, res) => {
  const rows = await Review.aggregate([
    { $match: { shop: req.shop, status: 'approved' } },
    { $group: { _id: '$rating', count: { $sum: 1 } } },
  ]);
  res.json(rows);
});

// --- Rewards ---
r.get('/rewards', async (req, res) => {
  const items = await Reward.find({ shop: req.shop }).sort({ createdAt: -1 }).limit(200).populate('customer');
  res.json({ items });
});

export default r;
