import mongoose from 'mongoose';

export const DEFAULT_CRICKET_WEIGHTS = {
  batting: 25,
  bowling: 25,
  fielding: 15,
  fitness: 10,
  consistency: 10,
  discipline: 5,
  experience: 10,
};

const sportSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    category: { type: String, default: 'Team Sport', trim: true },
    status: { type: String, enum: ['open', 'closed'], default: 'open', index: true },
    deadline: { type: Date, required: true },
    rolesAllowed: { type: [String], default: ['Batsman', 'Bowler', 'All-Rounder', 'Wicketkeeper'] },
    scoringWeights: {
      batting: { type: Number, default: 25 },
      bowling: { type: Number, default: 25 },
      fielding: { type: Number, default: 15 },
      fitness: { type: Number, default: 10 },
      consistency: { type: Number, default: 10 },
      discipline: { type: Number, default: 5 },
      experience: { type: Number, default: 10 },
    },
  },
  { timestamps: true }
);

sportSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    ret.positions = ret.rolesAllowed;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Sport = mongoose.model('Sport', sportSchema);
