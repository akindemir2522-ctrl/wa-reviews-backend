import mongoose from 'mongoose';

const DiscountSchema = new mongoose.Schema(
  {
    shopDomain: { type: String, index: true, required: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
    code: { type: String, index: true },
    shopifyPriceRuleId: String,
    shopifyDiscountCodeId: String,
    discountType: { type: String, enum: ['percentage', 'fixed_amount'] },
    value: Number,
    pointsSpent: Number,
    used: { type: Boolean, default: false },
    expiresAt: Date,
  },
  { timestamps: true }
);

export const Discount = mongoose.model('Discount', DiscountSchema);
