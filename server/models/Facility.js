import mongoose from 'mongoose';

const groundSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    type: { type: String, default: 'Ground', trim: true },
    capacity: { type: Number, default: 250, min: 1 },
    openHour: { type: Number, default: 6, min: 0, max: 23 },
    closeHour: { type: Number, default: 22, min: 1, max: 24 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

groundSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Ground = mongoose.model('Ground', groundSchema);

const facilityBookingSchema = new mongoose.Schema(
  {
    resourceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ground', required: true, index: true },
    date: { type: String, required: true, index: true },
    slot: { type: String, required: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    purpose: { type: String, required: true, trim: true },
    bookedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'cancelled'],
      default: 'pending',
      index: true,
    },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

facilityBookingSchema.index({ resourceId: 1, startsAt: 1, endsAt: 1 });

facilityBookingSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const FacilityBooking = mongoose.model('FacilityBooking', facilityBookingSchema);
