import mongoose from 'mongoose';
import { toDecimal128 } from '../utils/money.js';

const advanceAllocationSchema = new mongoose.Schema(
  {
    allocationId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    advance: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Advance',
      required: true,
      index: true,
    },
    trip: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      required: true,
      index: true,
    },
    transportPerson: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TransportPerson',
      required: true,
      index: true,
    },
    allocatedAmount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      default: () => toDecimal128(0),
    },
    allocationDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    isReversed: {
      type: Boolean,
      default: false,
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

export default mongoose.model('AdvanceAllocation', advanceAllocationSchema);
