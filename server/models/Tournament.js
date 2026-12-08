import mongoose from 'mongoose';

const tournamentSchema = new mongoose.Schema(
  {
    sportId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sport', required: true, index: true },
    name: { type: String, required: true, trim: true },
    format: {
      type: String,
      enum: ['round-robin', 'group-knockout'],
      default: 'group-knockout',
    },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    venue: { type: String, default: 'Main Oval Ground', trim: true },
    teamsCount: { type: Number, default: 6, min: 2, max: 32 },
    oversPerMatch: { type: Number, default: 20, min: 1, max: 50 },
    matchDurationMinutes: { type: Number, default: 180, min: 15, max: 480 },
    minRestMinutes: { type: Number, default: 120, min: 0, max: 1440 },
    dailyWindowStart: { type: String, default: '09:00' },
    dailyWindowEnd: { type: String, default: '18:00' },
    blackoutDates: { type: [String], default: [] },
    rules: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['draft', 'upcoming', 'live', 'completed', 'cancelled'],
      default: 'upcoming',
      index: true,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

tournamentSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Tournament = mongoose.model('Tournament', tournamentSchema);
