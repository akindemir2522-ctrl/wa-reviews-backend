import mongoose from 'mongoose';

const LogSchema = new mongoose.Schema({
  shop: { type: String, index: true },
  kind: { type: String, index: true }, // webhook | wa_send | wa_delivery | review_submit | reward_issue | error
  refId: String,
  payload: mongoose.Schema.Types.Mixed,
  level: { type: String, default: 'info' },
  message: String,
}, { timestamps: true });

LogSchema.index({ createdAt: -1 });
export default mongoose.model('Log', LogSchema);
