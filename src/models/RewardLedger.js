import mongoose from 'mongoose';

const RewardLedgerSchema = new mongoose.Schema(
  {
    shopDomain: { type: String, index: true, required: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', index: true },
    type: { type: String, enum: ['earn', 'redeem', 'adjust'], required: true },
    points: { type: Number, required: true },
    reason: String,               // review:<id>, image_bonus, video_bonus, redemption, manual
    referenceId: String,          // Review._id or Discount id
    meta: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

export const RewardLedger = mongoose.model('RewardLedger', RewardLedgerSchema);
