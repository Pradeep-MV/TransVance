import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: [
        'fare_approval',
        'trip_transit',
        'delayed_delivery',
        'pending_settlement',
        'unallocated_advance',
        'vehicle_expiry',
        'system',
      ],
      default: 'system',
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'error', 'success'],
      default: 'info',
    },
    module: {
      type: String,
      default: 'Dashboard',
    },
    recordId: {
      type: String,
      default: '',
    },
    targetRoles: {
      type: [String],
      enum: ['Admin', 'Operations', 'Accounts'],
      default: ['Admin', 'Operations', 'Accounts'],
    },
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    isResolved: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ isResolved: 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
