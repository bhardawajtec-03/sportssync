import mongoose from 'mongoose';

const trialSchema = new mongoose.Schema(
  {
    sportId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sport', required: true, index: true },
    title: { type: String, required: true, trim: true },
    date: { type: Date, required: true, index: true },
    venue: { type: String, required: true, trim: true },
    capacity: { type: Number, required: true, min: 1 },
    appliedCount: { type: Number, default: 0, min: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

trialSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Trial = mongoose.model('Trial', trialSchema);

const trialApplicationSchema = new mongoose.Schema(
  {
    trialId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trial', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: ['applied', 'shortlisted', 'selected', 'rejected'], default: 'applied' },
  },
  { timestamps: true }
);

trialApplicationSchema.index({ trialId: 1, userId: 1 }, { unique: true });

trialApplicationSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const TrialApplication = mongoose.model('TrialApplication', trialApplicationSchema);

const trialScoreSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    trialId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trial', required: true, index: true },
    sportId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sport', required: true, index: true },
    criteria: {
      batting: { type: Number, min: 0, max: 25, required: true },
      bowling: { type: Number, min: 0, max: 25, required: true },
      fielding: { type: Number, min: 0, max: 25, required: true },
      fitness: { type: Number, min: 0, max: 25, required: true },
    },
    score: { type: Number, required: true, min: 0, max: 100 },
    coachId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    feedback: { type: String, default: '', trim: true },
    shortlisted: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

trialScoreSchema.index({ trialId: 1, userId: 1, createdAt: -1 });

trialScoreSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const TrialScore = mongoose.model('TrialScore', trialScoreSchema);
