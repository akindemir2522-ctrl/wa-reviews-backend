import mongoose from 'mongoose';

const MediaSchema = new mongoose.Schema({
  type: { type: String, enum: ['image', 'video'] },
  url: String,
  publicId: String,       // cloudinary
  width: Number,
  height: Number,
  bytes: Number,
  duration: Number,
  moderation: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
}, { _id: false });

const ReviewSchema = new mongoose.Schema({
  shop: { type: String, index: true, required: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', index: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', index: true },
  productId: { type: String, index: true },
  productTitle: String,

  rating: { type: Number, min: 1, max: 5, required: true },
  text: { type: String, maxlength: 4000 },
  media: [MediaSchema],

  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  verified: { type: Boolean, default: true }, // linked to a real order
  pointsAwarded: { type: Number, default: 0 },

  meta: {
    ip: String,
    userAgent: String,
    locale: String,
    source: { type: String, default: 'whatsapp' },
    fingerprint: String,  // dedupe
  },
}, { timestamps: true });

ReviewSchema.index({ shop: 1, customer: 1, productId: 1 }, { unique: true, partialFilterExpression: { status: { $ne: 'rejected' } } });
ReviewSchema.index({ shop: 1, productId: 1, status: 1, createdAt: -1 });

export default mongoose.model('Review', ReviewSchema);
