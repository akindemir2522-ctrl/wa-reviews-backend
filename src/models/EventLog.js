import mongoose from 'mongoose';

const EventLogSchema = new mongoose.Schema(
  {
    shopDomain: { type: String, index: true },
    kind: { type: String, index: true }, // webhook.received, wa.sent, review.submitted...
    payload: mongoose.Schema.Types.Mixed,
    level: { type: String, enum: ['info', 'warn', 'error'], default: 'info' },
  },
  { timestamps: true }
);

export const EventLog = mongoose.model('EventLog', EventLogSchema);
