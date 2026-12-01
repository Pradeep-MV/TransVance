import mongoose from 'mongoose';

const vehicleSchema = new mongoose.Schema(
  {
    vehicleId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    transportPerson: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TransportPerson',
      required: true,
      index: true,
    },
    vehicleNumber: {
      type: String,
      required: [true, 'Vehicle registration number is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    vehicleType: {
      type: String,
      required: true,
      trim: true,
    },
    vehicleCapacity: {
      type: Number,
      required: true,
      min: 0.1,
    },
    capacityUnit: {
      type: String,
      enum: ['MT', 'Ton', 'KG', 'KL', 'CFT'],
      default: 'MT',
    },
    makeModel: {
      type: String,
      trim: true,
      default: '',
    },
    registrationDate: {
      type: Date,
      default: null,
    },
    insuranceExpiry: {
      type: Date,
      default: null,
    },
    fitnessExpiry: {
      type: Date,
      default: null,
    },
    permitExpiry: {
      type: Date,
      default: null,
    },
    pucExpiry: {
      type: Date,
      default: null,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive', 'Maintenance'],
      default: 'Active',
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

vehicleSchema.index({ transportPerson: 1, status: 1 });
vehicleSchema.index({ insuranceExpiry: 1, fitnessExpiry: 1, permitExpiry: 1, pucExpiry: 1 });

export default mongoose.model('Vehicle', vehicleSchema);
