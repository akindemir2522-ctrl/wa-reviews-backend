import mongoose from 'mongoose';

// Per-tenant (shop) config. All other docs reference `shop` (shopify domain) for multi-tenant isolation.
const PointsSchema = new mongoose.Schema({
  perReview: { type: Number, default: 10 },
  perImage: { type: Number, default: 5 },
  perVideo: { type: Number, default: 15 },
  maxPerOrder: { type: Number, default: 50 },
}, { _id: false });

const TierSchema = new mongoose.Schema({
  name: String,
  minPoints: Number,
  badge: String,    // emoji or icon key
  perks: [String],
}, { _id: false });

const RewardRuleSchema = new mongoose.Schema({
  pointsRequired: Number,
  discountType: { type: String, enum: ['percentage', 'fixed_amount'], default: 'percentage' },
  value: Number,             // 10 => 10% or 10 currency units
  minimumSubtotal: Number,
  usageLimit: { type: Number, default: 1 },
}, { _id: false });

const TemplateSchema = new mongoose.Schema({
  locale: { type: String, enum: ['ar', 'en'], required: true },
  name: { type: String, required: true },       // 360dialog template name
  variables: [String],                           // ["customer_name","product_name","review_url"]
  preview: String,                               // text preview shown in admin
}, { _id: false });

const ShopSchema = new mongoose.Schema({
  shop: { type: String, unique: true, index: true },   // myshop.myshopify.com
  accessToken: { type: String, required: true },
  scopes: [String],
  installedAt: { type: Date, default: Date.now },
  uninstalledAt: Date,

  settings: {
    delayDays: { type: Number, default: 5 },
    trigger: { type: String, enum: ['fulfilled', 'paid'], default: 'fulfilled' },
    defaultLocale: { type: String, enum: ['ar', 'en'], default: 'ar' },
    moderation: { type: String, enum: ['auto', 'manual'], default: 'manual' },
    allowMedia: { type: Boolean, default: true },
    maxImages: { type: Number, default: 5 },
    maxVideos: { type: Number, default: 1 },
  },

  points: { type: PointsSchema, default: () => ({}) },
  tiers: { type: [TierSchema], default: [
    { name: 'Bronze', minPoints: 0, badge: 'ð¥', perks: [] },
    { name: 'Silver', minPoints: 100, badge: 'ð¥', perks: [] },
    { name: 'Gold',   minPoints: 300, badge: 'ð¥', perks: [] },
  ] },
  rewardRules: { type: [RewardRuleSchema], default: [
    { pointsRequired: 50,  discountType: 'percentage', value: 5,  usageLimit: 1 },
    { pointsRequired: 150, discountType: 'percentage', value: 15, usageLimit: 1 },
  ] },
  templates: { type: [TemplateSchema], default: [
    { locale: 'ar', name: 'review_request_v1', variables: ['customer_name', 'product_name', 'review_url'], preview: 'ÙØ±Ø­Ø¨Ø§ {{customer_name}}Ø ÙÙÙ ÙØ§ÙÙ ØªØ¬Ø±Ø¨ØªÙ ÙØ¹ {{product_name}}Ø Ø´Ø§Ø±ÙÙØ§ Ø±Ø£ÙÙ: {{review_url}}' },
    { locale: 'en', name: 'review_request_v1_en', variables: ['customer_name', 'product_name', 'review_url'], preview: 'Hi {{customer_name}}! How was your {{product_name}}? Share your review: {{review_url}}' },
  ] },
}, { timestamps: true });

export default mongoose.model('Shop', ShopSchema);
