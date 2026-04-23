import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { verifyReviewToken } from '../services/tokens.js';
import { ReviewRequest } from '../models/ReviewRequest.js';
import { Review } from '../models/Review.js';
import { Shop } from '../models/Shop.js';
import { Customer } from '../models/Customer.js';
import { signUpload } from '../services/cloudinary.js';
import { awardForReview } from '../services/rewards.js';

const router = Router();
const submitLimiter = rateLimit({ windowMs: 60_000, max: 10 });

/** Resolve token â review request context. */
router.get('/context/:signed', async (req, res) => {
  const token = verifyReviewToken(req.params.signed);
  if (!token) return res.status(400).json({ error: 'invalid_token' });
  const reqDoc = await ReviewRequest.findOne({ token });
  if (!reqDoc) return res.status(404).json({ error: 'not_found' });
  if (reqDoc.status === 'submitted') return res.status(409).json({ error: 'already_submitted' });

  const shop = await Shop.findOne({ shopDomain: reqDoc.shopDomain });
  if (!reqDoc.clickedAt) {
    reqDoc.clickedAt = new Date();
    reqDoc.status = reqDoc.status === 'scheduled' ? reqDoc.status : 'clicked';
    await reqDoc.save();
  }

  res.json({
    products: reqDoc.productRefs,
    locale: shop.settings.i18n.defaultLocale,
    points: shop.settings.points,
    levels: shop.settings.levels,
  });
});

/** Signed upload credentials for direct-to-Cloudinary uploads. */
router.post('/upload-signature', (_req, res) => {
  res.json(signUpload({ folder: 'wa-reviews/user-media' }));
});

const submitSchema = z.object({
  rating: z.number().int().min(1).max(5),
  body: z.string().max(4000).optional().default(''),
  productId: z.string(),
  locale: z.string().optional(),
  media: z
    .array(
      z.object({
        kind: z.enum(['image', 'video']),
        url: z.string().url(),
        publicId: z.string(),
        width: z.number().optional(),
        height: z.number().optional(),
        bytes: z.number().optional(),
      })
    )
    .max(6)
    .optional()
    .default([]),
  fingerprint: z.string().optional(),
});

router.post('/submit/:signed', submitLimiter, async (req, res) => {
  const token = verifyReviewToken(req.params.signed);
  if (!token) return res.status(400).json({ error: 'invalid_token' });

  const parsed = submitSchema.safeParse(req.body);
  if (!parsed.success) return res.status(422).json({ error: 'validation', details: parsed.error.issues });

  const reqDoc = await ReviewRequest.findOne({ token });
  if (!reqDoc || reqDoc.status === 'submitted') return res.status(409).json({ error: 'conflict' });
  if (!reqDoc.productRefs.some((p) => p.productId === parsed.data.productId)) {
    return res.status(403).json({ error: 'product_not_in_order' });
  }

  const shop = await Shop.findOne({ shopDomain: reqDoc.shopDomain });
  const customer = await Customer.findById(reqDoc.customerId);
  const ipHash = crypto.createHash('sha256').update(req.ip || '').digest('hex');

  try {
    const review = await Review.create({
      shopDomain: reqDoc.shopDomain,
      productId: parsed.data.productId,
      customerId: customer._id,
      requestId: reqDoc._id,
      orderId: reqDoc.orderId,
      rating: parsed.data.rating,
      body: parsed.data.body,
      locale: parsed.data.locale,
      media: parsed.data.media,
      verified: true,
      status: 'pending',
      ipHash,
      ua: req.get('user-agent'),
      fingerprintHash: parsed.data.fingerprint
        ? crypto.createHash('sha256').update(parsed.data.fingerprint).digest('hex')
        : undefined,
    });

    reqDoc.status = 'submitted';
    reqDoc.submittedAt = new Date();
    await reqDoc.save();

    const reward = await awardForReview({ shop, customer, review });
    res.json({ ok: true, reviewId: review._id, reward });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'duplicate' });
    throw err;
  }
});

export default router;
