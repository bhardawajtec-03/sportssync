import mongoose from 'mongoose';

const teamSchema = new mongoose.Schema(
  {
    tournamentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', required: true, index: true },
    sportId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sport', required: true, index: true },
    name: { type: String, required: true, trim: true },
    groupName: { type: String, default: 'Group A', trim: true },
    captainId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    viceCaptainId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    coachId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    selectionVersion: { type: Number, default: 1 },
  },
  { timestamps: true }
);

teamSchema.index({ tournamentId: 1, name: 1 }, { unique: true });

teamSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Team = mongoose.model('Team', teamSchema);

const teamPlayerSchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, required: true, trim: true },
    isSubstitute: { type: Boolean, default: false },
  },
  { timestamps: true }
);

teamPlayerSchema.index({ teamId: 1, userId: 1 }, { unique: true });

teamPlayerSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const TeamPlayer = mongoose.model('TeamPlayer', teamPlayerSchema);

const selectionSchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    version: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['xi', 'substitute', 'shortlisted', 'dropped'], required: true },
    role: { type: String, required: true },
    isSubstitute: { type: Boolean, default: false },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

selectionSchema.index({ teamId: 1, version: -1 });
selectionSchema.index({ userId: 1, createdAt: -1 });

selectionSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Selection = mongoose.model('Selection', selectionSchema);
