import 'dotenv/config';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Trip from '../models/Trip.js';
import TripInvoice from '../models/TripInvoice.js';
import CompanySetting from '../models/CompanySetting.js';
import { ensureAndSyncTripInvoice } from '../services/invoiceService.js';
import { resolveAccountsAssignee } from '../services/tripAccessService.js';

const runMigration = async () => {
  try {
    await connectDB();
    console.log('Running TransVance idempotent database migration...');

    const [defaultOps, defaultAcc, settingDoc] = await Promise.all([
      User.findOne({ role: { $in: ['Operations', 'Admin'] }, isActive: true }).sort({ createdAt: 1 }).lean(),
      User.findOne({ role: 'Accounts', isActive: true }).sort({ createdAt: 1 }).lean(),
      CompanySetting.findOne(),
    ]);

    if (settingDoc) {
      let changed = false;
      if (!settingDoc.accountsAssignmentMode) {
        settingDoc.accountsAssignmentMode = 'default_user';
        changed = true;
      }
      if (!settingDoc.defaultAccountsUser && defaultAcc) {
        settingDoc.defaultAccountsUser = defaultAcc._id;
        changed = true;
      }
      if (changed) {
        await settingDoc.save();
        console.log('Updated CompanySetting assignment defaults.');
      }
    }

    const trips = await Trip.find({}).sort({ tripDate: 1, createdAt: 1 });
    let backfilledOwnership = 0;
    let invoicesSynced = 0;

    for (const trip of trips) {
      let modified = false;
      if (!trip.createdBy && defaultOps) {
        trip.createdBy = defaultOps._id;
        modified = true;
      }
      if (!trip.assignedAccountsUser && defaultAcc) {
        const assigneeId = await resolveAccountsAssignee({
          requestedAccountsUserId: null,
          actorUser: defaultOps || { role: 'Admin' },
        });
        trip.assignedAccountsUser = assigneeId;
        modified = true;
      }
      if (modified) {
        await trip.save();
        backfilledOwnership += 1;
      }

      const inv = await ensureAndSyncTripInvoice(trip);
      if (inv) invoicesSynced += 1;
    }

    const totalInvoices = await TripInvoice.countDocuments({});
    console.log(
      `Migration complete: ${trips.length} trips inspected, ${backfilledOwnership} ownership fields backfilled, ${invoicesSynced} invoices synced (${totalInvoices} total TripInvoices).`
    );
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
};

runMigration();
