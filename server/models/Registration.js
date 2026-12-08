import mongoose from 'mongoose';

const registrationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sportId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sport', required: true, index: true },
    position: { type: String, required: true, trim: true },
    season: { type: String, default: '2026-27', trim: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    registeredAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

registrationSchema.index({ userId: 1, sportId: 1, season: 1 }, { unique: true });

registrationSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Registration = mongoose.model('Registration', registrationSchema);
