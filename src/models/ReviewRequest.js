import mongoose from 'mongoose';

// Tracks a single outbound WhatsApp review invitation with a unique token.
const ReviewRequestSchema = new mongoose.Schema(
  {
    shopDomain: { type: String, index: true, required: true },
    orderId: { type: String, index: true, required: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },

    productRefs: [
      {
        productId: String,
        variantId: String,
        title: String,
        image: String,
      },
    ],

    token: { type: String, unique: true, required: true, index: true },
    status: {
      type: String,
      enum: ['scheduled', 'sent', 'clicked', 'submitted', 'failed', 'canceled'],
      default: 'scheduled',
    },
    scheduledAt: Date,
    sentAt: Date,
    clickedAt: Date,
    submittedAt: Date,

    waMessageId: String,
    lastError: String,
  },
  { timestamps: true }
);

ReviewRequestSchema.index({ shopDomain: 1, orderId: 1 }, { unique: true });

export const ReviewRequest = mongoose.model('ReviewRequest', ReviewRequestSchema);
