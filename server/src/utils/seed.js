import 'dotenv/config';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import TransportPerson from '../models/TransportPerson.js';
import Vehicle from '../models/Vehicle.js';
import Trip from '../models/Trip.js';
import TripInvoice from '../models/TripInvoice.js';
import TripStatusHistory from '../models/TripStatusHistory.js';
import Advance from '../models/Advance.js';
import AdvanceAllocation from '../models/AdvanceAllocation.js';
import Payment from '../models/Payment.js';
import Notification from '../models/Notification.js';
import AuditLog from '../models/AuditLog.js';
import CompanySetting from '../models/CompanySetting.js';
import { ensureAndSyncTripInvoice } from '../services/invoiceService.js';
import { toDecimal128, diffPaise } from './money.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const IST = 'Asia/Kolkata';

const encodeSignedNumber = (num) => {
  let sgnNum = num << 1;
  if (num < 0) sgnNum = ~sgnNum;
  let out = '';
  while (sgnNum >= 0x20) {
    out += String.fromCharCode((0x20 | (sgnNum & 0x1f)) + 63);
    sgnNum >>= 5;
  }
  out += String.fromCharCode(sgnNum + 63);
  return out;
};

const encodePolyline = (points) => {
  let lastLat = 0;
  let lastLng = 0;
  let result = '';
  for (const pt of points) {
    const lat = Math.round(pt.lat * 1e5);
    const lng = Math.round(pt.lng * 1e5);
    result += encodeSignedNumber(lat - lastLat);
    result += encodeSignedNumber(lng - lastLng);
    lastLat = lat;
    lastLng = lng;
  }
  return result;
};

const seedDatabase = async () => {
  try {
    await connectDB();
    console.log('Clearing existing TransVance collections for 12-trip multi-user Karnataka seed...');

    await Promise.all([
      User.deleteMany({}),
      TransportPerson.deleteMany({}),
      Vehicle.deleteMany({}),
      Trip.deleteMany({}),
      TripInvoice.deleteMany({}),
      TripStatusHistory.deleteMany({}),
      Advance.deleteMany({}),
      AdvanceAllocation.deleteMany({}),
      Payment.deleteMany({}),
      Notification.deleteMany({}),
      AuditLog.deleteMany({}),
      CompanySetting.deleteMany({}),
    ]);

    // 1. Staff Users (1 Admin, 2 Operations, 2 Accounts)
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
        name: 'Karthik Rao',
        email: 'ops2@transvance.in',
        mobile: '9820445566',
        password: 'Password@123',
        role: 'Operations',
        isActive: true,
      },
      {
        userId: 'USR-0005',
        name: 'Sneha Nair',
        email: 'accounts2@transvance.in',
        mobile: '9820556677',
        password: 'Password@123',
        role: 'Accounts',
        isActive: true,
      },
    ]);

    const adminUser = users[0];
    const opsUser1 = users[1];
    const accountsUser1 = users[2];
    const opsUser2 = users[3];
    const accountsUser2 = users[4];

    await CompanySetting.create({
      companyName: 'TransVance Logistics Pvt. Ltd.',
      tagline: 'Transport Smarter. Settle Faster.',
      gstNumber: '29AABCT1234K1Z5',
      panNumber: 'AABCT1234K',
      address: 'Peenya Industrial Area Phase 2, Bengaluru, Karnataka 560058',
      supportEmail: 'ops@transvance.in',
      supportPhone: '+91 80412 34567',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      expiryAlertDays: 30,
      requireFareApprovalForPayment: true,
      accountsAssignmentMode: 'default_user',
      defaultAccountsUser: accountsUser1._id,
      updatedBy: adminUser._id,
    });

    // 2. 10 Transport Persons in Karnataka
    const personsData = [
      { personId: 'TP-0001', personName: 'Manjunath Gowda', companyName: 'Nandi Freight Carriers', mobile: '9845112201', city: 'Bengaluru (Peenya)', state: 'Karnataka', pinCode: '560058', status: 'Active' },
      { personId: 'TP-0002', personName: 'Basavaraj Patil', companyName: 'Kaveri Roadlines', mobile: '9845112202', city: 'Bengaluru (Yeshwanthpur)', state: 'Karnataka', pinCode: '560022', status: 'Active' },
      { personId: 'TP-0003', personName: 'Kiran Kumar', companyName: 'Vijayanagara Cargo Movers', mobile: '9845112203', city: 'Bengaluru (Bommasandra)', state: 'Karnataka', pinCode: '560099', status: 'Active' },
      { personId: 'TP-0004', personName: 'Siddharth Hegde', companyName: 'Malnad Fleet Services', mobile: '9845112204', city: 'Bengaluru (Whitefield)', state: 'Karnataka', pinCode: '560066', status: 'Active' },
      { personId: 'TP-0005', personName: 'Prakash Shetty', companyName: 'Coastal Karnataka Translines', mobile: '9845112205', city: 'Mysuru', state: 'Karnataka', pinCode: '570016', status: 'Active' },
      { personId: 'TP-0006', personName: 'Raghavendra Bhat', companyName: 'Sharavathi Logistics', mobile: '9845112206', city: 'Bengaluru (Nelamangala)', state: 'Karnataka', pinCode: '562123', status: 'Active' },
      { personId: 'TP-0007', personName: 'Venkatesh Murthy', companyName: 'Deccan Express Haulier', mobile: '9845112207', city: 'Tumakuru', state: 'Karnataka', pinCode: '572103', status: 'Active' },
      { personId: 'TP-0008', personName: 'Arvind Deshpande', companyName: 'Hubballi Goods Carrier', mobile: '9845112208', city: 'Hubballi', state: 'Karnataka', pinCode: '580021', status: 'Active' },
      { personId: 'TP-0009', personName: 'Naveen Kulkarni', companyName: 'Belagavi Freightways', mobile: '9845112209', city: 'Bengaluru (Hoskote)', state: 'Karnataka', pinCode: '562114', status: 'Active' },
      { personId: 'TP-0010', personName: 'Harishchandra Naik', companyName: 'Karwar Coastal Carriers', mobile: '9845112210', city: 'Mangaluru', state: 'Karnataka', pinCode: '575011', status: 'Inactive' },
    ];

    const persons = await TransportPerson.insertMany(
      personsData.map((p, idx) => ({
        ...p,
        address: `Transport Nagar, ${p.city}, Karnataka`,
        remarks: '[DEMO RECORD] Karnataka transport partner',
        isDemo: true,
        createdBy: idx % 2 === 0 ? opsUser1._id : opsUser2._id,
      }))
    );

    // 3. 10 Karnataka Vehicles
    const now = dayjs().tz(IST);
    const vehiclesSpec = [
      { vehicleId: 'VEH-0001', personIdx: 0, vehicleNumber: 'KA-02-MJ-4821', vehicleType: '14 Ft Open Truck', vehicleCapacity: 6, makeModel: 'Eicher Pro 2095', insDays: 140, fitDays: 180, permDays: 220, pucDays: 60 },
      { vehicleId: 'VEH-0002', personIdx: 0, vehicleNumber: 'KA-04-AB-1904', vehicleType: '20 Ft Closed Body', vehicleCapacity: 10, makeModel: 'Ashok Leyland Ecomet', insDays: 12, fitDays: 95, permDays: 180, pucDays: 45 },
      { vehicleId: 'VEH-0003', personIdx: 1, vehicleNumber: 'KA-51-GH-7712', vehicleType: '32 Ft SXL Container', vehicleCapacity: 15, makeModel: 'BharatBenz 2823R', insDays: 210, fitDays: 14, permDays: 190, pucDays: 80 },
      { vehicleId: 'VEH-0004', personIdx: 2, vehicleNumber: 'KA-53-CD-9034', vehicleType: '22 Ft Open Taurus', vehicleCapacity: 16, makeModel: 'Tata Signa 2823.T', insDays: 260, fitDays: 240, permDays: 180, pucDays: 120 },
      { vehicleId: 'VEH-0005', personIdx: 3, vehicleNumber: 'KA-01-EF-8840', vehicleType: '17 Ft Closed Truck', vehicleCapacity: 7, makeModel: 'Tata Ultra 1518', insDays: 185, fitDays: 190, permDays: 300, pucDays: 90 },
      { vehicleId: 'VEH-0006', personIdx: 4, vehicleNumber: 'KA-09-TR-3421', vehicleType: '19 Ft Open Truck', vehicleCapacity: 9, makeModel: 'Eicher Pro 3015', insDays: 110, fitDays: 150, permDays: 210, pucDays: 75 },
      { vehicleId: 'VEH-0007', personIdx: 5, vehicleNumber: 'KA-52-NK-6619', vehicleType: '24 Ft Container', vehicleCapacity: 12, makeModel: 'Ashok Leyland 1920', insDays: 90, fitDays: 130, permDays: 160, pucDays: 50 },
      { vehicleId: 'VEH-0008', personIdx: 6, vehicleNumber: 'KA-06-TM-5190', vehicleType: '32 Ft MXL Container', vehicleCapacity: 18, makeModel: 'Tata Prima 3525', insDays: 220, fitDays: 200, permDays: 250, pucDays: 100 },
      { vehicleId: 'VEH-0009', personIdx: 7, vehicleNumber: 'KA-25-HB-7823', vehicleType: '14 Ft Closed Body', vehicleCapacity: 5, makeModel: 'Mahindra Furio 11', insDays: 75, fitDays: 105, permDays: 145, pucDays: 20 },
      { vehicleId: 'VEH-0010', personIdx: 8, vehicleNumber: 'KA-53-HS-2311', vehicleType: '20 Ft Open Truck', vehicleCapacity: 10, makeModel: 'Eicher Pro 2110', insDays: 160, fitDays: 170, permDays: 195, pucDays: 85 },
    ];

    const vehicles = await Vehicle.insertMany(
      vehiclesSpec.map((v, idx) => ({
        vehicleId: v.vehicleId,
        transportPerson: persons[v.personIdx]._id,
        vehicleNumber: v.vehicleNumber,
        vehicleType: v.vehicleType,
        vehicleCapacity: v.vehicleCapacity,
        capacityUnit: 'MT',
        makeModel: v.makeModel,
        registrationDate: now.subtract(2, 'year').toDate(),
        insuranceExpiry: now.add(v.insDays, 'day').toDate(),
        fitnessExpiry: now.add(v.fitDays, 'day').toDate(),
        permitExpiry: now.add(v.permDays, 'day').toDate(),
        pucExpiry: now.add(v.pucDays, 'day').toDate(),
        remarks: '[DEMO RECORD] Karnataka fleet unit',
        status: 'Active',
        isDemo: true,
        createdBy: idx % 2 === 0 ? opsUser1._id : opsUser2._id,
      }))
    );

    // 4. 12 Karnataka Trips (> 8 demo records) across 2 Operations creators & 2 Accounts assignees
    const tripsSpec = [
      {
        tripId: 'TRP-2026-0001',
        daysAgo: 55,
        vIdx: 0,
        creator: opsUser1,
        assignee: accountsUser1,
        origin: 'Peenya Industrial Area Phase 2, Bengaluru, Karnataka',
        dest: 'Yeshwanthpur Industrial Suburb, Bengaluru, Karnataka',
        oCoords: { lat: 13.0285, lng: 77.5197 },
        dCoords: { lat: 13.025, lng: 77.5492 },
        distKm: 5.4,
        dur: '18 mins',
        durMin: 18,
        goods: 'CNC Machined Components',
        ref: 'PO-BLR-1001',
        negFare: 4500,
        addChg: 500,
        ded: 0,
        status: 'Completed',
        fareApproved: true,
      },
      {
        tripId: 'TRP-2026-0002',
        daysAgo: 42,
        vIdx: 2,
        creator: opsUser1,
        assignee: accountsUser1,
        origin: 'Peenya Industrial Area Phase 2, Bengaluru, Karnataka',
        dest: 'Electronic City Phase 1, Bengaluru, Karnataka',
        oCoords: { lat: 13.0285, lng: 77.5197 },
        dCoords: { lat: 12.8452, lng: 77.6602 },
        distKm: 28.5,
        dur: '1 hr 10 mins',
        durMin: 70,
        goods: 'Industrial Switchgear Panels',
        ref: 'PO-BLR-1002',
        negFare: 11500,
        addChg: 500,
        ded: 0,
        status: 'Completed',
        fareApproved: true,
      },
      {
        tripId: 'TRP-2026-0003',
        daysAgo: 31,
        vIdx: 3,
        creator: opsUser1,
        assignee: accountsUser1,
        origin: 'Bommasandra Industrial Area, Bengaluru, Karnataka',
        dest: 'Bidadi Industrial Area, Ramanagara, Karnataka',
        oCoords: { lat: 12.8168, lng: 77.6852 },
        dCoords: { lat: 12.7967, lng: 77.3826 },
        distKm: 38.2,
        dur: '1 hr 15 mins',
        durMin: 75,
        goods: 'Automotive Sheet Metal Assemblies',
        ref: 'PO-BLR-1003',
        negFare: 14000,
        addChg: 0,
        ded: 0,
        status: 'Delivered',
        fareApproved: true,
      },
      {
        tripId: 'TRP-2026-0004',
        daysAgo: 25,
        vIdx: 4,
        creator: opsUser1,
        assignee: accountsUser2,
        origin: 'Whitefield EPIP Zone, Bengaluru, Karnataka',
        dest: 'Hoskote Industrial Area, Bengaluru Rural, Karnataka',
        oCoords: { lat: 12.9698, lng: 77.75 },
        dCoords: { lat: 13.0706, lng: 77.7982 },
        distKm: 16.8,
        dur: '38 mins',
        durMin: 38,
        goods: 'Packaging Cartons & Pallets',
        ref: 'PO-BLR-1004',
        negFare: 7500,
        addChg: 500,
        ded: 0,
        status: 'Completed',
        fareApproved: true,
      },
      {
        tripId: 'TRP-2026-0005',
        daysAgo: 18,
        vIdx: 1,
        creator: opsUser1,
        assignee: accountsUser2,
        origin: 'Yeshwanthpur, Bengaluru, Karnataka',
        dest: 'Hebbal Industrial Area, Mysuru, Karnataka',
        oCoords: { lat: 13.025, lng: 77.5492 },
        dCoords: { lat: 12.3526, lng: 76.609 },
        distKm: 144.0,
        dur: '3 hrs 15 mins',
        durMin: 195,
        goods: 'Construction Hardware & Pipes',
        ref: 'PO-KA-1005',
        negFare: 18500,
        addChg: 0,
        ded: 500,
        status: 'Delivered',
        fareApproved: true,
      },
      {
        tripId: 'TRP-2026-0006',
        daysAgo: 12,
        vIdx: 5,
        creator: opsUser1,
        assignee: accountsUser2,
        origin: 'Jigani Industrial Area, Bengaluru, Karnataka',
        dest: 'Dabaspete Industrial Area, Bengaluru Rural, Karnataka',
        oCoords: { lat: 12.7824, lng: 77.6431 },
        dCoords: { lat: 13.2311, lng: 77.2435 },
        distKm: 72.4,
        dur: '1 hr 50 mins',
        durMin: 110,
        goods: 'Precision Fasteners & Valves',
        ref: 'PO-BLR-1006',
        negFare: 11000,
        addChg: 1000,
        ded: 0,
        status: 'In Transit',
        fareApproved: false,
      },
      {
        tripId: 'TRP-2026-0007',
        daysAgo: 10,
        vIdx: 6,
        creator: opsUser2,
        assignee: accountsUser1,
        origin: 'Nelamangala Logistics Park, Bengaluru, Karnataka',
        dest: 'Vasanthanarasapura Industrial Area, Tumakuru, Karnataka',
        oCoords: { lat: 13.0994, lng: 77.3941 },
        dCoords: { lat: 13.4384, lng: 77.0185 },
        distKm: 56.3,
        dur: '1 hr 20 mins',
        durMin: 80,
        goods: 'Solar Inverter Racks',
        ref: 'PO-KA-1007',
        negFare: 13500,
        addChg: 500,
        ded: 0,
        status: 'Completed',
        fareApproved: true,
      },
      {
        tripId: 'TRP-2026-0008',
        daysAgo: 8,
        vIdx: 7,
        creator: opsUser2,
        assignee: accountsUser1,
        origin: 'Peenya Industrial Area Phase 2, Bengaluru, Karnataka',
        dest: 'Narasapura Industrial Area, Kolar, Karnataka',
        oCoords: { lat: 13.0285, lng: 77.5197 },
        dCoords: { lat: 13.1361, lng: 77.9814 },
        distKm: 64.0,
        dur: '1 hr 40 mins',
        durMin: 100,
        goods: 'Cold Storage Compressors',
        ref: 'PO-KA-1008',
        negFare: 16000,
        addChg: 0,
        ded: 0,
        status: 'Delivered',
        fareApproved: true,
      },
      {
        tripId: 'TRP-2026-0009',
        daysAgo: 6,
        vIdx: 8,
        creator: opsUser2,
        assignee: accountsUser1,
        origin: 'Electronic City Phase 2, Bengaluru, Karnataka',
        dest: 'Harohalli Industrial Area, Ramanagara, Karnataka',
        oCoords: { lat: 12.8398, lng: 77.677 },
        dCoords: { lat: 12.6791, lng: 77.4712 },
        distKm: 34.6,
        dur: '55 mins',
        durMin: 55,
        goods: 'Medical Lab Enclosures',
        ref: 'PO-BLR-1009',
        negFare: 8500,
        addChg: 500,
        ded: 0,
        status: 'Assigned',
        fareApproved: false,
      },
      {
        tripId: 'TRP-2026-0010',
        daysAgo: 4,
        vIdx: 9,
        creator: opsUser2,
        assignee: accountsUser2,
        origin: 'Hoskote Industrial Area, Bengaluru Rural, Karnataka',
        dest: 'Doddaballapura Apparel Park, Bengaluru Rural, Karnataka',
        oCoords: { lat: 13.0706, lng: 77.7982 },
        dCoords: { lat: 13.2856, lng: 77.5372 },
        distKm: 43.7,
        dur: '1 hr 05 mins',
        durMin: 65,
        goods: 'Garment Bales & Textile Looms',
        ref: 'PO-BLR-1010',
        negFare: 9500,
        addChg: 500,
        ded: 0,
        status: 'Completed',
        fareApproved: true,
      },
      {
        tripId: 'TRP-2026-0011',
        daysAgo: 2,
        vIdx: 0,
        creator: opsUser2,
        assignee: accountsUser2,
        origin: 'Peenya Industrial Area Phase 2, Bengaluru, Karnataka',
        dest: 'Devanahalli Aerospace SEZ, Bengaluru, Karnataka',
        oCoords: { lat: 13.0285, lng: 77.5197 },
        dCoords: { lat: 13.2257, lng: 77.7115 },
        distKm: 36.1,
        dur: '58 mins',
        durMin: 58,
        goods: 'Aerospace Aluminum Fixtures',
        ref: 'PO-BLR-1011',
        negFare: 10500,
        addChg: 0,
        ded: 0,
        status: 'In Transit',
        fareApproved: true,
      },
      {
        tripId: 'TRP-2026-0012',
        daysAgo: 0,
        vIdx: 3,
        creator: opsUser2,
        assignee: accountsUser2,
        origin: 'Whitefield ITPL Main Rd, Bengaluru, Karnataka',
        dest: 'Bommasandra Industrial Area, Bengaluru, Karnataka',
        oCoords: { lat: 12.9855, lng: 77.736 },
        dCoords: { lat: 12.8168, lng: 77.6852 },
        distKm: 24.8,
        dur: '52 mins',
        durMin: 52,
        goods: 'UPS Battery Cabinets',
        ref: 'PO-BLR-1012',
        negFare: 9000,
        addChg: 0,
        ded: 0,
        status: 'Draft',
        fareApproved: false,
      },
    ];

    const trips = [];
    for (const spec of tripsSpec) {
      const vSpec = vehiclesSpec[spec.vIdx];
      const person = persons[vSpec.personIdx];
      const vehicle = vehicles[spec.vIdx];
      const tripDate = now.subtract(spec.daysAgo, 'day').hour(10).minute(30).toDate();
      const finalApprovedFare = spec.negFare + spec.addChg - spec.ded;

      const tripDoc = await Trip.create({
        tripId: spec.tripId,
        tripDate,
        transportPerson: person._id,
        vehicle: vehicle._id,
        driverName: `Driver ${person.personName.split(' ')[0]}`,
        driverMobile: '9740001010',
        goodsDescription: spec.goods,
        referenceNumber: spec.ref,
        loadingLocation: spec.origin,
        unloadingLocation: spec.dest,
        routeInfo: {
          originAddress: spec.origin,
          destinationAddress: spec.dest,
          originCoords: spec.oCoords,
          destinationCoords: spec.dCoords,
          estimatedDistanceKm: spec.distKm,
          estimatedDurationText: spec.dur,
          estimatedDurationMinutes: spec.durMin,
          encodedPolyline: encodePolyline([spec.oCoords, spec.dCoords]),
          source: 'estimated_fallback',
          calculatedAt: tripDate,
        },
        loadingDate: tripDate,
        expectedDeliveryDate: dayjs(tripDate).add(1, 'day').toDate(),
        actualDeliveryDate: ['Delivered', 'Completed'].includes(spec.status)
          ? dayjs(tripDate).add(1, 'day').toDate()
          : null,
        actualTravelledDistanceKm: ['Delivered', 'Completed'].includes(spec.status)
          ? Math.round((spec.distKm + 1.2) * 10) / 10
          : null,
        negotiatedFare: toDecimal128(spec.negFare),
        additionalCharges: toDecimal128(spec.addChg),
        deductions: toDecimal128(spec.ded),
        finalApprovedFare: toDecimal128(finalApprovedFare),
        fareApproval: {
          status: spec.fareApproved ? 'Approved' : 'Pending',
          proposedFare: toDecimal128(finalApprovedFare),
          approvedFare: toDecimal128(spec.fareApproved ? finalApprovedFare : 0),
          approvedBy: spec.fareApproved ? adminUser._id : null,
          approvedAt: spec.fareApproved ? tripDate : null,
          remarks: spec.fareApproved
            ? '[DEMO] Manually negotiated & approved by Admin'
            : '[DEMO] Pending fare approval',
        },
        status: spec.status,
        remarks: '[DEMO RECORD] Karnataka goods transport trip',
        isDemo: true,
        createdBy: spec.creator._id,
        assignedAccountsUser: spec.assignee._id,
      });

      trips.push({ doc: tripDoc, person, fareNum: finalApprovedFare, tripDate, assignee: spec.assignee });

      await TripStatusHistory.create({
        trip: tripDoc._id,
        previousStatus: null,
        newStatus: spec.status,
        changedBy: spec.creator._id,
        remarks: '[DEMO] Initial seeded trip status',
        changedAt: tripDate,
      });
    }

    // 5. 10 Advances (8 Trip-linked + 2 General)
    const advSpec = [
      { id: 'ADV-2026-0001', tIdx: 0, amount: 2000, mode: 'UPI', ref: 'UPI-BLR-88001' },
      { id: 'ADV-2026-0002', tIdx: 1, amount: 4000, mode: 'Bank Transfer', ref: 'UTR-BLR-88002' },
      { id: 'ADV-2026-0003', tIdx: 2, amount: 5000, mode: 'Bank Transfer', ref: 'UTR-BLR-88003' },
      { id: 'ADV-2026-0004', tIdx: 3, amount: 3000, mode: 'UPI', ref: 'UPI-BLR-88004' },
      { id: 'ADV-2026-0005', tIdx: 4, amount: 6000, mode: 'Bank Transfer', ref: 'UTR-BLR-88005' },
      { id: 'ADV-2026-0006', tIdx: 6, amount: 5000, mode: 'Cash', ref: 'CSH-BLR-88006' },
      { id: 'ADV-2026-0007', tIdx: 7, amount: 7000, mode: 'Bank Transfer', ref: 'UTR-BLR-88007' },
      { id: 'ADV-2026-0008', tIdx: 9, amount: 4000, mode: 'UPI', ref: 'UPI-BLR-88008' },
    ];

    const createdTripAdvs = [];
    for (let i = 0; i < advSpec.length; i += 1) {
      const a = advSpec[i];
      const t = trips[a.tIdx];
      const advDoc = await Advance.create({
        advanceId: a.id,
        date: t.tripDate,
        transportPerson: t.person._id,
        trip: t.doc._id,
        advanceType: 'Trip',
        amount: toDecimal128(a.amount),
        allocatedAmount: toDecimal128(a.amount),
        unallocatedBalance: toDecimal128(0),
        paymentMode: a.mode,
        transactionReference: a.ref,
        remarks: `[DEMO RECORD] Trip-linked advance for ${t.doc.tripId}`,
        status: 'Active',
        isDemo: true,
        createdBy: t.assignee._id,
      });
      createdTripAdvs.push({ advDoc, tripEntry: t, amount: a.amount, seq: i + 1 });
    }

    const genAdv1 = await Advance.create({
      advanceId: 'ADV-2026-0009',
      date: now.subtract(5, 'day').toDate(),
      transportPerson: persons[2]._id,
      trip: null,
      advanceType: 'General',
      amount: toDecimal128(10000),
      allocatedAmount: toDecimal128(3000),
      unallocatedBalance: toDecimal128(7000),
      paymentMode: 'Bank Transfer',
      transactionReference: 'UTR-GEN-5501',
      remarks: '[DEMO RECORD] General advance (partially allocated)',
      status: 'Active',
      isDemo: true,
      createdBy: accountsUser1._id,
    });

    await Advance.create({
      advanceId: 'ADV-2026-0010',
      date: now.subtract(2, 'day').toDate(),
      transportPerson: persons[3]._id,
      trip: null,
      advanceType: 'General',
      amount: toDecimal128(8000),
      allocatedAmount: toDecimal128(0),
      unallocatedBalance: toDecimal128(8000),
      paymentMode: 'UPI',
      transactionReference: 'UPI-GEN-7782',
      remarks: '[DEMO RECORD] Unallocated general advance',
      status: 'Active',
      isDemo: true,
      createdBy: accountsUser2._id,
    });

    const allocDocs = createdTripAdvs.map((x) => ({
      allocationId: `ALLOC-2026-${String(x.seq).padStart(4, '0')}`,
      advance: x.advDoc._id,
      trip: x.tripEntry.doc._id,
      transportPerson: x.tripEntry.person._id,
      allocatedAmount: toDecimal128(x.amount),
      allocationDate: x.tripEntry.tripDate,
      remarks: '[DEMO] Direct trip advance allocation',
      isDemo: true,
      createdBy: x.tripEntry.assignee._id,
    }));

    allocDocs.push({
      allocationId: 'ALLOC-2026-0009',
      advance: genAdv1._id,
      trip: trips[2].doc._id,
      transportPerson: persons[2]._id,
      allocatedAmount: toDecimal128(3000),
      allocationDate: now.subtract(4, 'day').toDate(),
      remarks: '[DEMO] Partial allocation from general advance',
      isDemo: true,
      createdBy: accountsUser1._id,
    });

    await AdvanceAllocation.insertMany(allocDocs);

    // 6. 10 Final Payments (Paid, Partially Paid, & 1 Reversed entry)
    const trip1Remaining = diffPaise(trips[0].fareNum, 2000); // 3000
    await Payment.insertMany([
      {
        paymentId: 'PAY-2026-0001',
        paymentDate: dayjs(trips[0].tripDate).add(1, 'day').toDate(),
        transportPerson: trips[0].person._id,
        trip: trips[0].doc._id,
        amount: toDecimal128(2000),
        paymentMode: 'UPI',
        transactionReference: 'UPI-BLR-91001',
        remarks: '[DEMO RECORD] Part final payment',
        status: 'Completed',
        isDemo: true,
        createdBy: accountsUser1._id,
      },
      {
        paymentId: 'PAY-2026-0002',
        paymentDate: dayjs(trips[0].tripDate).add(2, 'day').toDate(),
        transportPerson: trips[0].person._id,
        trip: trips[0].doc._id,
        amount: toDecimal128(diffPaise(trip1Remaining, 2000)),
        paymentMode: 'Bank Transfer',
        transactionReference: 'NEFT-BLR-95002',
        remarks: '[DEMO RECORD] Balance final settlement (TRP-2026-0001 Paid)',
        status: 'Completed',
        isDemo: true,
        createdBy: accountsUser1._id,
      },
      {
        paymentId: 'PAY-2026-0003',
        paymentDate: dayjs(trips[1].tripDate).add(3, 'day').toDate(),
        transportPerson: trips[1].person._id,
        trip: trips[1].doc._id,
        amount: toDecimal128(4000),
        paymentMode: 'Bank Transfer',
        transactionReference: 'NEFT-BLR-33003',
        remarks: '[DEMO RECORD] Partial payment; balance pending settlement',
        status: 'Completed',
        isDemo: true,
        createdBy: accountsUser1._id,
      },
      {
        paymentId: 'PAY-2026-0004',
        paymentDate: dayjs(trips[2].tripDate).add(2, 'day').toDate(),
        transportPerson: trips[2].person._id,
        trip: trips[2].doc._id,
        amount: toDecimal128(3000),
        paymentMode: 'UPI',
        transactionReference: 'UPI-BLR-95004',
        remarks: '[DEMO RECORD] Partial payment on TRP-2026-0003',
        status: 'Completed',
        isDemo: true,
        createdBy: accountsUser1._id,
      },
      {
        paymentId: 'PAY-2026-0005',
        paymentDate: dayjs(trips[1].tripDate).add(4, 'day').toDate(),
        transportPerson: trips[1].person._id,
        trip: trips[1].doc._id,
        amount: toDecimal128(2500),
        paymentMode: 'Cheque',
        transactionReference: 'CHQ-REV-005',
        remarks: '[DEMO RECORD] Incorrect cheque entry reversed with audit trail',
        status: 'Reversed',
        reversedBy: accountsUser1._id,
        reversedAt: dayjs(trips[1].tripDate).add(4, 'day').toDate(),
        reversalReason: 'Demo reversal entry',
        isDemo: true,
        createdBy: accountsUser1._id,
      },
      {
        paymentId: 'PAY-2026-0006',
        paymentDate: dayjs(trips[3].tripDate).add(2, 'day').toDate(),
        transportPerson: trips[3].person._id,
        trip: trips[3].doc._id,
        amount: toDecimal128(5000),
        paymentMode: 'Bank Transfer',
        transactionReference: 'NEFT-BLR-95006',
        remarks: '[DEMO RECORD] Balance final settlement (TRP-2026-0004 Paid)',
        status: 'Completed',
        isDemo: true,
        createdBy: accountsUser2._id,
      },
      {
        paymentId: 'PAY-2026-0007',
        paymentDate: dayjs(trips[4].tripDate).add(2, 'day').toDate(),
        transportPerson: trips[4].person._id,
        trip: trips[4].doc._id,
        amount: toDecimal128(6000),
        paymentMode: 'Bank Transfer',
        transactionReference: 'NEFT-BLR-95007',
        remarks: '[DEMO RECORD] Partial settlement on TRP-2026-0005',
        status: 'Completed',
        isDemo: true,
        createdBy: accountsUser2._id,
      },
      {
        paymentId: 'PAY-2026-0008',
        paymentDate: dayjs(trips[6].tripDate).add(2, 'day').toDate(),
        transportPerson: trips[6].person._id,
        trip: trips[6].doc._id,
        amount: toDecimal128(9000),
        paymentMode: 'Bank Transfer',
        transactionReference: 'NEFT-BLR-95008',
        remarks: '[DEMO RECORD] Balance final settlement (TRP-2026-0007 Paid)',
        status: 'Completed',
        isDemo: true,
        createdBy: accountsUser1._id,
      },
      {
        paymentId: 'PAY-2026-0009',
        paymentDate: dayjs(trips[7].tripDate).add(2, 'day').toDate(),
        transportPerson: trips[7].person._id,
        trip: trips[7].doc._id,
        amount: toDecimal128(4000),
        paymentMode: 'UPI',
        transactionReference: 'UPI-BLR-95009',
        remarks: '[DEMO RECORD] Partial payment on TRP-2026-0008',
        status: 'Completed',
        isDemo: true,
        createdBy: accountsUser1._id,
      },
      {
        paymentId: 'PAY-2026-0010',
        paymentDate: dayjs(trips[9].tripDate).add(1, 'day').toDate(),
        transportPerson: trips[9].person._id,
        trip: trips[9].doc._id,
        amount: toDecimal128(6000),
        paymentMode: 'Bank Transfer',
        transactionReference: 'NEFT-BLR-95010',
        remarks: '[DEMO RECORD] Balance final settlement (TRP-2026-0010 Paid)',
        status: 'Completed',
        isDemo: true,
        createdBy: accountsUser2._id,
      },
    ]);

    // 7. Auto-generate & synchronize TripInvoice for all 12 trips
    for (const t of trips) {
      await ensureAndSyncTripInvoice(t.doc);
    }

    await Notification.insertMany([
      {
        title: 'Pending Fare Approvals',
        message: '3 Bengaluru/Karnataka trips have proposed negotiated fares awaiting Admin approval.',
        category: 'fare_approval',
        severity: 'warning',
        module: 'Trip Management',
        recordId: 'TRP-2026-0006',
        targetRoles: ['Admin'],
      },
      {
        title: 'Vehicle Insurance Expiring Soon',
        message: 'KA-04-AB-1904 (Manjunath Gowda) insurance expires in 12 days.',
        category: 'vehicle_expiry',
        severity: 'error',
        module: 'Vehicle Master',
        recordId: 'VEH-0002',
        targetRoles: ['Admin', 'Operations'],
      },
    ]);

    await AuditLog.create({
      user: adminUser._id,
      userName: adminUser.name,
      userRole: adminUser.role,
      action: 'SEED_DEMO_DATA',
      module: 'System',
      recordId: 'KARNATAKA_12_TRIPS_MULTI_USER',
      remarks: 'Seeded 12 trips, 12 invoices, 10 persons, 10 vehicles across 2 Operations & 2 Accounts users',
    });

    console.log('TransVance ERP 12-trip multi-user seed + TripInvoices completed!');
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
};

seedDatabase();
