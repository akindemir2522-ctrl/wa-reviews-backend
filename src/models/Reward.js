import mongoose from 'mongoose';

const RewardSchema = new mongoose.Schema({
  shop: { type: String, index: true, required: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', index: true },
  review: { type: mongoose.Schema.Types.ObjectId, ref: 'Review' },

  kind: { type: String, enum: ['points', 'discount'], required: true },
  points: Number,
  discount: {
    code: String,
    priceRuleId: String,
    discountCodeId: String,
    type: String,          // percentage | fixed_amount
    value: Number,
    expiresAt: Date,
    used: { type: Boolean, default: false },
  },
  reason: String,
}, { timestamps: true });

export default mongoose.model('Reward', RewardSchema);
