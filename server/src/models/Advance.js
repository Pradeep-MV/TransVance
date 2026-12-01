import mongoose from 'mongoose';
import { toDecimal128 } from '../utils/money.js';

const advanceSchema = new mongoose.Schema(
  {
    advanceId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    date: {
      type: Date,
      required: true,
      index: true,
    },
    transportPerson: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TransportPerson',
      required: true,
      index: true,
    },
    trip: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      default: null,
      index: true,
    },
    advanceType: {
      type: String,
      enum: ['Trip', 'General'],
      required: true,
    },
    amount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      default: () => toDecimal128(0),
    },
    allocatedAmount: {
      type: mongoose.Schema.Types.Decimal128,
      default: () => toDecimal128(0),
    },
    unallocatedBalance: {
      type: mongoose.Schema.Types.Decimal128,
      default: () => toDecimal128(0),
    },
    paymentMode: {
      type: String,
      enum: ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other'],
      required: true,
    },
    transactionReference: {
      type: String,
      trim: true,
      default: '',
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['Active', 'Reversed'],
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

advanceSchema.index({ transportPerson: 1, advanceType: 1, date: -1 });

export default mongoose.model('Advance', advanceSchema);
