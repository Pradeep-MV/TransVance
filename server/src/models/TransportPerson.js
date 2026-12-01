import mongoose from 'mongoose';

const transportPersonSchema = new mongoose.Schema(
  {
    personId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    personName: {
      type: String,
      required: [true, 'Person name is required'],
      trim: true,
      maxlength: 120,
    },
    companyName: {
      type: String,
      trim: true,
      maxlength: 150,
      default: '',
    },
    mobile: {
      type: String,
      required: [true, 'Mobile number is required'],
      unique: true,
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Invalid 10-digit Indian mobile number'],
    },
    alternateMobile: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    city: {
      type: String,
      trim: true,
      default: '',
    },
    state: {
      type: String,
      trim: true,
      default: '',
    },
    pinCode: {
      type: String,
      trim: true,
      default: '',
    },
    panNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    bankDetails: {
      bankName: { type: String, trim: true, default: '' },
      accountHolderName: { type: String, trim: true, default: '' },
      accountNumber: { type: String, trim: true, default: '' },
      ifscCode: { type: String, trim: true, uppercase: true, default: '' },
      upiId: { type: String, trim: true, default: '' },
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive'],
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

transportPersonSchema.index({ personName: 'text', companyName: 'text', mobile: 'text', city: 'text' });
transportPersonSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model('TransportPerson', transportPersonSchema);
