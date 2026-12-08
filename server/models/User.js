import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['student', 'coach', 'coordinator', 'admin'],
      default: 'student',
      index: true,
    },
    requestedRole: {
      type: String,
      enum: ['student', 'coach', 'coordinator', 'admin'],
      default: 'student',
    },
    collegeId: { type: String, required: true, trim: true, index: true },
    department: { type: String, default: 'Computer Science', trim: true, index: true },
    year: { type: String, default: '1st Year', trim: true },
    sports: { type: [String], default: ['Cricket'] },
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null, index: true },
    isActive: { type: Boolean, default: true, index: true },
    emailNotifications: { type: Boolean, default: true },
    resetTokenHash: { type: String, default: null },
    resetTokenExpiresAt: { type: Date, default: null },
    refreshTokenHashes: { type: [String], default: [] },
  },
  { timestamps: true }
);

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    delete ret.passwordHash;
    delete ret.resetTokenHash;
    delete ret.resetTokenExpiresAt;
    delete ret.refreshTokenHashes;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
