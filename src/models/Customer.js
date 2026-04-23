import mongoose from 'mongoose';

const CustomerSchema = new mongoose.Schema({
  shop: { type: String, index: true, required: true },
  shopifyCustomerId: { type: String, index: true },
  email: String,
  phoneE164: { type: String, index: true },
  firstName: String,
  lastName: String,
  locale: { type: String, enum: ['ar', 'en'], default: 'ar' },

  points: { type: Number, default: 0 },
  lifetimePoints: { type: Number, default: 0 },
  tier: { type: String, default: 'Bronze' },
  badges: [{ code: String, awardedAt: Date }],
  reviewCount: { type: Number, default: 0 },
}, { timestamps: true });

CustomerSchema.index({ shop: 1, phoneE164: 1 }, { unique: true, sparse: true });

export default mongoose.model('Customer', CustomerSchema);
