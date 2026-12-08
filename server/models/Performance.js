import mongoose from 'mongoose';

const matchStatSchema = new mongoose.Schema(
  {
    fixtureId: { type: mongoose.Schema.Types.ObjectId, ref: 'Fixture', required: true, index: true },
    tournamentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', required: true, index: true },
    sportId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sport', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    runs: { type: Number, default: 0, min: 0 },
    ballsFaced: { type: Number, default: 0, min: 0 },
    fours: { type: Number, default: 0, min: 0 },
    sixes: { type: Number, default: 0, min: 0 },
    isOut: { type: Boolean, default: false },
    ballsBowled: { type: Number, default: 0, min: 0 },
    runsConceded: { type: Number, default: 0, min: 0 },
    wickets: { type: Number, default: 0, min: 0, max: 10 },
    catches: { type: Number, default: 0, min: 0 },
    runOuts: { type: Number, default: 0, min: 0 },
    stumpings: { type: Number, default: 0, min: 0 },
    maidens: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

matchStatSchema.index({ fixtureId: 1, userId: 1 }, { unique: true });

matchStatSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const MatchStat = mongoose.model('MatchStat', matchStatSchema);

const fitnessTestSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    testType: { type: String, required: true, trim: true },
    value: { type: Number, required: true },
    score: { type: Number, min: 0, max: 100, required: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

fitnessTestSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const FitnessTest = mongoose.model('FitnessTest', fitnessTestSchema);

const disciplineRecordSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['warning', 'late_arrival', 'foul', 'card', 'commendation'], required: true },
    notes: { type: String, default: '', trim: true },
    pointsPenalty: { type: Number, default: 0 },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

disciplineRecordSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const DisciplineRecord = mongoose.model('DisciplineRecord', disciplineRecordSchema);
