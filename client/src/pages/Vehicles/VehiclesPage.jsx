import { useCallback, useEffect, useState } from 'react';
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
  IconButton,
  InputAdornment,
  MenuItem,
  Pagination,
  Skeleton,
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
import AddCircleOutlineRoundedIcon from '@mui/icons-material/AddCircleOutlineRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import dayjs from 'dayjs';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { extractErrorMessage, transportPersonApi, vehicleApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateIST, formatINR, getStatusChipColor } from '../../utils/formatters';
import { DemoBadge, EmptyState, ErrorBanner, TableSkeleton } from '../../components/common/StateFeedback';

const vehicleFormSchema = z.object({
  transportPerson: z.string().trim().min(1, 'Select a Transport Person'),
  vehicleNumber: z
    .string()
    .trim()
    .toUpperCase()
    .min(5, 'Registration number is required')
    .max(20),
  vehicleType: z.string().trim().min(2, 'Vehicle type is required').max(80),
  vehicleCapacity: z.coerce
    .number({ invalid_type_error: 'Enter valid numeric capacity' })
    .positive('Capacity must be > 0'),
  capacityUnit: z.enum(['MT', 'Ton', 'KG', 'KL', 'CFT']).default('MT'),
  makeModel: z.string().trim().max(100).optional().default(''),
  registrationDate: z.string().optional().default(''),
  insuranceExpiry: z.string().optional().default(''),
  fitnessExpiry: z.string().optional().default(''),
  permitExpiry: z.string().optional().default(''),
  pucExpiry: z.string().optional().default(''),
  remarks: z.string().trim().max(500).optional().default(''),
  status: z.enum(['Active', 'Inactive', 'Maintenance']).default('Active'),
});

const emptyDefaults = {
  transportPerson: '',
  vehicleNumber: '',
  vehicleType: '',
  vehicleCapacity: '',
  capacityUnit: 'MT',
  makeModel: '',
  registrationDate: '',
  insuranceExpiry: '',
  fitnessExpiry: '',
  permitExpiry: '',
  pucExpiry: '',
  remarks: '',
  status: 'Active',
};

const toDateInput = (val) => (val ? dayjs(val).format('YYYY-MM-DD') : '');

export const VehiclesPage = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const canEdit = hasRole('Admin', 'Operations');

  const [vehicles, setVehicles] = useState([]);
  const [persons, setPersons] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1, summaryAlerts: null });
  const [search, setSearch] = useState('');
  const [personFilter, setPersonFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [expiryFilter, setExpiryFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(vehicleFormSchema),
    defaultValues: emptyDefaults,
  });

  useEffect(() => {
    transportPersonApi
      .list({ all: 'true' })
      .then((res) => setPersons(res.data || []))
      .catch(() => {});
  }, []);

  const loadVehicles = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await vehicleApi.list({
        search,
        transportPerson: personFilter,
        status: statusFilter,
        expiryFilter,
        page,
        limit: 10,
      });
      setVehicles(res.data || []);
      setMeta(res.meta || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load vehicles'));
    } finally {
      setLoading(false);
    }
  }, [search, personFilter, statusFilter, expiryFilter, page]);

  useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  const openCreateModal = () => {
    setEditingVehicle(null);
    reset(emptyDefaults);
    setFormOpen(true);
  };

  const openEditModal = (v) => {
    setEditingVehicle(v);
    reset({
      transportPerson: v.transportPerson?._id || v.transportPerson || '',
      vehicleNumber: v.vehicleNumber || '',
      vehicleType: v.vehicleType || '',
      vehicleCapacity: v.vehicleCapacity || '',
      capacityUnit: v.capacityUnit || 'MT',
      makeModel: v.makeModel || '',
      registrationDate: toDateInput(v.registrationDate),
      insuranceExpiry: toDateInput(v.insuranceExpiry),
      fitnessExpiry: toDateInput(v.fitnessExpiry),
      permitExpiry: toDateInput(v.permitExpiry),
      pucExpiry: toDateInput(v.pucExpiry),
      remarks: v.remarks || '',
      status: v.status || 'Active',
    });
    setFormOpen(true);
  };

  const onSubmit = async (values) => {
    try {
      if (editingVehicle) {
        const res = await vehicleApi.update(editingVehicle._id, values);
        showToast(res.message, 'success');
      } else {
        const res = await vehicleApi.create(values);
        showToast(res.message, 'success');
      }
      setFormOpen(false);
      await loadVehicles();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to save vehicle'), 'error');
    }
  };

  const openDetails = async (v) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    try {
      const res = await vehicleApi.getById(v._id);
      setDetailData(res.data);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load vehicle history'), 'error');
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const alertSummary = meta.summaryAlerts;

  return (
    <Box>
      <div className="tv-page-header">
        <Box>
          <Typography variant="h5" fontWeight={800}>
            Vehicle Master
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage fleet units linked to Transport Persons and track Insurance, Fitness, Permit & PUC expiry
          </Typography>
        </Box>
        {canEdit && (
          <Button variant="contained" startIcon={<AddCircleOutlineRoundedIcon />} onClick={openCreateModal}>
            Add Vehicle
          </Button>
        )}
      </div>

      {alertSummary && (alertSummary.expiredCount > 0 || alertSummary.expiringSoonCount > 0) && (
        <Alert
          severity={alertSummary.expiredCount > 0 ? 'error' : 'warning'}
          icon={<WarningAmberRoundedIcon />}
          sx={{ mb: 2.5, borderRadius: 2.5 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                setPage(1);
                setExpiryFilter(expiryFilter === 'alerts' ? 'all' : 'alerts');
              }}
            >
              {expiryFilter === 'alerts' ? 'Show All Vehicles' : 'Filter Alert Vehicles'}
            </Button>
          }
        >
          <strong>Compliance Expiry Alerts ({alertSummary.alertWindowDays}-day window):</strong>{' '}
          {alertSummary.expiredCount} vehicle(s) with expired documents and{' '}
          {alertSummary.expiringSoonCount} vehicle(s) expiring soon.
        </Alert>
      )}

      {error && <ErrorBanner message={error} onRetry={loadVehicles} />}

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ mb: 2.5 }}>
            <TextField
              size="small"
              placeholder="Search registration no, vehicle ID, type, make..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              sx={{ flex: 1 }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRoundedIcon fontSize="small" />
                  </InputAdornment>
                ),
              }}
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
              sx={{ minWidth: 200 }}
            >
              <MenuItem value="">All Transport Persons</MenuItem>
              {persons.map((p) => (
                <MenuItem key={p._id} value={p._id}>
                  {p.personId} — {p.personName}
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
              sx={{ minWidth: 140 }}
            >
              <MenuItem value="">All Status</MenuItem>
              <MenuItem value="Active">Active</MenuItem>
              <MenuItem value="Maintenance">Maintenance</MenuItem>
              <MenuItem value="Inactive">Inactive</MenuItem>
            </TextField>
            <TextField
              select
              size="small"
              label="Doc Expiry"
              value={expiryFilter}
              onChange={(e) => {
                setPage(1);
                setExpiryFilter(e.target.value);
              }}
              sx={{ minWidth: 155 }}
            >
              <MenuItem value="all">All Vehicles</MenuItem>
              <MenuItem value="alerts">Any Expiry Alert</MenuItem>
              <MenuItem value="expired">Expired Only</MenuItem>
              <MenuItem value="expiring_soon">Expiring Soon</MenuItem>
            </TextField>
          </Stack>

          {loading ? (
            <TableSkeleton rows={6} columns={7} />
          ) : vehicles.length === 0 ? (
            <EmptyState title="No vehicles found" subtitle="Register a vehicle or adjust your filters." />
          ) : (
            <>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Vehicle ID</TableCell>
                      <TableCell>Reg. Number</TableCell>
                      <TableCell>Transport Person</TableCell>
                      <TableCell>Type & Capacity</TableCell>
                      <TableCell>Document Compliance</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {vehicles.map((v) => (
                      <TableRow key={v._id} hover>
                        <TableCell sx={{ fontWeight: 700 }}>
                          {v.vehicleId}
                          {v.isDemo && <DemoBadge />}
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={700}>
                            {v.vehicleNumber}
                          </Typography>
                          {v.makeModel && (
                            <Typography variant="caption" color="text.secondary">
                              {v.makeModel}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>
                            {v.transportPerson?.personName || '—'}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {v.transportPerson?.personId}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          {v.vehicleType}
                          <Typography variant="caption" display="block" color="text.secondary">
                            {v.vehicleCapacity} {v.capacityUnit}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          {v.expiryAlerts?.expired?.length > 0 ? (
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                              {v.expiryAlerts.expired.map((ex) => (
                                <Chip
                                  key={ex.field}
                                  label={`${ex.document} Expired (${ex.daysOverdue}d)`}
                                  size="small"
                                  color="error"
                                />
                              ))}
                            </Stack>
                          ) : v.expiryAlerts?.expiringSoon?.length > 0 ? (
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                              {v.expiryAlerts.expiringSoon.map((ex) => (
                                <Chip
                                  key={ex.field}
                                  label={`${ex.document} in ${ex.daysLeft}d`}
                                  size="small"
                                  color="warning"
                                />
                              ))}
                            </Stack>
                          ) : (
                            <Chip label="Compliant" size="small" color="success" variant="outlined" />
                          )}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={v.status}
                            size="small"
                            color={
                              v.status === 'Active'
                                ? 'success'
                                : v.status === 'Maintenance'
                                  ? 'warning'
                                  : 'error'
                            }
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Tooltip title="View Specs & Trip History">
                            <IconButton size="small" color="primary" onClick={() => openDetails(v)}>
                              <VisibilityRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {canEdit && (
                            <Tooltip title="Edit Vehicle">
                              <IconButton size="small" onClick={() => openEditModal(v)}>
                                <EditRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>

              {meta.totalPages > 1 && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
                  <Typography variant="caption" color="text.secondary">
                    Showing {vehicles.length} of {meta.total} vehicles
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

      {/* Add / Edit Vehicle Modal */}
      <Dialog open={formOpen} onClose={() => setFormOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle fontWeight={700}>
          {editingVehicle ? `Edit Vehicle (${editingVehicle.vehicleId})` : 'Add New Vehicle'}
        </DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <DialogContent dividers>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mb: 2 }}>
              <TextField
                select
                label="Transport Person *"
                size="small"
                value={watch('transportPerson')}
                {...register('transportPerson')}
                error={Boolean(errors.transportPerson)}
                helperText={errors.transportPerson?.message}
              >
                <MenuItem value="">Select Owner / Partner</MenuItem>
                {persons.map((p) => (
                  <MenuItem key={p._id} value={p._id}>
                    {p.personId} — {p.personName} {p.status !== 'Active' ? `(${p.status})` : ''}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                label="Vehicle Registration Number *"
                size="small"
                placeholder="MH-46-BK-4821"
                {...register('vehicleNumber')}
                error={Boolean(errors.vehicleNumber)}
                helperText={errors.vehicleNumber?.message}
              />

              <TextField
                label="Vehicle Type *"
                size="small"
                placeholder="e.g. 32 Ft MXL Container"
                {...register('vehicleType')}
                error={Boolean(errors.vehicleType)}
                helperText={errors.vehicleType?.message}
              />

              <Box sx={{ display: 'flex', gap: 1 }}>
                <TextField
                  label="Capacity *"
                  type="number"
                  size="small"
                  sx={{ flex: 1 }}
                  {...register('vehicleCapacity')}
                  error={Boolean(errors.vehicleCapacity)}
                  helperText={errors.vehicleCapacity?.message}
                />
                <TextField
                  select
                  label="Unit"
                  size="small"
                  sx={{ width: 100 }}
                  value={watch('capacityUnit')}
                  {...register('capacityUnit')}
                >
                  <MenuItem value="MT">MT</MenuItem>
                  <MenuItem value="Ton">Ton</MenuItem>
                  <MenuItem value="KG">KG</MenuItem>
                  <MenuItem value="KL">KL</MenuItem>
                  <MenuItem value="CFT">CFT</MenuItem>
                </TextField>
              </Box>

              <TextField label="Make / Model" size="small" placeholder="Tata Prima 4028.S" {...register('makeModel')} />
              <TextField select label="Status" size="small" value={watch('status')} {...register('status')}>
                <MenuItem value="Active">Active</MenuItem>
                <MenuItem value="Maintenance">Maintenance</MenuItem>
                <MenuItem value="Inactive">Inactive</MenuItem>
              </TextField>

              <TextField
                label="Registration Date"
                type="date"
                size="small"
                InputLabelProps={{ shrink: true }}
                {...register('registrationDate')}
              />
              <TextField
                label="Insurance Expiry"
                type="date"
                size="small"
                InputLabelProps={{ shrink: true }}
                {...register('insuranceExpiry')}
              />
              <TextField
                label="Fitness Certificate Expiry"
                type="date"
                size="small"
                InputLabelProps={{ shrink: true }}
                {...register('fitnessExpiry')}
              />
              <TextField
                label="Permit Expiry"
                type="date"
                size="small"
                InputLabelProps={{ shrink: true }}
                {...register('permitExpiry')}
              />
              <TextField
                label="PUC Expiry"
                type="date"
                size="small"
                InputLabelProps={{ shrink: true }}
                {...register('pucExpiry')}
              />
              <TextField label="Remarks" size="small" {...register('remarks')} />
            </Box>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : editingVehicle ? 'Update Vehicle' : 'Add Vehicle'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Vehicle Detail & Trip History Modal */}
      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle fontWeight={800}>
          {detailData?.vehicle
            ? `${detailData.vehicle.vehicleNumber} (${detailData.vehicle.vehicleId})`
            : 'Vehicle Details'}
        </DialogTitle>
        <DialogContent dividers>
          {detailLoading ? (
            <Skeleton variant="rounded" height={240} />
          ) : detailData ? (
            <Stack spacing={2.5}>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                      Vehicle Specifications
                    </Typography>
                    <Typography variant="body2">
                      Owner: {detailData.vehicle.transportPerson?.personName} (
                      {detailData.vehicle.transportPerson?.personId})
                    </Typography>
                    <Typography variant="body2">Type: {detailData.vehicle.vehicleType}</Typography>
                    <Typography variant="body2">
                      Capacity: {detailData.vehicle.vehicleCapacity} {detailData.vehicle.capacityUnit}
                    </Typography>
                    <Typography variant="body2">
                      Make/Model: {detailData.vehicle.makeModel || '—'}
                    </Typography>
                    <Typography variant="body2">
                      Registered: {formatDateIST(detailData.vehicle.registrationDate)}
                    </Typography>
                  </CardContent>
                </Card>

                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                      Compliance Expiry Dates
                    </Typography>
                    <Typography variant="body2">
                      Insurance: {formatDateIST(detailData.vehicle.insuranceExpiry)}
                    </Typography>
                    <Typography variant="body2">
                      Fitness: {formatDateIST(detailData.vehicle.fitnessExpiry)}
                    </Typography>
                    <Typography variant="body2">
                      Permit: {formatDateIST(detailData.vehicle.permitExpiry)}
                    </Typography>
                    <Typography variant="body2">
                      PUC: {formatDateIST(detailData.vehicle.pucExpiry)}
                    </Typography>
                  </CardContent>
                </Card>
              </Box>

              <Box>
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                  Vehicle Trip History ({detailData.trips.length})
                </Typography>
                {detailData.trips.length === 0 ? (
                  <EmptyState title="No trips recorded for this vehicle yet" />
                ) : (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Trip ID</TableCell>
                          <TableCell>Date</TableCell>
                          <TableCell>Route</TableCell>
                          <TableCell align="right">Approved Fare</TableCell>
                          <TableCell>Status</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {detailData.trips.map((t) => (
                          <TableRow key={t._id}>
                            <TableCell sx={{ fontWeight: 700 }}>{t.tripId}</TableCell>
                            <TableCell>{formatDateIST(t.tripDate)}</TableCell>
                            <TableCell>
                              {t.loadingLocation} → {t.unloadingLocation}
                            </TableCell>
                            <TableCell align="right" className="tv-mono">
                              {formatINR(t.finalApprovedFare)}
                            </TableCell>
                            <TableCell>
                              <Chip label={t.status} size="small" color={getStatusChipColor(t.status)} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </Box>
            </Stack>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
