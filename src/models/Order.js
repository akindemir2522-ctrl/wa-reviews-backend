import mongoose from 'mongoose';

const LineItemSchema = new mongoose.Schema({
  productId: String,
  variantId: String,
  title: String,
  quantity: Number,
  image: String,
}, { _id: false });

const OrderSchema = new mongoose.Schema({
  shop: { type: String, index: true, required: true },
  shopifyOrderId: { type: String, index: true, required: true },
  orderNumber: String,
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
  phoneE164: String,
  email: String,
  locale: String,
  financialStatus: String,
  fulfillmentStatus: String,
  lineItems: [LineItemSchema],
  totalPrice: Number,
  currency: String,

  reviewRequest: {
    status: { type: String, enum: ['pending', 'scheduled', 'sent', 'skipped', 'failed'], default: 'pending' },
    scheduledAt: Date,
    sentAt: Date,
    messageId: String,       // 360dialog message id
    token: { type: String, index: true },  // public review token
    error: String,
  },
}, { timestamps: true });

OrderSchema.index({ shop: 1, shopifyOrderId: 1 }, { unique: true });

export default mongoose.model('Order', OrderSchema);
