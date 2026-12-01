import mongoose from 'mongoose';

const companySettingSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: true,
      trim: true,
      default: 'TransVance Logistics Pvt. Ltd.',
    },
    tagline: {
      type: String,
      trim: true,
      default: 'Transport Smarter. Settle Faster.',
    },
    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '27AABCT1234K1Z5',
    },
    panNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'AABCT1234K',
    },
    address: {
      type: String,
      trim: true,
      default: 'Plot 42, Sector 18, Logistics Hub, Navi Mumbai, Maharashtra 400705',
    },
    supportEmail: {
      type: String,
      trim: true,
      default: 'ops@transvance.in',
    },
    supportPhone: {
      type: String,
      trim: true,
      default: '+91 98200 11223',
    },
    currency: {
      type: String,
      default: 'INR',
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
    },
    expiryAlertDays: {
      type: Number,
      default: 30,
      min: 5,
      max: 180,
    },
    requireFareApprovalForPayment: {
      type: Boolean,
      default: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model('CompanySetting', companySettingSchema);
