import mongoose from 'mongoose';

const fixtureSchema = new mongoose.Schema(
  {
    tournamentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', required: true, index: true },
    teamAId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    teamBId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    groupName: { type: String, default: 'Group A', trim: true },
    groundId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ground', required: true, index: true },
    startsAt: { type: Date, required: true, index: true },
    endsAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'completed', 'cancelled', 'no result', 'rain-affected'],
      default: 'scheduled',
      index: true,
    },
    scorecard: {
      summary: { type: String, default: '' },
      topBatters: { type: [String], default: [] },
      topBowlers: { type: [String], default: [] },
      teamARuns: { type: Number, default: 0 },
      teamABallsFaced: { type: Number, default: 0 },
      teamAWicketsLost: { type: Number, default: 0 },
      teamAAllOut: { type: Boolean, default: false },
      teamBRuns: { type: Number, default: 0 },
      teamBBallsFaced: { type: Number, default: 0 },
      teamBWicketsLost: { type: Number, default: 0 },
      teamBAllOut: { type: Boolean, default: false },
      allottedOvers: { type: Number, default: 20 },
      winnerTeamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
      isTie: { type: Boolean, default: false },
      isNoResult: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

fixtureSchema.index({ tournamentId: 1, teamAId: 1, teamBId: 1, groupName: 1 }, { unique: true });

fixtureSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Fixture = mongoose.model('Fixture', fixtureSchema);

const pointsTableSchema = new mongoose.Schema(
  {
    tournamentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', required: true, index: true },
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    played: { type: Number, default: 0 },
    won: { type: Number, default: 0 },
    lost: { type: Number, default: 0 },
    tied: { type: Number, default: 0 },
    noResult: { type: Number, default: 0 },
    points: { type: Number, default: 0 },
    runsFor: { type: Number, default: 0 },
    ballsFaced: { type: Number, default: 0 },
    runsAgainst: { type: Number, default: 0 },
    ballsBowled: { type: Number, default: 0 },
    nrr: { type: Number, default: 0 },
  },
  { timestamps: true }
);

pointsTableSchema.index({ tournamentId: 1, teamId: 1 }, { unique: true });

pointsTableSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const PointsTable = mongoose.model('PointsTable', pointsTableSchema);
