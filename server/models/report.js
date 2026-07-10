import mongoose from 'mongoose';

const reportSchema = mongoose.Schema(
  {
    reporterId: { type: String, required: true },
    targetType: { type: String, enum: ['post', 'message', 'user'], required: true },
    targetId: { type: String, required: true },
    reason: { type: String, required: true },
    details: { type: String, default: '' },
    status: { type: String, default: 'open' }
  },
  { timestamps: true }
);

const Report = mongoose.model('Report', reportSchema);

export default Report;
