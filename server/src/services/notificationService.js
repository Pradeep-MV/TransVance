import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import Trip from '../models/Trip.js';
import Vehicle from '../models/Vehicle.js';
import Advance from '../models/Advance.js';
import CompanySetting from '../models/CompanySetting.js';
import { computeTripSettlementMap } from './dashboardService.js';
import { buildTripScopeFilter } from './tripAccessService.js';
import { evaluateVehicleExpiries } from '../controllers/vehicleController.js';
import { sumPaise, toMoneyNumber } from '../utils/money.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const IST = 'Asia/Kolkata';

/**
 * Compute real-time operational & financial alerts directly from MongoDB state
 * covering all 10 notification conditions specified in Section 15.
 */
export const computeLiveAlerts = async (role, user = null) => {
  const setting = await CompanySetting.findOne().select('expiryAlertDays').lean();
  const alertDays = setting?.expiryAlertDays || 30;
  const now = dayjs().tz(IST);
  const scopeFilter = user ? buildTripScopeFilter(user) : {};

  const [
    pendingFareTrips,
    inTransitTrips,
    allOpenTrips,
    vehicles,
    generalAdvances,
    settlementTrips,
  ] = await Promise.all([
    Trip.find({ ...scopeFilter, status: { $ne: 'Cancelled' }, 'fareApproval.status': 'Pending' })
      .select('tripId loadingLocation unloadingLocation')
      .lean(),
    Trip.find({ ...scopeFilter, status: 'In Transit' })
      .select('tripId loadingLocation unloadingLocation')
      .lean(),
    Trip.find({
      ...scopeFilter,
      status: { $in: ['Assigned', 'In Transit'] },
      expectedDeliveryDate: { $lt: now.startOf('day').toDate() },
    })
      .select('tripId expectedDeliveryDate')
      .lean(),
    Vehicle.find({ status: { $ne: 'Inactive' } })
      .populate('transportPerson', 'personName')
      .lean(),
    Advance.find({ advanceType: 'General', status: 'Active' })
      .select('advanceId unallocatedBalance')
      .lean(),
    computeTripSettlementMap({}, user),
  ]);

  const alerts = [];

  if (pendingFareTrips.length > 0 && role === 'Admin') {
    alerts.push({
      _id: 'live-fare-approvals',
      title: 'Pending Fare Approvals',
      message: `${pendingFareTrips.length} trip(s) have proposed fares awaiting Admin approval (e.g. ${pendingFareTrips[0].tripId}).`,
      category: 'fare_approval',
      severity: 'warning',
      module: 'Trip Management',
      createdAt: new Date(),
      isLive: true,
    });
  }

  if (inTransitTrips.length > 0 && ['Admin', 'Operations'].includes(role)) {
    alerts.push({
      _id: 'live-trips-transit',
      title: 'Trips In Transit',
      message: `${inTransitTrips.length} consignment(s) currently in transit.`,
      category: 'trip_transit',
      severity: 'info',
      module: 'Trip Management',
      createdAt: new Date(),
      isLive: true,
    });
  }

  if (allOpenTrips.length > 0 && ['Admin', 'Operations'].includes(role)) {
    alerts.push({
      _id: 'live-delayed-deliveries',
      title: 'Delayed Deliveries',
      message: `${allOpenTrips.length} active trip(s) have passed their expected delivery date (${allOpenTrips[0].tripId}).`,
      category: 'delayed_delivery',
      severity: 'error',
      module: 'Trip Management',
      createdAt: new Date(),
      isLive: true,
    });
  }

  const pendingSettlements = settlementTrips.filter((t) => t.outstanding > 0);
  if (pendingSettlements.length > 0 && ['Admin', 'Accounts'].includes(role)) {
    const totalPending = pendingSettlements.reduce((a, t) => sumPaise(a, t.outstanding), 0);
    alerts.push({
      _id: 'live-pending-settlements',
      title: 'Pending Settlements & Outstanding',
      message: `${pendingSettlements.length} trip(s) have ₹${totalPending.toLocaleString('en-IN')} pending settlement.`,
      category: 'pending_settlement',
      severity: 'warning',
      module: 'Fare Settlement',
      createdAt: new Date(),
      isLive: true,
    });
  }

  const unalloc = generalAdvances.filter((a) => toMoneyNumber(a.unallocatedBalance) > 0);
  if (unalloc.length > 0 && ['Admin', 'Accounts'].includes(role)) {
    const totalUnalloc = unalloc.reduce((a, x) => sumPaise(a, x.unallocatedBalance), 0);
    alerts.push({
      _id: 'live-unallocated-advances',
      title: 'Unallocated General Advances',
      message: `${unalloc.length} general advance(s) totaling ₹${totalUnalloc.toLocaleString('en-IN')} are awaiting trip allocation.`,
      category: 'unallocated_advance',
      severity: 'info',
      module: 'Advance Payments',
      createdAt: new Date(),
      isLive: true,
    });
  }

  if (['Admin', 'Operations'].includes(role)) {
    for (const v of vehicles) {
      const evalRes = evaluateVehicleExpiries(v, alertDays);
      for (const exp of evalRes.expired) {
        alerts.push({
          _id: `live-veh-exp-${v._id}-${exp.field}`,
          title: `Expired Vehicle ${exp.document}`,
          message: `${v.vehicleNumber} (${v.transportPerson?.personName || ''}) ${exp.document} expired ${exp.daysOverdue} day(s) ago.`,
          category: 'vehicle_expiry',
          severity: 'error',
          module: 'Vehicle Master',
          createdAt: new Date(),
          isLive: true,
        });
      }
      for (const soon of evalRes.expiringSoon) {
        alerts.push({
          _id: `live-veh-soon-${v._id}-${soon.field}`,
          title: `Expiring Vehicle ${soon.document}`,
          message: `${v.vehicleNumber} (${v.transportPerson?.personName || ''}) ${soon.document} expires in ${soon.daysLeft} day(s).`,
          category: 'vehicle_expiry',
          severity: 'warning',
          module: 'Vehicle Master',
          createdAt: new Date(),
          isLive: true,
        });
      }
    }
  }

  return alerts;
};
