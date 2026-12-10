import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  MenuItem,
  Pagination,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddRoadRoundedIcon from '@mui/icons-material/AddRoadRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import FilterAltOffRoundedIcon from '@mui/icons-material/FilterAltOffRounded';
import RouteRoundedIcon from '@mui/icons-material/RouteRounded';
import MyLocationRoundedIcon from '@mui/icons-material/MyLocationRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import AddCircleOutlineRoundedIcon from '@mui/icons-material/AddCircleOutlineRounded';
import RemoveCircleOutlineRoundedIcon from '@mui/icons-material/RemoveCircleOutlineRounded';
import dayjs from 'dayjs';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  extractErrorMessage,
  mapsApi,
  settingsApi,
  transportPersonApi,
  tripApi,
  vehicleApi,
} from '../../services/api';
import { LocationAutocompleteField } from '../../components/maps/LocationAutocompleteField';
import { RouteMapPreview } from '../../components/maps/RouteMapPreview';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateIST, formatINR, getStatusChipColor } from '../../utils/formatters';
import { DemoBadge, EmptyState, ErrorBanner, TableSkeleton } from '../../components/common/StateFeedback';
import { TripDetailDialog } from './TripDetailDialog';
import { TripInvoiceDialog } from '../../components/invoices/TripInvoiceDialog';

const TRIP_STATUSES = ['Draft', 'Assigned', 'In Transit', 'Delivered', 'Completed', 'Cancelled'];

const tripFormSchema = z.object({
  tripDate: z.string().min(1, 'Trip date is required'),
  transportPerson: z.string().min(1, 'Select a Transport Person'),
  vehicle: z.string().min(1, 'Select a Vehicle'),
  driverName: z.string().trim().max(100).optional().default(''),
  driverMobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter valid 10-digit mobile')
    .optional()
    .or(z.literal('')),
  goodsDescription: z.string().trim().min(2, 'Goods description is required').max(300),
  referenceNumber: z.string().trim().max(80).optional().default(''),
  loadingLocation: z.string().trim().min(2, 'Loading location is required').max(200),
  unloadingLocation: z.string().trim().min(2, 'Unloading location is required').max(200),
  estimatedDistanceKm: z.string().optional().default(''),
  estimatedDurationText: z.string().trim().max(80).optional().default(''),
  loadingDate: z.string().optional().default(''),
  expectedDeliveryDate: z.string().optional().default(''),
  negotiatedFare: z.coerce
    .number({ invalid_type_error: 'Enter negotiated fare' })
    .min(0, 'Cannot be negative'),
  additionalCharges: z.coerce.number().min(0, 'Cannot be negative').default(0),
  deductions: z.coerce.number().min(0, 'Cannot be negative').default(0),
  status: z.enum(['Draft', 'Assigned', 'In Transit', 'Delivered', 'Completed', 'Cancelled']).default('Draft'),
  assignedAccountsUser: z.string().optional().default(''),
  remarks: z.string().trim().max(500).optional().default(''),
  fareChangeRemarks: z.string().trim().max(300).optional().default(''),
});

const toDateInput = (val) => (val ? dayjs(val).format('YYYY-MM-DD') : '');

export const TripsPage = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('Admin');
  const canEdit = hasRole('Admin', 'Operations');

  const [trips, setTrips] = useState([]);
  const [persons, setPersons] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });

  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [personFilter, setPersonFilter] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fareStatusFilter, setFareStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);

  const [routeState, setRouteState] = useState({
    originCoords: null,
    destinationCoords: null,
    waypoints: [],
    estimatedDistanceKm: null,
    estimatedDurationText: '',
    estimatedDurationMinutes: null,
    encodedPolyline: '',
    calculatedAt: null,
    source: '',
  });
  const [dropPoints, setDropPoints] = useState([{ address: '', coords: null }]);
  const [calculatingRoute, setCalculatingRoute] = useState(false);
  const [companySettings, setCompanySettings] = useState(null);
  const [accountsUsers, setAccountsUsers] = useState([]);
  const [invoiceTripId, setInvoiceTripId] = useState(null);
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(tripFormSchema),
    defaultValues: {
      tripDate: dayjs().format('YYYY-MM-DD'),
      transportPerson: '',
      vehicle: '',
      driverName: '',
      driverMobile: '',
      goodsDescription: '',
      referenceNumber: '',
      loadingLocation: '',
      unloadingLocation: '',
      estimatedDistanceKm: '',
      estimatedDurationText: '',
      loadingDate: dayjs().format('YYYY-MM-DD'),
      expectedDeliveryDate: '',
      negotiatedFare: '',
      additionalCharges: 0,
      deductions: 0,
      status: 'Draft',
      assignedAccountsUser: '',
      remarks: '',
      fareChangeRemarks: '',
    },
  });

  const watchedPerson = watch('transportPerson');
  const watchedNeg = Number(watch('negotiatedFare') || 0);
  const watchedAdd = Number(watch('additionalCharges') || 0);
  const watchedDed = Number(watch('deductions') || 0);
  const previewFinalFare = Math.max(0, watchedNeg + watchedAdd - watchedDed);

  useEffect(() => {
    Promise.all([
      transportPersonApi.list({ all: 'true' }),
      vehicleApi.list({ all: 'true' }),
      settingsApi.get(),
      canEdit ? tripApi.getAccountsAssignees() : Promise.resolve({ data: [] }),
    ])
      .then(([pRes, vRes, sRes, aRes]) => {
        setPersons(pRes.data || []);
        setVehicles(vRes.data || []);
        setCompanySettings(sRes.data || null);
        setAccountsUsers(aRes.data || []);
      })
      .catch(() => {});
  }, [canEdit]);

  const loadTrips = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await tripApi.list({
        search,
        startDate,
        endDate,
        transportPerson: personFilter,
        vehicle: vehicleFilter,
        status: statusFilter,
        fareStatus: fareStatusFilter,
        page,
        limit: 10,
      });
      setTrips(res.data || []);
      setMeta(res.meta || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load trips'));
    } finally {
      setLoading(false);
    }
  }, [search, startDate, endDate, personFilter, vehicleFilter, statusFilter, fareStatusFilter, page]);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  const formVehicles = useMemo(() => {
    if (!watchedPerson) return [];
    return vehicles.filter((v) => {
      const ownerId = v.transportPerson?._id || v.transportPerson;
      if (String(ownerId) !== String(watchedPerson)) return false;
      if (!editingTrip && v.status !== 'Active') return false;
      return true;
    });
  }, [vehicles, watchedPerson, editingTrip]);

  const activePersons = useMemo(
    () => (editingTrip ? persons : persons.filter((p) => p.status === 'Active')),
    [persons, editingTrip]
  );

  const openCreateModal = () => {
    setEditingTrip(null);
    setDropPoints([{ address: '', coords: null }]);
    setRouteState({
      originCoords: null,
      destinationCoords: null,
      waypoints: [],
      estimatedDistanceKm: null,
      estimatedDurationText: '',
      estimatedDurationMinutes: null,
      encodedPolyline: '',
      calculatedAt: null,
      source: '',
    });
    reset({
      tripDate: dayjs().format('YYYY-MM-DD'),
      transportPerson: '',
      vehicle: '',
      driverName: '',
      driverMobile: '',
      goodsDescription: '',
      referenceNumber: '',
      loadingLocation: '',
      unloadingLocation: '',
      estimatedDistanceKm: '',
      estimatedDurationText: '',
      loadingDate: dayjs().format('YYYY-MM-DD'),
      expectedDeliveryDate: '',
      negotiatedFare: '',
      additionalCharges: 0,
      deductions: 0,
      status: 'Assigned',
      assignedAccountsUser: '',
      remarks: '',
      fareChangeRemarks: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (t) => {
    setEditingTrip(t);
    const existingDrops =
      Array.isArray(t.dropPoints) && t.dropPoints.length > 0
        ? t.dropPoints.map((d) => ({
            address: d.address || '',
            coords: d.coords?.lat ? d.coords : null,
          }))
        : [
            {
              address: t.unloadingLocation || '',
              coords: t.routeInfo?.destinationCoords?.lat ? t.routeInfo.destinationCoords : null,
            },
          ];
    setDropPoints(existingDrops);
    setRouteState({
      originCoords: t.routeInfo?.originCoords?.lat ? t.routeInfo.originCoords : null,
      destinationCoords: t.routeInfo?.destinationCoords?.lat ? t.routeInfo.destinationCoords : null,
      waypoints: t.routeInfo?.waypoints || [],
      estimatedDistanceKm: t.routeInfo?.estimatedDistanceKm ?? null,
      estimatedDurationText: t.routeInfo?.estimatedDurationText || '',
      estimatedDurationMinutes: t.routeInfo?.estimatedDurationMinutes ?? null,
      encodedPolyline: t.routeInfo?.encodedPolyline || '',
      calculatedAt: t.routeInfo?.calculatedAt || null,
      source: t.routeInfo?.source || '',
    });
    reset({
      tripDate: toDateInput(t.tripDate),
      transportPerson: t.transportPerson?._id || '',
      vehicle: t.vehicle?._id || '',
      driverName: t.driverName || '',
      driverMobile: t.driverMobile || '',
      goodsDescription: t.goodsDescription || '',
      referenceNumber: t.referenceNumber || '',
      loadingLocation: t.loadingLocation || '',
      unloadingLocation: t.unloadingLocation || '',
      estimatedDistanceKm: t.routeInfo?.estimatedDistanceKm ?? '',
      estimatedDurationText: t.routeInfo?.estimatedDurationText || '',
      loadingDate: toDateInput(t.loadingDate),
      expectedDeliveryDate: toDateInput(t.expectedDeliveryDate),
      negotiatedFare: t.negotiatedFare ?? 0,
      additionalCharges: t.additionalCharges ?? 0,
      deductions: t.deductions ?? 0,
      status: t.status || 'Draft',
      assignedAccountsUser: t.assignedAccountsUser?._id || '',
      remarks: t.remarks || '',
      fareChangeRemarks: '',
    });
    setFormOpen(true);
  };

  const handleUseCompanyLocation = () => {
    const companyLabel = companySettings?.companyName
      ? `${companySettings.companyName}${companySettings.address ? `, ${companySettings.address}` : ''}`
      : 'TransVance Logistics Pvt. Ltd., Peenya Industrial Area, Bengaluru, Karnataka';

    setValue('loadingLocation', companyLabel, { shouldValidate: true });

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
          };
          setRouteState((prev) => ({ ...prev, originCoords: coords }));
          showToast(`Present GPS locked for ${companySettings?.companyName || 'Company'}`, 'info');
        },
        () => {
          setRouteState((prev) => ({ ...prev, originCoords: null }));
          showToast('Using configured Company Address as pickup location', 'info');
        },
        { timeout: 4000 }
      );
    } else {
      setRouteState((prev) => ({ ...prev, originCoords: null }));
      showToast('Using configured Company Address as pickup location', 'info');
    }
  };

  const syncUnloadingSummary = (drops) => {
    const filled = drops.map((d) => d.address.trim()).filter(Boolean);
    const summary =
      filled.length > 1
        ? filled.map((addr) => addr.split(',')[0].trim()).join(' → ')
        : filled[0] || '';
    setValue('unloadingLocation', summary, { shouldValidate: true });
  };

  const handleDropAddressChange = (idx, address) => {
    setDropPoints((prev) => {
      const next = prev.map((item, i) => (i === idx ? { ...item, address, coords: null } : item));
      syncUnloadingSummary(next);
      return next;
    });
  };

  const handleDropSelect = (idx, { address, coords }) => {
    setDropPoints((prev) => {
      const next = prev.map((item, i) => (i === idx ? { address, coords } : item));
      syncUnloadingSummary(next);
      if (idx === next.length - 1) {
        setRouteState((rs) => ({ ...rs, destinationCoords: coords }));
      }
      return next;
    });
  };

  const handleAddDropPoint = () => {
    setDropPoints((prev) => [...prev, { address: '', coords: null }]);
  };

  const handleRemoveDropPoint = (idx) => {
    if (dropPoints.length <= 1) return;
    setDropPoints((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      syncUnloadingSummary(next);
      return next;
    });
  };

  const handleCalculateRoute = async () => {
    const originAddress = watch('loadingLocation');
    const validDrops = dropPoints.filter((d) => d.address.trim().length >= 2);
    if (!originAddress || validDrops.length === 0) {
      showToast('Enter Loading Location and at least one Drop Point first.', 'warning');
      return;
    }

    const lastDrop = validDrops[validDrops.length - 1];
    setCalculatingRoute(true);
    try {
      const res = await mapsApi.calculateRoute({
        originAddress,
        destinationAddress: lastDrop.address,
        originCoords: routeState.originCoords,
        destinationCoords: lastDrop.coords || routeState.destinationCoords,
        dropPoints: validDrops,
      });
      const r = res.data;
      if (Array.isArray(r.dropPoints) && r.dropPoints.length > 0) {
        setDropPoints(r.dropPoints);
      }
      setRouteState({
        originCoords: r.originCoords || null,
        destinationCoords: r.destinationCoords || null,
        waypoints: r.waypoints || [],
        estimatedDistanceKm: r.estimatedDistanceKm,
        estimatedDurationText: r.estimatedDurationText,
        estimatedDurationMinutes: r.estimatedDurationMinutes,
        encodedPolyline: r.encodedPolyline || '',
        calculatedAt: r.calculatedAt,
        source: r.source || '',
      });
      setValue('estimatedDistanceKm', String(r.estimatedDistanceKm ?? ''));
      setValue('estimatedDurationText', r.estimatedDurationText || '');
      showToast(
        `Estimated multi-stop route (${validDrops.length} drop${validDrops.length > 1 ? 's' : ''}): ${r.estimatedDistanceKm} km (${r.estimatedDurationText}). Enter negotiated fare manually.`,
        'info'
      );
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to calculate route'), 'error');
    } finally {
      setCalculatingRoute(false);
    }
  };

  const onSubmit = async (values) => {
    const validDrops = dropPoints
      .filter((d) => d.address.trim().length >= 2)
      .map((d) => ({
        address: d.address.trim(),
        coords: d.coords || { lat: null, lng: null },
      }));
    const finalDrops =
      validDrops.length > 0
        ? validDrops
        : [{ address: values.unloadingLocation, coords: routeState.destinationCoords || { lat: null, lng: null } }];

    const unloadingSummary =
      finalDrops.length > 1
        ? finalDrops.map((d) => d.address.split(',')[0].trim()).join(' → ')
        : finalDrops[0].address;

    const payload = {
      ...values,
      unloadingLocation: unloadingSummary,
      dropPoints: finalDrops,
      assignedAccountsUser: values.assignedAccountsUser || null,
      routeInfo: {
        originAddress: values.loadingLocation,
        destinationAddress: finalDrops[finalDrops.length - 1].address,
        originCoords: routeState.originCoords || { lat: null, lng: null },
        destinationCoords:
          finalDrops[finalDrops.length - 1].coords || routeState.destinationCoords || { lat: null, lng: null },
        waypoints: finalDrops.slice(0, -1),
        estimatedDistanceKm:
          values.estimatedDistanceKm !== '' ? Number(values.estimatedDistanceKm) : routeState.estimatedDistanceKm,
        estimatedDurationText: values.estimatedDurationText || routeState.estimatedDurationText || '',
        estimatedDurationMinutes: routeState.estimatedDurationMinutes,
        encodedPolyline: routeState.encodedPolyline || '',
        source: routeState.source || '',
        calculatedAt: routeState.calculatedAt,
      },
    };
    try {
      if (editingTrip) {
        const res = await tripApi.update(editingTrip._id, payload);
        showToast(res.message, 'success');
      } else {
        const res = await tripApi.create(payload);
        showToast(res.message, 'success');
      }
      setFormOpen(false);
      await loadTrips();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to save trip'), 'error');
    }
  };

  const fetchTripDetail = async (id) => {
    setDetailLoading(true);
    try {
      const res = await tripApi.getById(id);
      setDetailData(res.data);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load trip details'), 'error');
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const openDetailModal = async (t) => {
    setDetailOpen(true);
    setDetailData(null);
    await fetchTripDetail(t._id);
  };

  const handleDeleteTrip = async (t) => {
    if (!window.confirm(`Delete trip ${t.tripId} and its draft invoice? This only works if no advances or payments are recorded.`)) {
      return;
    }
    try {
      const res = await tripApi.delete(t._id);
      showToast(res.message, 'success');
      await loadTrips();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to delete trip'), 'error');
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setPersonFilter('');
    setVehicleFilter('');
    setStatusFilter('');
    setFareStatusFilter('');
    setPage(1);
  };

  const fareLockedForNonAdmin = Boolean(
    editingTrip && editingTrip.fareApproval?.status === 'Approved' && !isAdmin
  );

  return (
    <Box>
      <div className="tv-page-header">
        <Box>
          <Typography variant="h5" fontWeight={800}>
            Trip Management & Fare Approval
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Dispatch goods trips, enter manual negotiated fares, and manage Admin fare approvals
          </Typography>
        </Box>
        {canEdit && (
          <Button variant="contained" startIcon={<AddRoadRoundedIcon />} onClick={openCreateModal}>
            Create Trip
          </Button>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadTrips} />}

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          {/* Search & Multi-filter bar */}
          <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.2} sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
            <TextField
              size="small"
              placeholder="Search Trip ID, origin, destination, goods, PO..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              sx={{ minWidth: 250, flex: 1 }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRoundedIcon fontSize="small" />
                  </InputAdornment>
                ),
              }}
            />
            <TextField
              type="date"
              size="small"
              label="From"
              InputLabelProps={{ shrink: true }}
              value={startDate}
              onChange={(e) => {
                setPage(1);
                setStartDate(e.target.value);
              }}
              sx={{ width: 145 }}
            />
            <TextField
              type="date"
              size="small"
              label="To"
              InputLabelProps={{ shrink: true }}
              value={endDate}
              onChange={(e) => {
                setPage(1);
                setEndDate(e.target.value);
              }}
              sx={{ width: 145 }}
            />
            <TextField
              select
              size="small"
              label="Transport Person"
              value={personFilter}
              onChange={(e) => {
                setPage(1);
                setPersonFilter(e.target.value);
              }}
              sx={{ minWidth: 180 }}
            >
              <MenuItem value="">All Persons</MenuItem>
              {persons.map((p) => (
                <MenuItem key={p._id} value={p._id}>
                  {p.personId} — {p.personName}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Vehicle"
              value={vehicleFilter}
              onChange={(e) => {
                setPage(1);
                setVehicleFilter(e.target.value);
              }}
              sx={{ minWidth: 155 }}
            >
              <MenuItem value="">All Vehicles</MenuItem>
              {vehicles.map((v) => (
                <MenuItem key={v._id} value={v._id}>
                  {v.vehicleNumber}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Status"
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              sx={{ minWidth: 135 }}
            >
              <MenuItem value="">All Status</MenuItem>
              {TRIP_STATUSES.map((s) => (
                <MenuItem key={s} value={s}>
                  {s}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Fare Approval"
              value={fareStatusFilter}
              onChange={(e) => {
                setPage(1);
                setFareStatusFilter(e.target.value);
              }}
              sx={{ minWidth: 145 }}
            >
              <MenuItem value="">All Fares</MenuItem>
              <MenuItem value="Pending">Pending</MenuItem>
              <MenuItem value="Approved">Approved</MenuItem>
              <MenuItem value="Rejected">Rejected</MenuItem>
            </TextField>
            {(search || startDate || endDate || personFilter || vehicleFilter || statusFilter || fareStatusFilter) && (
              <Button size="small" variant="outlined" startIcon={<FilterAltOffRoundedIcon />} onClick={handleResetFilters}>
                Clear
              </Button>
            )}
          </Stack>

          {loading ? (
            <TableSkeleton rows={6} columns={8} />
          ) : trips.length === 0 ? (
            <EmptyState title="No trips match your filters" subtitle="Create a new trip or reset filters." />
          ) : (
            <>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>Trip ID</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>Date</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>Partner</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>Route</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>Fare</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>Status</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {trips.map((t) => {
                      const shortLoc = (loc) => String(loc || '').split(',')[0].trim() || '—';
                      return (
                      <TableRow key={t._id} hover>
                        <TableCell sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                          {t.tripId}
                          {t.isDemo && <DemoBadge />}
                        </TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateIST(t.tripDate)}</TableCell>
                        <TableCell sx={{ maxWidth: 160 }}>
                          <Typography variant="body2" fontWeight={600} noWrap>
                            {t.transportPerson?.personName || '—'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ maxWidth: 260 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.7 }}>
                            <Typography variant="body2" noWrap title={`${t.loadingLocation} → ${t.unloadingLocation}`}>
                              {shortLoc(t.loadingLocation)} → {shortLoc(t.unloadingLocation)}
                            </Typography>
                            {Array.isArray(t.dropPoints) && t.dropPoints.length > 1 && (
                              <Chip
                                size="small"
                                label={`+${t.dropPoints.length - 1}`}
                                color="secondary"
                                variant="outlined"
                                sx={{ height: 18, fontSize: '0.66rem', flexShrink: 0 }}
                              />
                            )}
                          </Box>
                        </TableCell>
                        <TableCell align="right" className="tv-mono" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                          {formatINR(t.finalApprovedFare)}
                        </TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>
                          <Chip label={t.status} size="small" color={getStatusChipColor(t.status)} />
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                          <Tooltip title="Preview Invoice">
                            <IconButton
                              size="small"
                              color="secondary"
                              onClick={() => {
                                setInvoiceTripId(t._id);
                                setInvoiceOpen(true);
                              }}
                            >
                              <DescriptionRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="View Details, Approve Fare, Print & Docs">
                            <IconButton size="small" color="primary" onClick={() => openDetailModal(t)}>
                              <VisibilityRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {canEdit && (
                            <>
                              <Tooltip title="Edit Trip">
                                <IconButton size="small" onClick={() => openEditModal(t)}>
                                  <EditRoundedIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Delete Trip (if no advances/payments)">
                                <IconButton size="small" color="error" onClick={() => handleDeleteTrip(t)}>
                                  <DeleteOutlineRoundedIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </>
                          )}
                        </TableCell>
                      </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>

              {meta.totalPages > 1 && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
                  <Typography variant="caption" color="text.secondary">
                    Showing {trips.length} of {meta.total} trips
                  </Typography>
                  <Pagination
                    count={meta.totalPages}
                    page={meta.page}
                    onChange={(_, val) => setPage(val)}
                    color="primary"
                    size="small"
                  />
                </Box>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Trip Modal */}
      <Dialog open={formOpen} onClose={() => setFormOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle fontWeight={700}>
          {editingTrip ? `Edit Trip (${editingTrip.tripId})` : 'Create New Goods Trip'}
        </DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <DialogContent dividers>
            <Typography variant="subtitle2" fontWeight={700} color="primary" sx={{ mb: 1.5 }}>
              Partner & Vehicle Assignment
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mb: 2 }}>
              <TextField
                label="Trip Date *"
                type="date"
                size="small"
                InputLabelProps={{ shrink: true }}
                {...register('tripDate')}
                error={Boolean(errors.tripDate)}
                helperText={errors.tripDate?.message}
              />

              <TextField
                select
                label="Transport Person *"
                size="small"
                value={watch('transportPerson')}
                onChange={(e) => {
                  setValue('transportPerson', e.target.value, { shouldValidate: true });
                  setValue('vehicle', '', { shouldValidate: true });
                }}
                error={Boolean(errors.transportPerson)}
                helperText={errors.transportPerson?.message}
              >
                <MenuItem value="">Select Transport Person</MenuItem>
                {activePersons.map((p) => (
                  <MenuItem key={p._id} value={p._id}>
                    {p.personId} — {p.personName}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                select
                label="Vehicle *"
                size="small"
                disabled={!watchedPerson}
                value={watch('vehicle')}
                {...register('vehicle')}
                error={Boolean(errors.vehicle)}
                helperText={
                  errors.vehicle?.message ||
                  (!watchedPerson
                    ? 'Select a Transport Person first'
                    : formVehicles.length === 0
                      ? 'No active vehicles registered for this person'
                      : '')
                }
              >
                <MenuItem value="">Select Vehicle</MenuItem>
                {formVehicles.map((v) => (
                  <MenuItem key={v._id} value={v._id}>
                    {v.vehicleNumber} — {v.vehicleType} ({v.vehicleCapacity} {v.capacityUnit})
                  </MenuItem>
                ))}
              </TextField>

              {!editingTrip && (
                <TextField select label="Initial Status" size="small" value={watch('status')} {...register('status')}>
                  <MenuItem value="Draft">Draft</MenuItem>
                  <MenuItem value="Assigned">Assigned</MenuItem>
                  <MenuItem value="In Transit">In Transit</MenuItem>
                </TextField>
              )}

              <TextField label="Driver Name (optional)" size="small" {...register('driverName')} />
              <TextField
                label="Driver Mobile (optional)"
                size="small"
                placeholder="98XXXXXXXX"
                {...register('driverMobile')}
                error={Boolean(errors.driverMobile)}
                helperText={errors.driverMobile?.message}
              />

              {!editingTrip && canEdit && (
                <TextField
                  select
                  label="Assign Accounts Manager (Accounts User)"
                  size="small"
                  value={watch('assignedAccountsUser')}
                  {...register('assignedAccountsUser')}
                  helperText="Select which Accounts user will manage invoices, advances & settlements for this trip (or leave on Automatic)"
                >
                  <MenuItem value="">Automatic (Configured Policy)</MenuItem>
                  {accountsUsers.map((u) => (
                    <MenuItem key={u._id} value={u._id}>
                      {u.userId} — {u.name} ({u.email})
                    </MenuItem>
                  ))}
                </TextField>
              )}
            </Box>

            <Divider sx={{ my: 2 }} />
            <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <Typography variant="subtitle2" fontWeight={700} color="primary">
                Route & Consignment (Places Search + Routes API)
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Button
                  size="small"
                  variant="outlined"
                  color="secondary"
                  startIcon={<MyLocationRoundedIcon />}
                  onClick={handleUseCompanyLocation}
                >
                  Use Company / Present Location
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="info"
                  startIcon={<RouteRoundedIcon />}
                  disabled={calculatingRoute}
                  onClick={handleCalculateRoute}
                >
                  {calculatingRoute ? 'Calculating Route...' : 'Calculate Route Distance & Time'}
                </Button>
              </Stack>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mb: 1.5 }}>
              <LocationAutocompleteField
                label="Loading Location (Company / Pickup) *"
                placeholder="Search company, area, or click Use Company Location..."
                value={watch('loadingLocation')}
                coords={routeState.originCoords}
                error={Boolean(errors.loadingLocation)}
                helperText={errors.loadingLocation?.message}
                onChangeAddress={(addr) => {
                  setValue('loadingLocation', addr, { shouldValidate: true });
                  setRouteState((prev) => ({ ...prev, originCoords: null }));
                }}
                onSelectLocation={({ address, coords }) => {
                  setValue('loadingLocation', address, { shouldValidate: true });
                  setRouteState((prev) => ({ ...prev, originCoords: coords }));
                }}
              />
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                <Box sx={{ flex: 1 }}>
                  <LocationAutocompleteField
                    label="Drop Point 1 (Primary Unloading) *"
                    placeholder="Search e.g. Das Fedder Solutions, Peenya..."
                    value={dropPoints[0]?.address || ''}
                    coords={dropPoints[0]?.coords || null}
                    error={Boolean(errors.unloadingLocation)}
                    helperText={errors.unloadingLocation?.message}
                    onChangeAddress={(addr) => handleDropAddressChange(0, addr)}
                    onSelectLocation={(loc) => handleDropSelect(0, loc)}
                  />
                </Box>
                <Tooltip title="Add Another Drop Point (+)">
                  <Button
                    variant="contained"
                    color="secondary"
                    size="small"
                    onClick={handleAddDropPoint}
                    startIcon={<AddCircleOutlineRoundedIcon />}
                    sx={{ minWidth: 112, height: 40, flexShrink: 0 }}
                  >
                    + Drop
                  </Button>
                </Tooltip>
              </Box>

              {dropPoints.length > 1 && (
                <Box
                  className="tv-3d-plate"
                  sx={{
                    gridColumn: { xs: '1 / -1' },
                    p: 1.8,
                    bgcolor: '#F8FBFF',
                    border: '1px solid #BFDBFE',
                  }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.2 }}>
                    <Typography variant="caption" fontWeight={800} color="secondary" sx={{ letterSpacing: '0.06em' }}>
                      ADDITIONAL DROP POINTS ({dropPoints.length} TOTAL STOPS)
                    </Typography>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<AddCircleOutlineRoundedIcon />}
                      onClick={handleAddDropPoint}
                    >
                      Add Drop Point
                    </Button>
                  </Box>
                  <Stack spacing={1.2}>
                    {dropPoints.slice(1).map((dp, offsetIdx) => {
                      const realIdx = offsetIdx + 1;
                      return (
                        <Box key={realIdx} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Chip
                            label={`D${realIdx + 1}`}
                            size="small"
                            color="primary"
                            sx={{ fontWeight: 800, minWidth: 38 }}
                          />
                          <Box sx={{ flex: 1 }}>
                            <LocationAutocompleteField
                              label={`Drop Point ${realIdx + 1} *`}
                              placeholder={`Search drop location ${realIdx + 1}...`}
                              value={dp.address}
                              coords={dp.coords}
                              onChangeAddress={(addr) => handleDropAddressChange(realIdx, addr)}
                              onSelectLocation={(loc) => handleDropSelect(realIdx, loc)}
                            />
                          </Box>
                          <Tooltip title={`Remove Drop Point ${realIdx + 1}`}>
                            <IconButton
                              color="error"
                              size="small"
                              onClick={() => handleRemoveDropPoint(realIdx)}
                            >
                              <RemoveCircleOutlineRoundedIcon />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      );
                    })}
                  </Stack>
                </Box>
              )}
              <TextField
                label="Goods Description *"
                size="small"
                placeholder="e.g. Industrial Steel Coils"
                {...register('goodsDescription')}
                error={Boolean(errors.goodsDescription)}
                helperText={errors.goodsDescription?.message}
              />
              <TextField label="PO / Reference Number" size="small" {...register('referenceNumber')} />
              <TextField
                label="Loading Date"
                type="date"
                size="small"
                InputLabelProps={{ shrink: true }}
                {...register('loadingDate')}
              />
              <TextField
                label="Expected Delivery Date"
                type="date"
                size="small"
                InputLabelProps={{ shrink: true }}
                {...register('expectedDeliveryDate')}
              />
              <TextField
                label="Est. Distance (km - informational)"
                type="number"
                size="small"
                InputLabelProps={{ shrink: true }}
                {...register('estimatedDistanceKm')}
              />
              <TextField
                label="Est. Travel Time (informational)"
                size="small"
                placeholder="e.g. 4 hrs 30 mins"
                InputLabelProps={{ shrink: true }}
                {...register('estimatedDurationText')}
              />
            </Box>

            <RouteMapPreview
              dropPoints={dropPoints}
              routeInfo={{
                ...routeState,
                originAddress: watch('loadingLocation'),
                destinationAddress: dropPoints[dropPoints.length - 1]?.address || watch('unloadingLocation'),
              }}
            />

            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" fontWeight={700} color="primary" sx={{ mb: 1 }}>
              Manual Negotiated Fare (Never auto-calculated from distance)
            </Typography>
            {fareLockedForNonAdmin && (
              <Alert severity="warning" sx={{ mb: 1.5 }}>
                This trip&apos;s fare is already <strong>Approved</strong>. Only an Admin can revise an approved
                fare with an audit record.
              </Alert>
            )}
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(4, 1fr)' }, gap: 2, mb: 2 }}>
              <TextField
                label="Negotiated Fare (₹) *"
                type="number"
                size="small"
                disabled={fareLockedForNonAdmin}
                {...register('negotiatedFare')}
                error={Boolean(errors.negotiatedFare)}
                helperText={errors.negotiatedFare?.message}
              />
              <TextField
                label="Additional Charges (₹)"
                type="number"
                size="small"
                disabled={fareLockedForNonAdmin}
                {...register('additionalCharges')}
                error={Boolean(errors.additionalCharges)}
                helperText={errors.additionalCharges?.message}
              />
              <TextField
                label="Deductions (₹)"
                type="number"
                size="small"
                disabled={fareLockedForNonAdmin}
                {...register('deductions')}
                error={Boolean(errors.deductions)}
                helperText={errors.deductions?.message}
              />
              <Card variant="outlined" sx={{ px: 1.5, py: 0.8, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  FINAL FARE PREVIEW
                </Typography>
                <Typography variant="subtitle1" fontWeight={800} className="tv-mono" color="primary">
                  {formatINR(previewFinalFare)}
                </Typography>
              </Card>
            </Box>

            {editingTrip?.fareApproval?.status === 'Approved' && isAdmin && (
              <TextField
                label="Fare Revision Audit Remarks (required if changing approved fare)"
                fullWidth
                size="small"
                sx={{ mb: 2 }}
                {...register('fareChangeRemarks')}
              />
            )}

            <TextField label="Trip Remarks" fullWidth size="small" {...register('remarks')} />
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : editingTrip ? 'Update Trip' : 'Create Trip'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Trip Detail, Approval, Status Timeline, Upload & Print Dialog */}
      <TripDetailDialog
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        detailData={detailData}
        loading={detailLoading}
        onRefresh={async (id) => {
          await fetchTripDetail(id);
          await loadTrips();
        }}
      />

      <TripInvoiceDialog
        open={invoiceOpen}
        onClose={() => setInvoiceOpen(false)}
        tripId={invoiceTripId}
      />
    </Box>
  );
};
