import { useCallback, useEffect, useState } from 'react';
import {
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
  Skeleton,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import PersonAddAlt1RoundedIcon from '@mui/icons-material/PersonAddAlt1Rounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { extractErrorMessage, transportPersonApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateIST, formatINR, getStatusChipColor } from '../../utils/formatters';
import { DemoBadge, EmptyState, ErrorBanner, TableSkeleton } from '../../components/common/StateFeedback';

const personFormSchema = z.object({
  personName: z.string().trim().min(2, 'Person name is required').max(120),
  companyName: z.string().trim().max(150).optional().default(''),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter valid 10-digit Indian mobile'),
  alternateMobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter valid 10-digit Indian mobile')
    .optional()
    .or(z.literal('')),
  address: z.string().trim().max(300).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  state: z.string().trim().max(80).optional().default(''),
  pinCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'PIN must be 6 digits')
    .optional()
    .or(z.literal('')),
  panNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Invalid PAN (e.g. ABCDE1234F)')
    .optional()
    .or(z.literal('')),
  gstNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Invalid 15-char GSTIN')
    .optional()
    .or(z.literal('')),
  bankName: z.string().trim().max(120).optional().default(''),
  accountHolderName: z.string().trim().max(120).optional().default(''),
  accountNumber: z.string().trim().max(30).optional().default(''),
  ifscCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Invalid IFSC (e.g. HDFC0001234)')
    .optional()
    .or(z.literal('')),
  upiId: z.string().trim().max(100).optional().default(''),
  remarks: z.string().trim().max(500).optional().default(''),
  status: z.enum(['Active', 'Inactive']).default('Active'),
});

const emptyDefaults = {
  personName: '',
  companyName: '',
  mobile: '',
  alternateMobile: '',
  address: '',
  city: '',
  state: '',
  pinCode: '',
  panNumber: '',
  gstNumber: '',
  bankName: '',
  accountHolderName: '',
  accountNumber: '',
  ifscCode: '',
  upiId: '',
  remarks: '',
  status: 'Active',
};

export const TransportPersonsPage = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const canEdit = hasRole('Admin', 'Operations');

  const [persons, setPersons] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState(null);

  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [profileTab, setProfileTab] = useState(0);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(personFormSchema),
    defaultValues: emptyDefaults,
  });

  const loadPersons = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await transportPersonApi.list({
        search,
        status: statusFilter,
        city: cityFilter,
        page,
        limit: 10,
      });
      setPersons(res.data || []);
      setMeta(res.meta || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load transport persons'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, cityFilter, page]);

  useEffect(() => {
    loadPersons();
  }, [loadPersons]);

  const openCreateModal = () => {
    setEditingPerson(null);
    reset(emptyDefaults);
    setFormOpen(true);
  };

  const openEditModal = (p) => {
    setEditingPerson(p);
    reset({
      personName: p.personName || '',
      companyName: p.companyName || '',
      mobile: p.mobile || '',
      alternateMobile: p.alternateMobile || '',
      address: p.address || '',
      city: p.city || '',
      state: p.state || '',
      pinCode: p.pinCode || '',
      panNumber: p.panNumber || '',
      gstNumber: p.gstNumber || '',
      bankName: p.bankDetails?.bankName || '',
      accountHolderName: p.bankDetails?.accountHolderName || '',
      accountNumber: p.bankDetails?.accountNumber || '',
      ifscCode: p.bankDetails?.ifscCode || '',
      upiId: p.bankDetails?.upiId || '',
      remarks: p.remarks || '',
      status: p.status || 'Active',
    });
    setFormOpen(true);
  };

  const onSubmit = async (values) => {
    const payload = {
      personName: values.personName,
      companyName: values.companyName,
      mobile: values.mobile,
      alternateMobile: values.alternateMobile,
      address: values.address,
      city: values.city,
      state: values.state,
      pinCode: values.pinCode,
      panNumber: values.panNumber,
      gstNumber: values.gstNumber,
      bankDetails: {
        bankName: values.bankName,
        accountHolderName: values.accountHolderName,
        accountNumber: values.accountNumber,
        ifscCode: values.ifscCode,
        upiId: values.upiId,
      },
      remarks: values.remarks,
      status: values.status,
    };

    try {
      if (editingPerson) {
        const res = await transportPersonApi.update(editingPerson._id, payload);
        showToast(res.message || 'Transport Person updated', 'success');
      } else {
        const res = await transportPersonApi.create(payload);
        showToast(res.message || 'Transport Person created', 'success');
      }
      setFormOpen(false);
      await loadPersons();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to save transport person'), 'error');
    }
  };

  const handleToggleStatus = async (p) => {
    const nextStatus = p.status === 'Active' ? 'Inactive' : 'Active';
    try {
      const res = await transportPersonApi.toggleStatus(p._id, nextStatus);
      showToast(res.message, 'success');
      await loadPersons();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to update status'), 'error');
    }
  };

  const openProfile = async (p) => {
    setProfileOpen(true);
    setProfileTab(0);
    setProfileLoading(true);
    setProfileData(null);
    try {
      const res = await transportPersonApi.getById(p._id);
      setProfileData(res.data);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load profile'), 'error');
      setProfileOpen(false);
    } finally {
      setProfileLoading(false);
    }
  };

  return (
    <Box>
      <div className="tv-page-header">
        <Box>
          <Typography variant="h5" fontWeight={800}>
            Transport Persons Master
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage vehicle owners, fleet partners, bank/UPI details, and partner-wise balances
          </Typography>
        </Box>
        {canEdit && (
          <Button variant="contained" startIcon={<PersonAddAlt1RoundedIcon />} onClick={openCreateModal}>
            Add Transport Person
          </Button>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadPersons} />}

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2.5 }}>
            <TextField
              size="small"
              placeholder="Search ID, name, company, mobile, city..."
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
              size="small"
              label="Filter City"
              value={cityFilter}
              onChange={(e) => {
                setPage(1);
                setCityFilter(e.target.value);
              }}
              sx={{ width: { xs: '100%', sm: 160 } }}
            />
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
              <MenuItem value="Inactive">Inactive</MenuItem>
            </TextField>
          </Stack>

          {loading ? (
            <TableSkeleton rows={6} columns={8} />
          ) : persons.length === 0 ? (
            <EmptyState title="No transport persons found" subtitle="Add a transport person or adjust filters." />
          ) : (
            <>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Person ID</TableCell>
                      <TableCell>Name & Company</TableCell>
                      <TableCell>Mobile</TableCell>
                      <TableCell>City / State</TableCell>
                      <TableCell align="center">Vehicles</TableCell>
                      <TableCell align="center">Trips</TableCell>
                      <TableCell align="right">Trip Outstanding</TableCell>
                      <TableCell align="right">Unallocated Adv.</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {persons.map((p) => (
                      <TableRow key={p._id} hover>
                        <TableCell sx={{ fontWeight: 700 }}>
                          {p.personId}
                          {p.isDemo && <DemoBadge />}
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>
                            {p.personName}
                          </Typography>
                          {p.companyName && (
                            <Typography variant="caption" color="text.secondary">
                              {p.companyName}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell className="tv-mono">{p.mobile}</TableCell>
                        <TableCell>
                          {p.city || '—'}
                          {p.state ? `, ${p.state}` : ''}
                        </TableCell>
                        <TableCell align="center">
                          <Chip label={p.stats?.vehicleCount ?? 0} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell align="center">{p.stats?.tripCount ?? 0}</TableCell>
                        <TableCell
                          align="right"
                          className="tv-mono"
                          sx={{
                            fontWeight: 700,
                            color: (p.stats?.outstandingBalance || 0) > 0 ? 'warning.main' : 'text.secondary',
                          }}
                        >
                          {formatINR(p.stats?.outstandingBalance || 0)}
                        </TableCell>
                        <TableCell align="right" className="tv-mono" sx={{ fontWeight: 600 }}>
                          {formatINR(p.stats?.unallocatedAdvances || 0)}
                        </TableCell>
                        <TableCell>
                          {canEdit ? (
                            <Stack direction="row" spacing={0.5} alignItems="center">
                              <Switch
                                size="small"
                                color="success"
                                checked={p.status === 'Active'}
                                onChange={() => handleToggleStatus(p)}
                              />
                              <Chip
                                label={p.status}
                                size="small"
                                color={getStatusChipColor(p.status)}
                                variant="outlined"
                              />
                            </Stack>
                          ) : (
                            <Chip label={p.status} size="small" color={getStatusChipColor(p.status)} />
                          )}
                        </TableCell>
                        <TableCell align="right">
                          <Tooltip title="View Profile & Ledger">
                            <IconButton size="small" color="primary" onClick={() => openProfile(p)}>
                              <VisibilityRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {canEdit && (
                            <Tooltip title="Edit Person">
                              <IconButton size="small" onClick={() => openEditModal(p)}>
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
                    Showing {persons.length} of {meta.total} transport persons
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

      {/* Add / Edit Transport Person Modal */}
      <Dialog open={formOpen} onClose={() => setFormOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle fontWeight={700}>
          {editingPerson
            ? `Edit Transport Person (${editingPerson.personId})`
            : 'Register New Transport Person'}
        </DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <DialogContent dividers>
            <Typography variant="subtitle2" fontWeight={700} color="primary" sx={{ mb: 1.5 }}>
              Identity & Contact Details
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mb: 2.5 }}>
              <TextField
                label="Person Name *"
                size="small"
                {...register('personName')}
                error={Boolean(errors.personName)}
                helperText={errors.personName?.message}
              />
              <TextField
                label="Company / Firm Name"
                size="small"
                {...register('companyName')}
                error={Boolean(errors.companyName)}
                helperText={errors.companyName?.message}
              />
              <TextField
                label="Mobile Number (10 digits) *"
                size="small"
                placeholder="98XXXXXXXX"
                {...register('mobile')}
                error={Boolean(errors.mobile)}
                helperText={errors.mobile?.message}
              />
              <TextField
                label="Alternate Mobile Number"
                size="small"
                placeholder="Optional"
                {...register('alternateMobile')}
                error={Boolean(errors.alternateMobile)}
                helperText={errors.alternateMobile?.message}
              />
            </Box>

            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" fontWeight={700} color="primary" sx={{ mb: 1.5 }}>
              Address & Tax Registration
            </Typography>
            <TextField
              label="Street Address"
              size="small"
              fullWidth
              sx={{ mb: 2 }}
              {...register('address')}
              error={Boolean(errors.address)}
              helperText={errors.address?.message}
            />
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' }, gap: 2, mb: 2 }}>
              <TextField label="City" size="small" {...register('city')} />
              <TextField label="State" size="small" {...register('state')} />
              <TextField
                label="PIN Code"
                size="small"
                {...register('pinCode')}
                error={Boolean(errors.pinCode)}
                helperText={errors.pinCode?.message}
              />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' }, gap: 2, mb: 2.5 }}>
              <TextField
                label="PAN Number"
                size="small"
                placeholder="ABCDE1234F"
                {...register('panNumber')}
                error={Boolean(errors.panNumber)}
                helperText={errors.panNumber?.message}
              />
              <TextField
                label="GSTIN"
                size="small"
                placeholder="27ABCDE1234F1Z5"
                {...register('gstNumber')}
                error={Boolean(errors.gstNumber)}
                helperText={errors.gstNumber?.message}
              />
              <TextField select label="Status" size="small" value={watch('status')} {...register('status')}>
                <MenuItem value="Active">Active</MenuItem>
                <MenuItem value="Inactive">Inactive</MenuItem>
              </TextField>
            </Box>

            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" fontWeight={700} color="primary" sx={{ mb: 1.5 }}>
              Bank & UPI Settlement Details (Optional)
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mb: 2 }}>
              <TextField label="Bank Name" size="small" {...register('bankName')} />
              <TextField label="Account Holder Name" size="small" {...register('accountHolderName')} />
              <TextField label="Account Number" size="small" {...register('accountNumber')} />
              <TextField
                label="IFSC Code"
                size="small"
                placeholder="HDFC0001234"
                {...register('ifscCode')}
                error={Boolean(errors.ifscCode)}
                helperText={errors.ifscCode?.message}
              />
              <TextField label="UPI ID" size="small" placeholder="name@okbank" {...register('upiId')} />
              <TextField label="Remarks" size="small" {...register('remarks')} />
            </Box>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : editingPerson ? 'Save Changes' : 'Create Transport Person'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Transport Person Profile, History & Ledger Modal */}
      <Dialog open={profileOpen} onClose={() => setProfileOpen(false)} maxWidth="lg" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            <Typography variant="h6" fontWeight={800}>
              {profileData?.person
                ? `${profileData.person.personId} — ${profileData.person.personName}`
                : 'Transport Person Profile'}
            </Typography>
            {profileData?.person?.companyName && (
              <Typography variant="caption" color="text.secondary">
                {profileData.person.companyName} • {profileData.person.mobile}
              </Typography>
            )}
          </Box>
          {profileData?.person && (
            <Chip
              label={profileData.person.status}
              color={getStatusChipColor(profileData.person.status)}
              size="small"
            />
          )}
        </DialogTitle>
        <DialogContent dividers>
          {profileLoading ? (
            <Stack spacing={2}>
              <Skeleton variant="rounded" height={80} />
              <Skeleton variant="rounded" height={240} />
            </Stack>
          ) : profileData ? (
            <Box>
              {/* Financial Summary Cards */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' },
                  gap: 1.5,
                  mb: 2.5,
                }}
              >
                <Card variant="outlined">
                  <CardContent sx={{ p: 1.8 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>
                      TOTAL AGREED FARE
                    </Typography>
                    <Typography variant="h6" fontWeight={800} className="tv-mono">
                      {formatINR(profileData.financialSummary.totalAgreedFare)}
                    </Typography>
                  </CardContent>
                </Card>
                <Card variant="outlined">
                  <CardContent sx={{ p: 1.8 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>
                      ALLOCATED ADVANCES + PAID
                    </Typography>
                    <Typography variant="h6" fontWeight={800} className="tv-mono" color="success.main">
                      {formatINR(
                        profileData.financialSummary.totalAllocatedAdvances +
                          profileData.financialSummary.totalFinalPayments
                      )}
                    </Typography>
                  </CardContent>
                </Card>
                <Card variant="outlined">
                  <CardContent sx={{ p: 1.8 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>
                      TRIP OUTSTANDING
                    </Typography>
                    <Typography variant="h6" fontWeight={800} className="tv-mono" color="warning.main">
                      {formatINR(profileData.financialSummary.totalTripOutstanding)}
                    </Typography>
                  </CardContent>
                </Card>
                <Card variant="outlined">
                  <CardContent sx={{ p: 1.8 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>
                      UNALLOCATED GENERAL ADV.
                    </Typography>
                    <Typography variant="h6" fontWeight={800} className="tv-mono" color="info.main">
                      {formatINR(profileData.financialSummary.unallocatedGeneralBalance)}
                    </Typography>
                  </CardContent>
                </Card>
              </Box>

              <Tabs value={profileTab} onChange={(_, v) => setProfileTab(v)} sx={{ mb: 2 }}>
                <Tab label="Overview & Bank" />
                <Tab label={`Vehicles (${profileData.vehicles.length})`} />
                <Tab label={`Trips (${profileData.trips.length})`} />
                <Tab label={`Advances & Payments (${profileData.advances.length + profileData.payments.length})`} />
                <Tab label={`Person Ledger (${profileData.ledgerPreview.length})`} />
              </Tabs>

              {profileTab === 0 && (
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                        Contact & Address
                      </Typography>
                      <Typography variant="body2">Mobile: {profileData.person.mobile}</Typography>
                      <Typography variant="body2">
                        Alternate: {profileData.person.alternateMobile || '—'}
                      </Typography>
                      <Typography variant="body2">
                        Address: {profileData.person.address || '—'}
                      </Typography>
                      <Typography variant="body2">
                        City/State: {profileData.person.city || '—'}, {profileData.person.state || '—'}{' '}
                        {profileData.person.pinCode || ''}
                      </Typography>
                      <Typography variant="body2">PAN: {profileData.person.panNumber || '—'}</Typography>
                      <Typography variant="body2">GSTIN: {profileData.person.gstNumber || '—'}</Typography>
                    </CardContent>
                  </Card>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                        Bank & UPI Details
                      </Typography>
                      <Typography variant="body2">
                        Bank: {profileData.person.bankDetails?.bankName || '—'}
                      </Typography>
                      <Typography variant="body2">
                        Holder: {profileData.person.bankDetails?.accountHolderName || '—'}
                      </Typography>
                      <Typography variant="body2">
                        Account No: {profileData.person.bankDetails?.accountNumber || '—'}
                      </Typography>
                      <Typography variant="body2">
                        IFSC: {profileData.person.bankDetails?.ifscCode || '—'}
                      </Typography>
                      <Typography variant="body2">
                        UPI ID: {profileData.person.bankDetails?.upiId || '—'}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 1 }} color="text.secondary">
                        Remarks: {profileData.person.remarks || '—'}
                      </Typography>
                    </CardContent>
                  </Card>
                </Box>
              )}

              {profileTab === 1 && (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Vehicle ID</TableCell>
                        <TableCell>Reg. Number</TableCell>
                        <TableCell>Type & Capacity</TableCell>
                        <TableCell>Make / Model</TableCell>
                        <TableCell>Insurance Expiry</TableCell>
                        <TableCell>Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {profileData.vehicles.map((v) => (
                        <TableRow key={v._id}>
                          <TableCell sx={{ fontWeight: 700 }}>{v.vehicleId}</TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>{v.vehicleNumber}</TableCell>
                          <TableCell>
                            {v.vehicleType} ({v.vehicleCapacity} {v.capacityUnit})
                          </TableCell>
                          <TableCell>{v.makeModel || '—'}</TableCell>
                          <TableCell>{formatDateIST(v.insuranceExpiry)}</TableCell>
                          <TableCell>
                            <Chip label={v.status} size="small" color={getStatusChipColor(v.status)} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              {profileTab === 2 && (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Trip ID</TableCell>
                        <TableCell>Date</TableCell>
                        <TableCell>Vehicle</TableCell>
                        <TableCell>Route</TableCell>
                        <TableCell align="right">Approved Fare</TableCell>
                        <TableCell align="right">Outstanding</TableCell>
                        <TableCell>Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {profileData.trips.map((t) => (
                        <TableRow key={t._id}>
                          <TableCell sx={{ fontWeight: 700 }}>{t.tripId}</TableCell>
                          <TableCell>{formatDateIST(t.tripDate)}</TableCell>
                          <TableCell>{t.vehicle?.vehicleNumber || '—'}</TableCell>
                          <TableCell>
                            {t.loadingLocation} → {t.unloadingLocation}
                          </TableCell>
                          <TableCell align="right" className="tv-mono">
                            {formatINR(t.finalApprovedFare)}
                          </TableCell>
                          <TableCell align="right" className="tv-mono" sx={{ fontWeight: 700 }}>
                            {formatINR(t.outstanding)}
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

              {profileTab === 3 && (
                <Stack spacing={3}>
                  <Box>
                    <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                      Advance History
                    </Typography>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Advance ID</TableCell>
                            <TableCell>Date</TableCell>
                            <TableCell>Type</TableCell>
                            <TableCell>Trip</TableCell>
                            <TableCell>Mode</TableCell>
                            <TableCell align="right">Amount</TableCell>
                            <TableCell align="right">Unallocated</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {profileData.advances.map((a) => (
                            <TableRow key={a._id}>
                              <TableCell sx={{ fontWeight: 700 }}>{a.advanceId}</TableCell>
                              <TableCell>{formatDateIST(a.date)}</TableCell>
                              <TableCell>{a.advanceType}</TableCell>
                              <TableCell>{a.trip?.tripId || 'General'}</TableCell>
                              <TableCell>{a.paymentMode}</TableCell>
                              <TableCell align="right" className="tv-mono">
                                {formatINR(a.amount)}
                              </TableCell>
                              <TableCell align="right" className="tv-mono" sx={{ fontWeight: 700 }}>
                                {formatINR(a.unallocatedBalance)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                  <Box>
                    <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                      Final Payment History
                    </Typography>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Payment ID</TableCell>
                            <TableCell>Date</TableCell>
                            <TableCell>Trip</TableCell>
                            <TableCell>Mode</TableCell>
                            <TableCell>Ref</TableCell>
                            <TableCell align="right">Amount</TableCell>
                            <TableCell>Status</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {profileData.payments.map((pay) => (
                            <TableRow key={pay._id}>
                              <TableCell sx={{ fontWeight: 700 }}>{pay.paymentId}</TableCell>
                              <TableCell>{formatDateIST(pay.paymentDate)}</TableCell>
                              <TableCell>{pay.trip?.tripId || '—'}</TableCell>
                              <TableCell>{pay.paymentMode}</TableCell>
                              <TableCell>{pay.transactionReference || '—'}</TableCell>
                              <TableCell align="right" className="tv-mono" sx={{ fontWeight: 700 }}>
                                {formatINR(pay.amount)}
                              </TableCell>
                              <TableCell>
                                <Chip label={pay.status} size="small" color={getStatusChipColor(pay.status)} />
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                </Stack>
              )}

              {profileTab === 4 && (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Date</TableCell>
                        <TableCell>Txn ID</TableCell>
                        <TableCell>Type</TableCell>
                        <TableCell>Description</TableCell>
                        <TableCell align="right">Credit (Earned)</TableCell>
                        <TableCell align="right">Debit (Paid)</TableCell>
                        <TableCell align="right">Running Balance</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {profileData.ledgerPreview.map((row, i) => (
                        <TableRow key={`${row.transactionId}-${i}`}>
                          <TableCell>{formatDateIST(row.date)}</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>{row.transactionId}</TableCell>
                          <TableCell>
                            <Chip label={row.type} size="small" variant="outlined" />
                          </TableCell>
                          <TableCell>{row.description}</TableCell>
                          <TableCell align="right" className="tv-mono" sx={{ color: 'primary.main' }}>
                            {row.credit > 0 ? formatINR(row.credit) : '—'}
                          </TableCell>
                          <TableCell align="right" className="tv-mono" sx={{ color: 'success.main' }}>
                            {row.debit > 0 ? formatINR(row.debit) : '—'}
                          </TableCell>
                          <TableCell align="right" className="tv-mono" sx={{ fontWeight: 700 }}>
                            {formatINR(row.runningBalance)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setProfileOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
