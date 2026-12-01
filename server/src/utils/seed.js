import 'dotenv/config';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import TransportPerson from '../models/TransportPerson.js';
import Vehicle from '../models/Vehicle.js';
import Trip from '../models/Trip.js';
import TripStatusHistory from '../models/TripStatusHistory.js';
import Advance from '../models/Advance.js';
import AdvanceAllocation from '../models/AdvanceAllocation.js';
import Payment from '../models/Payment.js';
import Notification from '../models/Notification.js';
import AuditLog from '../models/AuditLog.js';
import CompanySetting from '../models/CompanySetting.js';
import { toDecimal128, sumPaise, diffPaise } from './money.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const IST = 'Asia/Kolkata';

const seedDatabase = async () => {
  try {
    await connectDB();
    console.log('Clearing existing TransVance collections for clean demo seed...');

    await Promise.all([
      User.deleteMany({}),
      TransportPerson.deleteMany({}),
      Vehicle.deleteMany({}),
      Trip.deleteMany({}),
      TripStatusHistory.deleteMany({}),
      Advance.deleteMany({}),
      AdvanceAllocation.deleteMany({}),
      Payment.deleteMany({}),
      Notification.deleteMany({}),
      AuditLog.deleteMany({}),
      CompanySetting.deleteMany({}),
    ]);

    // 1. Staff Users
    const users = await User.create([
      {
        userId: 'USR-0001',
        name: 'Rajesh Sharma',
        email: 'admin@transvance.in',
        mobile: '9820112233',
        password: 'Password@123',
        role: 'Admin',
        isActive: true,
      },
      {
        userId: 'USR-0002',
        name: 'Priya Deshmukh',
        email: 'ops@transvance.in',
        mobile: '9820223344',
        password: 'Password@123',
        role: 'Operations',
        isActive: true,
      },
      {
        userId: 'USR-0003',
        name: 'Amit Kulkarni',
        email: 'accounts@transvance.in',
        mobile: '9820334455',
        password: 'Password@123',
        role: 'Accounts',
        isActive: true,
      },
      {
        userId: 'USR-0004',
        name: 'Vikram Nair',
        email: 'vikram.ops@transvance.in',
        mobile: '9820445566',
        password: 'Password@123',
        role: 'Operations',
        isActive: false,
      },
    ]);

    const adminUser = users[0];
    const opsUser = users[1];
    const accountsUser = users[2];

    await CompanySetting.create({
      companyName: 'TransVance Logistics Pvt. Ltd.',
      tagline: 'Transport Smarter. Settle Faster.',
      gstNumber: '27AABCT1234K1Z5',
      panNumber: 'AABCT1234K',
      address: 'Plot 42, Sector 18, Logistics Hub, Navi Mumbai, Maharashtra 400705',
      supportEmail: 'ops@transvance.in',
      supportPhone: '+91 98200 11223',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      expiryAlertDays: 30,
      requireFareApprovalForPayment: true,
      updatedBy: adminUser._id,
    });

    // 2. 10 Transport Persons (Demo Data)
    const personsData = [
      { personId: 'TP-0001', personName: 'Suresh Yadav', companyName: 'Yadav Freight Carriers (Demo)', mobile: '9811122331', city: 'Navi Mumbai', state: 'Maharashtra', pinCode: '400705', status: 'Active' },
      { personId: 'TP-0002', personName: 'Harpreet Singh', companyName: 'Punjab Roadways Co. (Demo)', mobile: '9811122332', city: 'Pune', state: 'Maharashtra', pinCode: '411019', status: 'Active' },
      { personId: 'TP-0003', personName: 'Mahesh Patel', companyName: 'Shree Ganesh Transport (Demo)', mobile: '9811122333', city: 'Surat', state: 'Gujarat', pinCode: '395003', status: 'Active' },
      { personId: 'TP-0004', personName: 'Ramesh Chaudhary', companyName: 'Marwar Logistics (Demo)', mobile: '9811122334', city: 'Ahmedabad', state: 'Gujarat', pinCode: '380015', status: 'Active' },
      { personId: 'TP-0005', personName: 'Karthik Reddy', companyName: 'Deccan Cargo Movers (Demo)', mobile: '9811122335', city: 'Hyderabad', state: 'Telangana', pinCode: '500018', status: 'Active' },
      { personId: 'TP-0006', personName: 'Dinesh Verma', companyName: 'Malwa Express Lines (Demo)', mobile: '9811122336', city: 'Indore', state: 'Madhya Pradesh', pinCode: '452001', status: 'Active' },
      { personId: 'TP-0007', personName: 'Anil Gawde', companyName: 'Konkan Haulage (Demo)', mobile: '9811122337', city: 'Thane', state: 'Maharashtra', pinCode: '400601', status: 'Active' },
      { personId: 'TP-0008', personName: 'Balwinder Gill', companyName: 'Gill Fleet Services (Demo)', mobile: '9811122338', city: 'Jaipur', state: 'Rajasthan', pinCode: '302013', status: 'Active' },
      { personId: 'TP-0009', personName: 'Santosh Mishra', companyName: 'Vindhya Roadlines (Demo)', mobile: '9811122339', city: 'Nagpur', state: 'Maharashtra', pinCode: '440001', status: 'Active' },
      { personId: 'TP-0010', personName: 'Nitin Joshi', companyName: 'Sahyadri Translines (Demo)', mobile: '9811122340', city: 'Nashik', state: 'Maharashtra', pinCode: '422002', status: 'Inactive' },
    ];

    const persons = await TransportPerson.insertMany(
      personsData.map((p) => ({
        ...p,
        address: `Transport Nagar, ${p.city}`,
        remarks: '[DEMO RECORD] Sample transport partner for ERP demonstration',
        isDemo: true,
        createdBy: opsUser._id,
      }))
    );

    // 3. 15 Vehicles connected to the 10 transport persons
    const now = dayjs().tz(IST);
    const vehiclesSpec = [
      { vehicleId: 'VEH-0001', personIdx: 0, vehicleNumber: 'MH-46-BK-4821', vehicleType: '32 Ft MXL Container', vehicleCapacity: 18, makeModel: 'Tata Prima 4028.S', insDays: 140, fitDays: 180, permDays: 220, pucDays: 60 },
      { vehicleId: 'VEH-0002', personIdx: 0, vehicleNumber: 'MH-46-CL-1904', vehicleType: '20 Ft Closed Body', vehicleCapacity: 10, makeModel: 'Ashok Leyland Ecomet', insDays: 12, fitDays: 95, permDays: 180, pucDays: 45 },
      { vehicleId: 'VEH-0003', personIdx: 1, vehicleNumber: 'MH-14-GU-7712', vehicleType: '32 Ft SXL Container', vehicleCapacity: 15, makeModel: 'BharatBenz 2823R', insDays: 210, fitDays: 14, permDays: 190, pucDays: 80 },
      { vehicleId: 'VEH-0004', personIdx: 1, vehicleNumber: 'MH-14-HU-3309', vehicleType: '14 Ft Open Truck', vehicleCapacity: 6, makeModel: 'Eicher Pro 2095', insDays: 95, fitDays: 140, permDays: 160, pucDays: 10 },
      { vehicleId: 'VEH-0005', personIdx: 2, vehicleNumber: 'GJ-05-CU-9034', vehicleType: '40 Ft Flatbed Trailer', vehicleCapacity: 28, makeModel: 'Volvo FM 420', insDays: 260, fitDays: 240, permDays: 18, pucDays: 120 },
      { vehicleId: 'VEH-0006', personIdx: 2, vehicleNumber: 'GJ-05-DX-5521', vehicleType: '22 Ft Open Taurus', vehicleCapacity: 16, makeModel: 'Tata Signa 2823.T', insDays: 110, fitDays: 175, permDays: 210, pucDays: 75 },
      { vehicleId: 'VEH-0007', personIdx: 3, vehicleNumber: 'GJ-01-HT-8840', vehicleType: '32 Ft MXL Container', vehicleCapacity: 18, makeModel: 'Ashok Leyland 3120', insDays: 185, fitDays: 190, permDays: 300, pucDays: 90 },
      { vehicleId: 'VEH-0008', personIdx: 3, vehicleNumber: 'GJ-01-KT-2190', vehicleType: '19 Ft Eicher', vehicleCapacity: 9, makeModel: 'Eicher Pro 3015', insDays: 75, fitDays: 125, permDays: 145, pucDays: 50 },
      { vehicleId: 'VEH-0009', personIdx: 4, vehicleNumber: 'TS-09-UC-6120', vehicleType: '32 Ft Reefer Container', vehicleCapacity: 14, makeModel: 'BharatBenz 1923C', insDays: 195, fitDays: 205, permDays: 250, pucDays: 110 },
      { vehicleId: 'VEH-0010', personIdx: 5, vehicleNumber: 'MP-09-HG-4478', vehicleType: '24 Ft Taurus', vehicleCapacity: 16, makeModel: 'Tata LPT 2518', insDays: 130, fitDays: 115, permDays: 200, pucDays: 65 },
      { vehicleId: 'VEH-0011', personIdx: 6, vehicleNumber: 'MH-04-JK-7325', vehicleType: '17 Ft Closed Truck', vehicleCapacity: 7, makeModel: 'Eicher Pro 2059', insDays: 155, fitDays: 145, permDays: 175, pucDays: 40 },
      { vehicleId: 'VEH-0012', personIdx: 7, vehicleNumber: 'RJ-14-GK-9981', vehicleType: '40 Ft High Bed Trailer', vehicleCapacity: 30, makeModel: 'Ashok Leyland 4825', insDays: 220, fitDays: 260, permDays: 290, pucDays: 130 },
      { vehicleId: 'VEH-0013', personIdx: 7, vehicleNumber: 'RJ-14-GL-1154', vehicleType: '22 Ft Open Body', vehicleCapacity: 15, makeModel: 'Tata Ultra 1918.T', insDays: 88, fitDays: 130, permDays: 160, pucDays: 55 },
      { vehicleId: 'VEH-0014', personIdx: 8, vehicleNumber: 'MH-31-FC-6620', vehicleType: '28 Ft Container', vehicleCapacity: 14, makeModel: 'BharatBenz 1617R', insDays: 170, fitDays: 160, permDays: 215, pucDays: 85 },
      { vehicleId: 'VEH-0015', personIdx: 9, vehicleNumber: 'MH-15-EP-3108', vehicleType: '14 Ft Tempo', vehicleCapacity: 5, makeModel: 'Tata 1109g LPT', insDays: 45, fitDays: 60, permDays: 90, pucDays: 30, status: 'Inactive' },
    ];

    const vehicles = await Vehicle.insertMany(
      vehiclesSpec.map((v) => ({
        vehicleId: v.vehicleId,
        transportPerson: persons[v.personIdx]._id,
        vehicleNumber: v.vehicleNumber,
        vehicleType: v.vehicleType,
        vehicleCapacity: v.vehicleCapacity,
        capacityUnit: 'MT',
        makeModel: v.makeModel,
        registrationDate: now.subtract(3, 'year').toDate(),
        insuranceExpiry: now.add(v.insDays, 'day').toDate(),
        fitnessExpiry: now.add(v.fitDays, 'day').toDate(),
        permitExpiry: now.add(v.permDays, 'day').toDate(),
        pucExpiry: now.add(v.pucDays, 'day').toDate(),
        remarks: '[DEMO RECORD] Fleet master entry',
        status: v.status || 'Active',
        isDemo: true,
        createdBy: opsUser._id,
      }))
    );

    // 4. 30 Trips across last 6 months (covering Completed, Delivered, In Transit, Assigned, Draft, Cancelled)
    const routes = [
      ['Navi Mumbai, MH', 'Pune, MH', 148, '3 hrs 15 mins', 'Industrial Steel Coils'],
      ['Pune, MH', 'Bengaluru, KA', 842, '14 hrs 20 mins', 'Automotive Spare Parts'],
      ['Surat, GJ', 'Bhiwandi, MH', 278, '5 hrs 40 mins', 'Textile Bales & Yarn'],
      ['Ahmedabad, GJ', 'Indore, MP', 392, '7 hrs 30 mins', 'Pharmaceutical Cartons'],
      ['Hyderabad, TS', 'Chennai, TN', 627, '11 hrs 10 mins', 'Cold Chain FMCG Goods'],
      ['Indore, MP', 'Jaipur, RJ', 595, '10 hrs 45 mins', 'Agricultural Machinery'],
      ['Thane, MH', 'Nashik, MH', 165, '3 hrs 35 mins', 'Packaging Drums'],
      ['Nagpur, MH', 'Raipur, CG', 286, '5 hrs 20 mins', 'Cement & Hardware Pallets'],
      ['Jaipur, RJ', 'Gurugram, HR', 245, '4 hrs 45 mins', 'Marble Slabs & Tiles'],
      ['Navi Mumbai, MH', 'Vadodara, GJ', 415, '7 hrs 50 mins', 'Polymer Resin Bags'],
    ];

    const trips = [];
    for (let i = 0; i < 30; i += 1) {
      const vSpec = vehiclesSpec[i % 14]; // active vehicles
      const person = persons[vSpec.personIdx];
      const vehicle = vehicles[i % 14];
      const route = routes[i % routes.length];

      // Spread across last 5 months + current month
      const monthsAgo = Math.floor((29 - i) / 5); // 5..0
      const dayInMonth = 2 + ((i * 5) % 24);
      const tripDate = now
        .subtract(monthsAgo, 'month')
        .date(Math.min(dayInMonth, 26))
        .hour(10)
        .minute(30)
        .toDate();

      let status = 'Completed';
      if (i === 29) status = 'Draft';
      else if (i === 28) status = 'Assigned';
      else if (i === 26 || i === 27) status = 'In Transit';
      else if (i === 24 || i === 25) status = 'Delivered';
      else if (i === 11) status = 'Cancelled';

      const negotiatedFare = 18000 + (i % 7) * 4500;
      const additionalCharges = i % 4 === 0 ? 1500 : 0;
      const deductions = i % 5 === 0 ? 500 : 0;
      const finalApprovedFare =
        status === 'Cancelled' ? 0 : negotiatedFare + additionalCharges - deductions;
      const fareApproved = i < 27 && status !== 'Cancelled';

      const tripDoc = await Trip.create({
        tripId: `TRP-2026-${String(i + 1).padStart(4, '0')}`,
        tripDate,
        transportPerson: person._id,
        vehicle: vehicle._id,
        driverName: `Driver ${person.personName.split(' ')[0]}`,
        driverMobile: `97650010${String(i + 10).slice(-2)}`,
        goodsDescription: route[4],
        referenceNumber: `PO-TV-${4100 + i}`,
        loadingLocation: route[0],
        unloadingLocation: route[1],
        routeInfo: {
          originAddress: route[0],
          destinationAddress: route[1],
          estimatedDistanceKm: route[2],
          estimatedDurationText: route[3],
          calculatedAt: tripDate,
        },
        loadingDate: tripDate,
        expectedDeliveryDate: dayjs(tripDate).add(1, 'day').toDate(),
        actualDeliveryDate: ['Delivered', 'Completed'].includes(status)
          ? dayjs(tripDate).add(1, 'day').toDate()
          : null,
        actualTravelledDistanceKm: ['Delivered', 'Completed'].includes(status) ? route[2] + 8 : null,
        negotiatedFare: toDecimal128(negotiatedFare),
        additionalCharges: toDecimal128(additionalCharges),
        deductions: toDecimal128(deductions),
        finalApprovedFare: toDecimal128(finalApprovedFare),
        fareApproval: {
          status: fareApproved ? 'Approved' : 'Pending',
          proposedFare: toDecimal128(finalApprovedFare),
          approvedFare: toDecimal128(fareApproved ? finalApprovedFare : 0),
          approvedBy: fareApproved ? adminUser._id : null,
          approvedAt: fareApproved ? tripDate : null,
          remarks: fareApproved
            ? '[DEMO] Manually negotiated & approved by Admin'
            : '[DEMO] Pending fare approval',
        },
        status,
        remarks: '[DEMO RECORD] Sample goods transportation trip',
        isDemo: true,
        createdBy: opsUser._id,
      });

      trips.push({
        doc: tripDoc,
        person,
        fareNum: finalApprovedFare,
        status,
        tripDate,
      });

      await TripStatusHistory.create({
        trip: tripDoc._id,
        previousStatus: null,
        newStatus: status,
        changedBy: opsUser._id,
        remarks: '[DEMO] Initial seeded trip status',
        changedAt: tripDate,
      });
    }

    // 5. Advances (Trip-linked & General advances) + Allocations + Final Payments
    let advSeq = 1;
    let allocSeq = 1;
    let paySeq = 1;
    const paymentModes = ['UPI', 'Bank Transfer', 'NEFT/RTGS'.includes('Bank') ? 'Bank Transfer' : 'Cash', 'Cheque'];

    for (let idx = 0; idx < trips.length; idx += 1) {
      const t = trips[idx];
      if (t.status === 'Cancelled' || t.status === 'Draft') continue;

      const advAmount = Math.round(t.fareNum * 0.35);

      // Trip-linked advances on first 22 active trips
      if (idx < 22) {
        const adv = await Advance.create({
          advanceId: `ADV-2026-${String(advSeq++).padStart(4, '0')}`,
          date: t.tripDate,
          transportPerson: t.person._id,
          trip: t.doc._id,
          advanceType: 'Trip',
          amount: toDecimal128(advAmount),
          allocatedAmount: toDecimal128(advAmount),
          unallocatedBalance: toDecimal128(0),
          paymentMode: idx % 2 === 0 ? 'Bank Transfer' : 'UPI',
          transactionReference: `UTR-ADV-${88000 + idx}`,
          remarks: '[DEMO RECORD] Trip-linked advance paid at loading',
          status: 'Active',
          isDemo: true,
          createdBy: accountsUser._id,
        });

        await AdvanceAllocation.create({
          allocationId: `ALLOC-2026-${String(allocSeq++).padStart(4, '0')}`,
          advance: adv._id,
          trip: t.doc._id,
          transportPerson: t.person._id,
          allocatedAmount: toDecimal128(advAmount),
          allocationDate: t.tripDate,
          remarks: '[DEMO] Direct trip advance allocation',
          isDemo: true,
          createdBy: accountsUser._id,
        });

        // Fully settled trips (idx 0..14)
        if (idx < 15) {
          const remaining = diffPaise(t.fareNum, advAmount);
          const firstPart = Math.round(remaining * 0.6);
          const secondPart = diffPaise(remaining, firstPart);

          await Payment.create({
            paymentId: `PAY-2026-${String(paySeq++).padStart(4, '0')}`,
            paymentDate: dayjs(t.tripDate).add(2, 'day').toDate(),
            transportPerson: t.person._id,
            trip: t.doc._id,
            amount: toDecimal128(firstPart),
            paymentMode: 'Bank Transfer',
            transactionReference: `NEFT-${91000 + paySeq}`,
            remarks: '[DEMO RECORD] Part final payment',
            status: 'Completed',
            isDemo: true,
            createdBy: accountsUser._id,
          });

          await Payment.create({
            paymentId: `PAY-2026-${String(paySeq++).padStart(4, '0')}`,
            paymentDate: dayjs(t.tripDate).add(4, 'day').toDate(),
            transportPerson: t.person._id,
            trip: t.doc._id,
            amount: toDecimal128(secondPart),
            paymentMode: idx % 3 === 0 ? 'UPI' : 'Bank Transfer',
            transactionReference: `UPI-${95000 + paySeq}`,
            remarks: '[DEMO RECORD] Balance final settlement payment',
            status: 'Completed',
            isDemo: true,
            createdBy: accountsUser._id,
          });
        } else if (idx >= 15 && idx < 20) {
          // Partially settled trips (leave pending outstanding!)
          const partialPay = Math.round(diffPaise(t.fareNum, advAmount) * 0.4);
          await Payment.create({
            paymentId: `PAY-2026-${String(paySeq++).padStart(4, '0')}`,
            paymentDate: dayjs(t.tripDate).add(3, 'day').toDate(),
            transportPerson: t.person._id,
            trip: t.doc._id,
            amount: toDecimal128(partialPay),
            paymentMode: 'Cheque',
            transactionReference: `CHQ-${33000 + paySeq}`,
            remarks: '[DEMO RECORD] Partial payment; balance pending settlement',
            status: 'Completed',
            isDemo: true,
            createdBy: accountsUser._id,
          });
        }
      }
    }

    // Add 3 General Advances (unallocated & partially allocated)
    const gen1 = await Advance.create({
      advanceId: `ADV-2026-${String(advSeq++).padStart(4, '0')}`,
      date: now.subtract(10, 'day').toDate(),
      transportPerson: persons[0]._id,
      trip: null,
      advanceType: 'General',
      amount: toDecimal128(25000),
      allocatedAmount: toDecimal128(10000),
      unallocatedBalance: toDecimal128(15000),
      paymentMode: 'Bank Transfer',
      transactionReference: 'UTR-GEN-5501',
      remarks: '[DEMO RECORD] General advance (partially allocated)',
      status: 'Active',
      isDemo: true,
      createdBy: accountsUser._id,
    });

    // Allocate ₹10,000 of gen1 to trip 20 (which belongs to persons[0] or let's match person)
    const targetTripForGen = trips.find(
      (t) => String(t.person._id) === String(persons[0]._id) && t.status !== 'Cancelled'
    );
    if (targetTripForGen) {
      await AdvanceAllocation.create({
        allocationId: `ALLOC-2026-${String(allocSeq++).padStart(4, '0')}`,
        advance: gen1._id,
        trip: targetTripForGen.doc._id,
        transportPerson: persons[0]._id,
        allocatedAmount: toDecimal128(10000),
        allocationDate: now.subtract(6, 'day').toDate(),
        remarks: '[DEMO] Partial allocation from general advance',
        isDemo: true,
        createdBy: accountsUser._id,
      });
    }

    await Advance.create([
      {
        advanceId: `ADV-2026-${String(advSeq++).padStart(4, '0')}`,
        date: now.subtract(4, 'day').toDate(),
        transportPerson: persons[2]._id,
        trip: null,
        advanceType: 'General',
        amount: toDecimal128(20000),
        allocatedAmount: toDecimal128(0),
        unallocatedBalance: toDecimal128(20000),
        paymentMode: 'UPI',
        transactionReference: 'UPI-GEN-7782',
        remarks: '[DEMO RECORD] Unallocated general advance for upcoming Gujarat trips',
        status: 'Active',
        isDemo: true,
        createdBy: accountsUser._id,
      },
      {
        advanceId: `ADV-2026-${String(advSeq++).padStart(4, '0')}`,
        date: now.subtract(2, 'day').toDate(),
        transportPerson: persons[4]._id,
        trip: null,
        advanceType: 'General',
        amount: toDecimal128(15000),
        allocatedAmount: toDecimal128(0),
        unallocatedBalance: toDecimal128(15000),
        paymentMode: 'Cash',
        transactionReference: 'CASH-VOUCH-109',
        remarks: '[DEMO RECORD] Unallocated general advance',
        status: 'Active',
        isDemo: true,
        createdBy: accountsUser._id,
      },
    ]);

    // 6. Seed Notifications & Alerts
    await Notification.insertMany([
      {
        title: 'Pending Fare Approvals',
        message: '3 recent trips have proposed negotiated fares awaiting Admin approval.',
        category: 'fare_approval',
        severity: 'warning',
        module: 'Trip Management',
        recordId: 'TRP-2026-0028',
        targetRoles: ['Admin'],
      },
      {
        title: 'Vehicle Insurance Expiring Soon',
        message: 'MH-46-CL-1904 (Suresh Yadav) insurance expires in 12 days.',
        category: 'vehicle_expiry',
        severity: 'error',
        module: 'Vehicle Master',
        recordId: 'VEH-0002',
        targetRoles: ['Admin', 'Operations'],
      },
      {
        title: 'Fitness Certificate Renewal Due',
        message: 'MH-14-GU-7712 (Harpreet Singh) fitness certificate expires in 14 days.',
        category: 'vehicle_expiry',
        severity: 'warning',
        module: 'Vehicle Master',
        recordId: 'VEH-0003',
        targetRoles: ['Admin', 'Operations'],
      },
      {
        title: 'Unallocated General Advances',
        message: '₹50,000 in general advances across 3 transport persons is awaiting trip allocation.',
        category: 'unallocated_advance',
        severity: 'info',
        module: 'Advance Payments',
        targetRoles: ['Admin', 'Accounts'],
      },
      {
        title: 'Trips Currently In Transit',
        message: '2 active consignments are currently in transit and scheduled for delivery.',
        category: 'trip_transit',
        severity: 'info',
        module: 'Trip Management',
        targetRoles: ['Admin', 'Operations'],
      },
    ]);

    await AuditLog.create({
      user: adminUser._id,
      userName: adminUser.name,
      userRole: adminUser.role,
      action: 'SEED_DEMO_DATA',
      module: 'System',
      recordId: 'INITIAL_SEED',
      remarks: 'Seeded 10 transport persons, 15 vehicles, 30 trips, advances, payments, and alerts [DEMO]',
    });

    console.log('TransVance ERP demo seed completed successfully!');
    console.log('Demo Credentials:');
    console.log('  Admin:      admin@transvance.in / Password@123');
    console.log('  Operations: ops@transvance.in / Password@123');
    console.log('  Accounts:   accounts@transvance.in / Password@123');
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
};

seedDatabase();
