import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import Order from '../models/Order.js';
import Review from '../models/Review.js';
import Shop from '../models/Shop.js';
import { publicReviewLimiter, uploadLimiter } from '../middleware/rateLimit.js';
import { signUpload, assertAssetExists } from '../services/cloudinary.js';
import { awardForReview, computeReviewPoints, progressToNextTier } from '../services/rewards.js';
import { AppError } from '../middleware/error.js';

const r = Router();

// Resolve a tokenized review request into the context needed by the client.
r.get('/token/:token', publicReviewLimiter, async (req, res, next) => {
  try {
    const order = await Order.findOne({ 'reviewRequest.token': req.params.token }).populate('customer');
    if (!order) throw new AppError('invalid_token', 'Link invalid or expired', 404);
    const shop = await Shop.findOne({ shop: order.shop });
    res.json({
      shop: order.shop,
      orderNumber: order.orderNumber,
      locale: order.locale,
      customer: { firstName: order.customer?.firstName, tier: order.customer?.tier, points: order.customer?.points, lifetimePoints: order.customer?.lifetimePoints },
      lineItems: order.lineItems,
      settings: { allowMedia: shop.settings.allowMedia, maxImages: shop.settings.maxImages, maxVideos: shop.settings.maxVideos },
      points: shop.points,
      tiers: shop.tiers,
      progress: progressToNextTier(shop, order.customer?.lifetimePoints || 0),
    });
  } catch (e) { next(e); }
});

// Signed Cloudinary upload params (no secret leaves the server).
r.post('/token/:token/upload-sign', uploadLimiter, async (req, res, next) => {
  try {
    const order = await Order.findOne({ 'reviewRequest.token': req.params.token });
    if (!order) throw new AppError('invalid_token', 'Link invalid', 404);
    const sig = signUpload({ folder: `wa-reviews/${order.shop}/${order._id}`, resourceType: req.body?.resourceType || 'auto' });
    res.json(sig);
  } catch (e) { next(e); }
});

const SubmitSchema = z.object({
  productId: z.string(),
  rating: z.number().int().min(1).max(5),
  text: z.string().max(4000).optional(),
  media: z.array(z.object({
    type: z.enum(['image', 'video']),
    publicId: z.string(),
    url: z.string().url(),
    width: z.number().optional(),
    height: z.number().optional(),
    bytes: z.number().optional(),
    duration: z.number().optional(),
  })).max(8).optional(),
});

r.post('/token/:token/submit', publicReviewLimiter, async (req, res, next) => {
  try {
    const body = SubmitSchema.parse(req.body);
    const order = await Order.findOne({ 'reviewRequest.token': req.params.token }).populate('customer');
    if (!order) throw new AppError('invalid_token', 'Link invalid', 404);

    const shopDoc = await Shop.findOne({ shop: order.shop });
    if (!shopDoc) throw new AppError('shop_missing', 'Shop not found', 404);

    // Validate productId belongs to this order
    const li = order.lineItems.find(l => l.productId === body.productId);
    if (!li) throw new AppError('bad_product', 'Product not in order', 400);

    // Anti-abuse: duplicate review per (customer,product)
    const existing = await Review.findOne({ shop: order.shop, customer: order.customer._id, productId: body.productId, status: { $ne: 'rejected' } });
    if (existing) throw new AppError('duplicate', 'Review already submitted', 409);

    // Validate media server-side (prevents fake URLs pointing at our account)
    const mediaItems = [];
    for (const m of body.media || []) {
      const meta = await assertAssetExists(m.publicId, m.type === 'video' ? 'video' : 'image');
      if (!meta.ok) continue;
      if (m.type === 'image' && meta.bytes > 10 * 1024 * 1024) continue;
      if (m.type === 'video' && (meta.bytes > 80 * 1024 * 1024 || (meta.duration || 0) > 60)) continue;
      mediaItems.push({ ...m, bytes: meta.bytes, width: meta.width, height: meta.height, duration: meta.duration, moderation: 'pending' });
    }

    const hasImages = mediaItems.some(m => m.type === 'image');
    const hasVideos = mediaItems.some(m => m.type === 'video');
    const points = computeReviewPoints(shopDoc, { hasImages, hasVideos });

    const fingerprint = crypto.createHash('sha256').update(`${order.shop}|${order.customer._id}|${body.productId}|${body.text || ''}`).digest('hex');

    const review = await Review.create({
      shop: order.shop,
      order: order._id,
      customer: order.customer._id,
      productId: body.productId,
      productTitle: li.title,
      rating: body.rating,
      text: body.text,
      media: mediaItems,
      verified: true,
      pointsAwarded: points,
      status: shopDoc.settings.moderation === 'auto' ? 'approved' : 'pending',
      meta: { ip: req.ip, userAgent: req.get('user-agent'), locale: order.locale, fingerprint },
    });

    const award = await awardForReview({
      shop: order.shop, customerId: order.customer._id, reviewId: review._id,
      points, reason: 'review_submitted',
    });

    res.json({
      ok: true,
      review: { id: review._id, status: review.status, pointsAwarded: points },
      customer: award.customer ? { points: award.customer.points, lifetimePoints: award.customer.lifetimePoints, tier: award.customer.tier } : null,
      rewards: (award.rewards || []).filter(r => r.kind === 'discount').map(r => ({ code: r.discount.code, type: r.discount.type, value: r.discount.value, expiresAt: r.discount.expiresAt })),
      progress: progressToNextTier(shopDoc, award.customer?.lifetimePoints || 0),
    });
  } catch (e) { next(e); }
});

export default r;
