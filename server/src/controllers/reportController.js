import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import TransportPerson from '../models/TransportPerson.js';
import Vehicle from '../models/Vehicle.js';
import Trip from '../models/Trip.js';
import Advance from '../models/Advance.js';
import Payment from '../models/Payment.js';
import CompanySetting from '../models/CompanySetting.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { computeTripSettlementMap } from '../services/dashboardService.js';
import { buildTripScopeFilter, getVisibleTripIds } from '../services/tripAccessService.js';
import { evaluateVehicleExpiries } from './vehicleController.js';
import { buildPersonLedger } from '../services/ledgerService.js';
import { diffPaise, sumPaise, toMoneyNumber } from '../utils/money.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const IST = 'Asia/Kolkata';

const dateRangeMatch = (field, startDate, endDate) => {
  if (!startDate && !endDate) return {};
  const q = {};
  if (startDate) q.$gte = dayjs.tz(startDate, IST).startOf('day').toDate();
  if (endDate) q.$lte = dayjs.tz(endDate, IST).endOf('day').toDate();
  return { [field]: q };
};

const formatDate = (d) => (d ? dayjs(d).tz(IST).format('DD MMM YYYY') : '—');

export const generateReport = asyncHandler(async (req, res) => {
  const reportKey = req.params.reportKey || req.query.reportKey;
  const {
    startDate = '',
    endDate = '',
    transportPerson = '',
    vehicle = '',
    tripStatus = '',
    paymentMode = '',
  } = req.query;

  const tripScope = buildTripScopeFilter(req.user);
  const visibleTripIds = await getVisibleTripIds(req.user);
  const advanceScope =
    visibleTripIds === null
      ? {}
      : { $or: [{ advanceType: 'General' }, { trip: { $in: visibleTripIds } }] };
  const paymentScope = visibleTripIds === null ? {} : { trip: { $in: visibleTripIds } };

  switch (reportKey) {
    case 'transport-person-master': {
      const filter = transportPerson ? { _id: transportPerson } : {};
      const persons = await TransportPerson.find(filter).sort({ personId: 1 }).lean();
      return sendSuccess(res, {
        message: 'Transport Person Master Report',
        data: {
          title: 'Transport Person Master Report',
          columns: ['Person ID', 'Person Name', 'Company', 'Mobile', 'City', 'State', 'PAN', 'GSTIN', 'Status'],
          rows: persons.map((p) => ({
            'Person ID': p.personId,
            'Person Name': p.personName,
            Company: p.companyName || '—',
            Mobile: p.mobile,
            City: p.city || '—',
            State: p.state || '—',
            PAN: p.panNumber || '—',
            GSTIN: p.gstNumber || '—',
            Status: p.status,
          })),
          totals: { totalRecords: persons.length },
        },
      });
    }

    case 'vehicle-master': {
      const setting = await CompanySetting.findOne().select('expiryAlertDays').lean();
      const alertDays = setting?.expiryAlertDays || 30;
      const filter = {};
      if (transportPerson) filter.transportPerson = transportPerson;
      if (vehicle) filter._id = vehicle;
      const vehicles = await Vehicle.find(filter)
        .populate('transportPerson', 'personId personName')
        .sort({ vehicleId: 1 })
        .lean();
      return sendSuccess(res, {
        message: 'Vehicle Master Report',
        data: {
          title: 'Vehicle Master Report',
          columns: ['Vehicle ID', 'Reg. Number', 'Owner', 'Type', 'Capacity', 'Insurance Exp.', 'Fitness Exp.', 'Permit Exp.', 'PUC Exp.', 'Alerts', 'Status'],
          rows: vehicles.map((v) => {
            const exp = evaluateVehicleExpiries(v, alertDays);
            const alertText =
              exp.expired.length > 0
                ? `${exp.expired.length} Expired`
                : exp.expiringSoon.length > 0
                  ? `${exp.expiringSoon.length} Expiring Soon`
                  : 'Compliant';
            return {
              'Vehicle ID': v.vehicleId,
              'Reg. Number': v.vehicleNumber,
              Owner: v.transportPerson?.personName || '—',
              Type: v.vehicleType,
              Capacity: `${v.vehicleCapacity} ${v.capacityUnit}`,
              'Insurance Exp.': formatDate(v.insuranceExpiry),
              'Fitness Exp.': formatDate(v.fitnessExpiry),
              'Permit Exp.': formatDate(v.permitExpiry),
              'PUC Exp.': formatDate(v.pucExpiry),
              Alerts: alertText,
              Status: v.status,
            };
          }),
          totals: { totalRecords: vehicles.length },
        },
      });
    }

    case 'trip-register':
    case 'trip-wise-fare':
    case 'distance-report': {
      const filter = { ...tripScope, ...dateRangeMatch('tripDate', startDate, endDate) };
      if (transportPerson) filter.transportPerson = transportPerson;
      if (vehicle) filter.vehicle = vehicle;
      if (tripStatus) filter.status = tripStatus;

      const trips = await Trip.find(filter)
        .populate('transportPerson', 'personId personName')
        .populate('vehicle', 'vehicleNumber')
        .sort({ tripDate: -1 })
        .lean();

      if (reportKey === 'distance-report') {
        const totalEstKm = trips.reduce((acc, t) => acc + (t.routeInfo?.estimatedDistanceKm || 0), 0);
        const totalActualKm = trips.reduce((acc, t) => acc + (t.actualTravelledDistanceKm || 0), 0);
        return sendSuccess(res, {
          message: 'Distance Report',
          data: {
            title: 'Trip Distance Report',
            columns: ['Trip ID', 'Date', 'Person', 'Vehicle', 'Origin', 'Destination', 'Est. Distance (km)', 'Est. Time', 'Actual Distance (km)', 'Status'],
            rows: trips.map((t) => ({
              'Trip ID': t.tripId,
              Date: formatDate(t.tripDate),
              Person: t.transportPerson?.personName || '—',
              Vehicle: t.vehicle?.vehicleNumber || '—',
              Origin: t.loadingLocation,
              Destination: t.unloadingLocation,
              'Est. Distance (km)': t.routeInfo?.estimatedDistanceKm ?? '—',
              'Est. Time': t.routeInfo?.estimatedDurationText || '—',
              'Actual Distance (km)': t.actualTravelledDistanceKm ?? '—',
              Status: t.status,
            })),
            totals: {
              totalRecords: trips.length,
              totalEstimatedKm: Math.round(totalEstKm * 10) / 10,
              totalActualKm: Math.round(totalActualKm * 10) / 10,
            },
          },
        });
      }

      if (reportKey === 'trip-wise-fare') {
        const totalApproved = trips.reduce((acc, t) => sumPaise(acc, t.finalApprovedFare), 0);
        return sendSuccess(res, {
          message: 'Trip-wise Fare Report',
          data: {
            title: 'Trip-wise Fare Report',
            columns: ['Trip ID', 'Date', 'Person', 'Route', 'Negotiated (₹)', 'Add. Charges (₹)', 'Deductions (₹)', 'Final Approved (₹)', 'Fare Approval', 'Trip Status'],
            rows: trips.map((t) => ({
              'Trip ID': t.tripId,
              Date: formatDate(t.tripDate),
              Person: t.transportPerson?.personName || '—',
              Route: `${t.loadingLocation} → ${t.unloadingLocation}`,
              'Negotiated (₹)': toMoneyNumber(t.negotiatedFare),
              'Add. Charges (₹)': toMoneyNumber(t.additionalCharges),
              'Deductions (₹)': toMoneyNumber(t.deductions),
              'Final Approved (₹)': toMoneyNumber(t.finalApprovedFare),
              'Fare Approval': t.fareApproval?.status || 'Pending',
              'Trip Status': t.status,
            })),
            totals: { totalRecords: trips.length, totalApprovedFare: totalApproved },
          },
        });
      }

      const totalFare = trips.reduce((acc, t) => sumPaise(acc, t.finalApprovedFare), 0);
      return sendSuccess(res, {
        message: 'Trip Register Report',
        data: {
          title: 'Trip Register Report',
          columns: ['Trip ID', 'Date', 'Person', 'Vehicle', 'Goods', 'PO / Ref', 'Loading', 'Unloading', 'Final Fare (₹)', 'Status'],
          rows: trips.map((t) => ({
            'Trip ID': t.tripId,
            Date: formatDate(t.tripDate),
            Person: t.transportPerson?.personName || '—',
            Vehicle: t.vehicle?.vehicleNumber || '—',
            Goods: t.goodsDescription,
            'PO / Ref': t.referenceNumber || '—',
            Loading: t.loadingLocation,
            Unloading: t.unloadingLocation,
            'Final Fare (₹)': toMoneyNumber(t.finalApprovedFare),
            Status: t.status,
          })),
          totals: { totalRecords: trips.length, totalFare },
        },
      });
    }

    case 'person-wise-trip': {
      const filter = { ...tripScope, ...dateRangeMatch('tripDate', startDate, endDate) };
      if (transportPerson) filter.transportPerson = transportPerson;
      if (tripStatus) filter.status = tripStatus;

      const trips = await Trip.find(filter)
        .populate('transportPerson', 'personId personName companyName')
        .lean();

      const map = new Map();
      for (const t of trips) {
        const key = String(t.transportPerson?._id || t.transportPerson);
        if (!map.has(key)) {
          map.set(key, {
            'Person ID': t.transportPerson?.personId || '—',
            'Transport Person': t.transportPerson?.personName || '—',
            Company: t.transportPerson?.companyName || '—',
            'Total Trips': 0,
            'Completed Trips': 0,
            'Cancelled Trips': 0,
            'Total Fare (₹)': 0,
          });
        }
        const r = map.get(key);
        r['Total Trips'] += 1;
        if (t.status === 'Completed') r['Completed Trips'] += 1;
        if (t.status === 'Cancelled') r['Cancelled Trips'] += 1;
        r['Total Fare (₹)'] = sumPaise(r['Total Fare (₹)'], t.finalApprovedFare);
      }

      const rows = Array.from(map.values());
      return sendSuccess(res, {
        message: 'Person-wise Trip Report',
        data: {
          title: 'Person-wise Trip Report',
          columns: ['Person ID', 'Transport Person', 'Company', 'Total Trips', 'Completed Trips', 'Cancelled Trips', 'Total Fare (₹)'],
          rows,
          totals: {
            totalRecords: rows.length,
            totalFare: rows.reduce((a, r) => sumPaise(a, r['Total Fare (₹)']), 0),
          },
        },
      });
    }

    case 'vehicle-wise-trip': {
      const filter = { ...tripScope, ...dateRangeMatch('tripDate', startDate, endDate) };
      if (transportPerson) filter.transportPerson = transportPerson;
      if (vehicle) filter.vehicle = vehicle;
      if (tripStatus) filter.status = tripStatus;

      const trips = await Trip.find(filter)
        .populate('vehicle', 'vehicleId vehicleNumber vehicleType')
        .populate('transportPerson', 'personName')
        .lean();

      const map = new Map();
      for (const t of trips) {
        const k = String(t.vehicle?._id || t.vehicle);
        if (!map.has(k)) {
          map.set(k, {
            'Vehicle ID': t.vehicle?.vehicleId || '—',
            'Vehicle No': t.vehicle?.vehicleNumber || '—',
            'Vehicle Type': t.vehicle?.vehicleType || '—',
            Owner: t.transportPerson?.personName || '—',
            'Total Trips': 0,
            'Est. Distance (km)': 0,
            'Total Fare (₹)': 0,
          });
        }
        const r = map.get(k);
        r['Total Trips'] += 1;
        r['Est. Distance (km)'] += t.routeInfo?.estimatedDistanceKm || 0;
        r['Total Fare (₹)'] = sumPaise(r['Total Fare (₹)'], t.finalApprovedFare);
      }

      const rows = Array.from(map.values());
      return sendSuccess(res, {
        message: 'Vehicle-wise Trip Report',
        data: {
          title: 'Vehicle-wise Trip Report',
          columns: ['Vehicle ID', 'Vehicle No', 'Vehicle Type', 'Owner', 'Total Trips', 'Est. Distance (km)', 'Total Fare (₹)'],
          rows,
          totals: {
            totalRecords: rows.length,
            totalFare: rows.reduce((a, r) => sumPaise(a, r['Total Fare (₹)']), 0),
          },
        },
      });
    }

    case 'advance-payment':
    case 'general-advance':
    case 'unallocated-advance': {
      const filter = { ...advanceScope, ...dateRangeMatch('date', startDate, endDate) };
      if (transportPerson) filter.transportPerson = transportPerson;
      if (paymentMode) filter.paymentMode = paymentMode;
      if (reportKey === 'general-advance' || reportKey === 'unallocated-advance') {
        filter.advanceType = 'General';
      }

      const advances = await Advance.find(filter)
        .populate('transportPerson', 'personId personName')
        .populate('trip', 'tripId')
        .sort({ date: -1 })
        .lean();

      const filtered =
        reportKey === 'unallocated-advance'
          ? advances.filter((a) => a.status === 'Active' && toMoneyNumber(a.unallocatedBalance) > 0)
          : advances;

      const totalAmount = filtered.reduce((acc, a) => (a.status === 'Active' ? sumPaise(acc, a.amount) : acc), 0);
      const totalUnalloc = filtered.reduce(
        (acc, a) => (a.status === 'Active' ? sumPaise(acc, a.unallocatedBalance) : acc),
        0
      );

      return sendSuccess(res, {
        message: 'Advance Report',
        data: {
          title:
            reportKey === 'general-advance'
              ? 'General Advance Report'
              : reportKey === 'unallocated-advance'
                ? 'Unallocated Advance Report'
                : 'Advance Payment Report',
          columns: ['Advance ID', 'Date', 'Person', 'Type', 'Trip', 'Mode', 'Reference', 'Amount (₹)', 'Allocated (₹)', 'Unallocated (₹)', 'Status'],
          rows: filtered.map((a) => ({
            'Advance ID': a.advanceId,
            Date: formatDate(a.date),
            Person: a.transportPerson?.personName || '—',
            Type: a.advanceType,
            Trip: a.trip?.tripId || 'General',
            Mode: a.paymentMode,
            Reference: a.transactionReference || '—',
            'Amount (₹)': toMoneyNumber(a.amount),
            'Allocated (₹)': toMoneyNumber(a.allocatedAmount),
            'Unallocated (₹)': toMoneyNumber(a.unallocatedBalance),
            Status: a.status,
          })),
          totals: { totalRecords: filtered.length, totalAmount, totalUnallocated: totalUnalloc },
        },
      });
    }

    case 'final-payment': {
      const filter = { ...paymentScope, ...dateRangeMatch('paymentDate', startDate, endDate) };
      if (transportPerson) filter.transportPerson = transportPerson;
      if (paymentMode) filter.paymentMode = paymentMode;

      const payments = await Payment.find(filter)
        .populate('transportPerson', 'personId personName')
        .populate('trip', 'tripId')
        .sort({ paymentDate: -1 })
        .lean();

      const totalCompleted = payments.reduce(
        (acc, p) => (p.status === 'Completed' ? sumPaise(acc, p.amount) : acc),
        0
      );

      return sendSuccess(res, {
        message: 'Final Payment Report',
        data: {
          title: 'Final Payment Report',
          columns: ['Payment ID', 'Date', 'Person', 'Trip ID', 'Mode', 'Reference', 'Amount (₹)', 'Status'],
          rows: payments.map((p) => ({
            'Payment ID': p.paymentId,
            Date: formatDate(p.paymentDate),
            Person: p.transportPerson?.personName || '—',
            'Trip ID': p.trip?.tripId || '—',
            Mode: p.paymentMode,
            Reference: p.transactionReference || '—',
            'Amount (₹)': toMoneyNumber(p.amount),
            Status: p.status,
          })),
          totals: { totalRecords: payments.length, totalCompleted },
        },
      });
    }

    case 'pending-outstanding':
    case 'fully-settled-trips': {
      const tripFilter = { ...dateRangeMatch('tripDate', startDate, endDate) };
      if (transportPerson) tripFilter.transportPerson = transportPerson;
      if (vehicle) tripFilter.vehicle = vehicle;

      const allSettled = await computeTripSettlementMap(tripFilter, req.user);
      const filtered =
        reportKey === 'pending-outstanding'
          ? allSettled.filter((t) => t.outstanding > 0)
          : allSettled.filter((t) => t.settlementStatus === 'Fully Paid');

      return sendSuccess(res, {
        message: 'Settlement Report',
        data: {
          title:
            reportKey === 'pending-outstanding'
              ? 'Pending Outstanding Report'
              : 'Fully Settled Trips Report',
          columns: ['Trip ID', 'Date', 'Person', 'Vehicle', 'Approved Fare (₹)', 'Allocated Adv. (₹)', 'Final Paid (₹)', 'Outstanding (₹)', 'Settlement Status'],
          rows: filtered.map((t) => ({
            'Trip ID': t.tripId,
            Date: formatDate(t.tripDate),
            Person: t.transportPerson?.personName || '—',
            Vehicle: t.vehicle?.vehicleNumber || '—',
            'Approved Fare (₹)': t.approvedFare,
            'Allocated Adv. (₹)': t.allocatedAdvances,
            'Final Paid (₹)': t.finalPayments,
            'Outstanding (₹)': t.outstanding,
            'Settlement Status': t.settlementStatus,
          })),
          totals: {
            totalRecords: filtered.length,
            totalApprovedFare: filtered.reduce((a, t) => sumPaise(a, t.approvedFare), 0),
            totalOutstanding: filtered.reduce((a, t) => sumPaise(a, Math.max(0, t.outstanding)), 0),
          },
        },
      });
    }

    case 'person-wise-ledger': {
      if (transportPerson) {
        const ledger = await buildPersonLedger(transportPerson, { startDate, endDate, user: req.user });
        return sendSuccess(res, {
          message: 'Person-wise Ledger Report',
          data: {
            title: `Person Ledger — ${ledger.person.personId} ${ledger.person.personName}`,
            columns: ['Date', 'Txn ID', 'Trip ID', 'Type', 'Description', 'Credit (₹)', 'Debit (₹)', 'Running Balance (₹)'],
            rows: ledger.entries.map((e) => ({
              Date: formatDate(e.date),
              'Txn ID': e.transactionId,
              'Trip ID': e.tripId,
              Type: e.transactionType,
              Description: e.description,
              'Credit (₹)': e.credit,
              'Debit (₹)': e.debit,
              'Running Balance (₹)': e.runningBalance,
            })),
            totals: ledger.summary,
          },
        });
      }

      const persons = await TransportPerson.find().sort({ personId: 1 }).lean();
      const summaries = await Promise.all(
        persons.map(async (p) => {
          const l = await buildPersonLedger(p._id, { startDate, endDate, user: req.user });
          return {
            'Person ID': p.personId,
            'Person Name': p.personName,
            'Earned Fare (₹)': l.summary.earnedTransportationFare,
            'Total Paid (₹)': l.summary.totalMoneyPaid,
            'Trip Outstanding (₹)': l.summary.tripWiseOutstanding,
            'Unallocated Adv. (₹)': l.summary.unallocatedAdvanceBalance,
            'Net Position (₹)': l.summary.overallAccountBalance,
          };
        })
      );

      return sendSuccess(res, {
        message: 'Person-wise Ledger Summary Report',
        data: {
          title: 'Person-wise Ledger Summary Report',
          columns: ['Person ID', 'Person Name', 'Earned Fare (₹)', 'Total Paid (₹)', 'Trip Outstanding (₹)', 'Unallocated Adv. (₹)', 'Net Position (₹)'],
          rows: summaries,
          totals: {
            totalRecords: summaries.length,
            totalTripOutstanding: summaries.reduce((a, r) => sumPaise(a, r['Trip Outstanding (₹)']), 0),
          },
        },
      });
    }

    case 'monthly-expenses': {
      const tripFilter = { ...tripScope, status: { $ne: 'Cancelled' }, ...dateRangeMatch('tripDate', startDate, endDate) };
      if (transportPerson) tripFilter.transportPerson = transportPerson;

      const [trips, advances, payments] = await Promise.all([
        Trip.find(tripFilter).select('tripDate finalApprovedFare').lean(),
        Advance.find({ status: 'Active', ...advanceScope, ...dateRangeMatch('date', startDate, endDate) })
          .select('date amount')
          .lean(),
        Payment.find({ status: 'Completed', ...paymentScope, ...dateRangeMatch('paymentDate', startDate, endDate) })
          .select('paymentDate amount')
          .lean(),
      ]);

      const monthMap = new Map();
      const ensureMonth = (d) => {
        const dt = dayjs(d).tz(IST);
        const k = dt.format('YYYY-MM');
        if (!monthMap.has(k)) {
          monthMap.set(k, {
            sortKey: k,
            Month: dt.format('MMMM YYYY'),
            'Trip Count': 0,
            'Agreed Fare (₹)': 0,
            'Advances Paid (₹)': 0,
            'Final Payments (₹)': 0,
          });
        }
        return monthMap.get(k);
      };

      for (const t of trips) {
        const m = ensureMonth(t.tripDate);
        m['Trip Count'] += 1;
        m['Agreed Fare (₹)'] = sumPaise(m['Agreed Fare (₹)'], t.finalApprovedFare);
      }
      for (const a of advances) {
        const m = ensureMonth(a.date);
        m['Advances Paid (₹)'] = sumPaise(m['Advances Paid (₹)'], a.amount);
      }
      for (const p of payments) {
        const m = ensureMonth(p.paymentDate);
        m['Final Payments (₹)'] = sumPaise(m['Final Payments (₹)'], p.amount);
      }

      const rows = Array.from(monthMap.values())
        .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
        .map(({ sortKey, ...rest }) => rest);

      return sendSuccess(res, {
        message: 'Monthly Transportation Expense Report',
        data: {
          title: 'Monthly Transportation Expense Report',
          columns: ['Month', 'Trip Count', 'Agreed Fare (₹)', 'Advances Paid (₹)', 'Final Payments (₹)'],
          rows,
          totals: {
            totalRecords: rows.length,
            totalAgreedFare: rows.reduce((a, r) => sumPaise(a, r['Agreed Fare (₹)']), 0),
          },
        },
      });
    }

    case 'payment-mode': {
      const advFilter = { status: 'Active', ...advanceScope, ...dateRangeMatch('date', startDate, endDate) };
      const payFilter = { status: 'Completed', ...paymentScope, ...dateRangeMatch('paymentDate', startDate, endDate) };
      if (transportPerson) {
        advFilter.transportPerson = transportPerson;
        payFilter.transportPerson = transportPerson;
      }
      if (paymentMode) {
        advFilter.paymentMode = paymentMode;
        payFilter.paymentMode = paymentMode;
      }

      const [advances, payments] = await Promise.all([
        Advance.find(advFilter).select('paymentMode amount').lean(),
        Payment.find(payFilter).select('paymentMode amount').lean(),
      ]);

      const modes = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other'];
      const modeMap = new Map(
        modes.map((m) => [
          m,
          { 'Payment Mode': m, 'Advance Count': 0, 'Advance Amount (₹)': 0, 'Payment Count': 0, 'Final Payment Amount (₹)': 0, 'Total Outflow (₹)': 0 },
        ])
      );

      for (const a of advances) {
        const row = modeMap.get(a.paymentMode) || modeMap.get('Other');
        row['Advance Count'] += 1;
        row['Advance Amount (₹)'] = sumPaise(row['Advance Amount (₹)'], a.amount);
        row['Total Outflow (₹)'] = sumPaise(row['Total Outflow (₹)'], a.amount);
      }
      for (const p of payments) {
        const row = modeMap.get(p.paymentMode) || modeMap.get('Other');
        row['Payment Count'] += 1;
        row['Final Payment Amount (₹)'] = sumPaise(row['Final Payment Amount (₹)'], p.amount);
        row['Total Outflow (₹)'] = sumPaise(row['Total Outflow (₹)'], p.amount);
      }

      const rows = Array.from(modeMap.values()).filter(
        (r) => r['Advance Count'] > 0 || r['Payment Count'] > 0
      );

      return sendSuccess(res, {
        message: 'Payment Mode Report',
        data: {
          title: 'Payment Mode Breakdown Report',
          columns: ['Payment Mode', 'Advance Count', 'Advance Amount (₹)', 'Payment Count', 'Final Payment Amount (₹)', 'Total Outflow (₹)'],
          rows,
          totals: {
            totalRecords: rows.length,
            totalOutflow: rows.reduce((a, r) => sumPaise(a, r['Total Outflow (₹)']), 0),
          },
        },
      });
    }

    default:
      throw new AppError(`Unknown report key: ${reportKey}`, 400);
  }
});
