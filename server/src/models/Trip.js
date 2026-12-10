import mongoose from 'mongoose';
import { toDecimal128 } from '../utils/money.js';

const tripSchema = new mongoose.Schema(
  {
    tripId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    tripDate: {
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
    vehicle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: true,
      index: true,
    },
    driverName: {
      type: String,
      trim: true,
      default: '',
    },
    driverMobile: {
      type: String,
      trim: true,
      default: '',
    },
    goodsDescription: {
      type: String,
      required: true,
      trim: true,
    },
    referenceNumber: {
      type: String,
      trim: true,
      default: '',
    },
    loadingLocation: {
      type: String,
      required: true,
      trim: true,
    },
    unloadingLocation: {
      type: String,
      required: true,
      trim: true,
    },
    dropPoints: [
      {
        address: { type: String, trim: true, default: '' },
        coords: {
          lat: { type: Number, default: null },
          lng: { type: Number, default: null },
        },
      },
    ],
    routeInfo: {
      originAddress: { type: String, trim: true, default: '' },
      destinationAddress: { type: String, trim: true, default: '' },
      originCoords: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
      },
      destinationCoords: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
      },
      waypoints: [
        {
          address: { type: String, trim: true, default: '' },
          coords: {
            lat: { type: Number, default: null },
            lng: { type: Number, default: null },
          },
        },
      ],
      estimatedDistanceKm: { type: Number, default: null },
      estimatedDurationText: { type: String, default: '' },
      estimatedDurationMinutes: { type: Number, default: null },
      encodedPolyline: { type: String, default: '' },
      source: { type: String, default: '' },
      calculatedAt: { type: Date, default: null },
    },
    loadingDate: {
      type: Date,
      default: null,
    },
    expectedDeliveryDate: {
      type: Date,
      default: null,
    },
    actualDeliveryDate: {
      type: Date,
      default: null,
    },
    actualTravelledDistanceKm: {
      type: Number,
      default: null,
    },
    negotiatedFare: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      default: () => toDecimal128(0),
    },
    additionalCharges: {
      type: mongoose.Schema.Types.Decimal128,
      default: () => toDecimal128(0),
    },
    deductions: {
      type: mongoose.Schema.Types.Decimal128,
      default: () => toDecimal128(0),
    },
    finalApprovedFare: {
      type: mongoose.Schema.Types.Decimal128,
      default: () => toDecimal128(0),
    },
    fareApproval: {
      status: {
        type: String,
        enum: ['Pending', 'Approved', 'Rejected'],
        default: 'Pending',
      },
      proposedFare: {
        type: mongoose.Schema.Types.Decimal128,
        default: () => toDecimal128(0),
      },
      approvedFare: {
        type: mongoose.Schema.Types.Decimal128,
        default: () => toDecimal128(0),
      },
      approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      approvedAt: {
        type: Date,
        default: null,
      },
      remarks: {
        type: String,
        trim: true,
        default: '',
      },
    },
    status: {
      type: String,
      enum: ['Draft', 'Assigned', 'In Transit', 'Delivered', 'Completed', 'Cancelled'],
      default: 'Draft',
      index: true,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    supportingDocuments: [
      {
        documentName: { type: String, required: true, trim: true },
        fileName: { type: String, required: true },
        mimeType: { type: String, required: true },
        size: { type: Number, required: true },
        uploadedAt: { type: Date, default: Date.now },
        uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      },
    ],
    isDemo: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    assignedAccountsUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

tripSchema.index({ transportPerson: 1, tripDate: -1 });
tripSchema.index({ status: 1, tripDate: -1 });
tripSchema.index({ 'fareApproval.status': 1 });
tripSchema.index({ createdBy: 1, tripDate: -1 });
tripSchema.index({ assignedAccountsUser: 1, tripDate: -1 });

export default mongoose.model('Trip', tripSchema);
