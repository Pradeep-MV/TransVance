import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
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
import AccountBalanceWalletRoundedIcon from '@mui/icons-material/AccountBalanceWalletRounded';
import CallSplitRoundedIcon from '@mui/icons-material/CallSplitRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import UndoRoundedIcon from '@mui/icons-material/UndoRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import dayjs from 'dayjs';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  advanceApi,
  extractErrorMessage,
  transportPersonApi,
  tripApi,
} from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateIST, formatINR, getStatusChipColor } from '../../utils/formatters';
import { DemoBadge, EmptyState, ErrorBanner, TableSkeleton } from '../../components/common/StateFeedback';

const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other'];

const advanceFormSchema = z
  .object({
    date: z.string().min(1, 'Date is required'),
    transportPerson: z.string().min(1, 'Select Transport Person'),
    advanceType: z.enum(['Trip', 'General']),
    trip: z.string().optional().default(''),
    amount: z.coerce.number({ invalid_type_error: 'Enter valid amount' }).positive('Amount must be > 0'),
    paymentMode: z.enum(['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other']),
    transactionReference: z.string().trim().max(100).optional().default(''),
    remarks: z.string().trim().max(500).optional().default(''),
  })
  .superRefine((d, ctx) => {
    if (d.advanceType === 'Trip' && !d.trip) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['trip'], message: 'Select a trip' });
    }
  });

export const AdvancesPage = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('Admin');

  const [advances, setAdvances] = useState([]);
  const [persons, setPersons] = useState([]);
  const [trips, setTrips] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1, summary: {} });

  const [search, setSearch] = useState('');
  const [personFilter, setPersonFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [unallocatedOnly, setUnallocatedOnly] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);

  // Edit modal (audit-controlled)
  const [editTarget, setEditTarget] = useState(null);
  const [editFields, setEditFields] = useState({ date: '', paymentMode: 'Bank Transfer', transactionReference: '', remarks: '' });
  const [savingEdit, setSavingEdit] = useState(false);

  // Detail & Allocate modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [allocTripId, setAllocTripId] = useState('');
  const [allocAmount, setAllocAmount] = useState('');
  const [allocDate, setAllocDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [allocRemarks, setAllocRemarks] = useState('');
  const [allocException, setAllocException] = useState(false);
  const [allocating, setAllocating] = useState(false);

  // Reversal modal
  const [reverseTarget, setReverseTarget] = useState(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reversing, setReversing] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(advanceFormSchema),
    defaultValues: {
      date: dayjs().format('YYYY-MM-DD'),
      transportPerson: '',
      advanceType: 'Trip',
      trip: '',
      amount: '',
      paymentMode: 'Bank Transfer',
      transactionReference: '',
      remarks: '',
    },
  });

  const watchedPerson = watch('transportPerson');
  const watchedType = watch('advanceType');

  useEffect(() => {
    Promise.all([
      transportPersonApi.list({ all: 'true' }),
      tripApi.list({ limit: 50 }),
    ])
      .then(([pRes, tRes]) => {
        setPersons(pRes.data || []);
        setTrips(tRes.data || []);
      })
      .catch(() => {});
  }, []);

  const loadAdvances = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await advanceApi.list({
        search,
        transportPerson: personFilter,
        advanceType: typeFilter,
        unallocatedOnly: unallocatedOnly ? 'true' : 'false',
        startDate,
        endDate,
        page,
        limit: 10,
      });
      setAdvances(res.data || []);
      setMeta(res.meta || { total: 0, page: 1, totalPages: 1, summary: {} });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load advances'));
    } finally {
      setLoading(false);
    }
  }, [search, personFilter, typeFilter, unallocatedOnly, startDate, endDate, page]);

  useEffect(() => {
    loadAdvances();
  }, [loadAdvances]);

  const personTripsForForm = useMemo(() => {
    if (!watchedPerson) return [];
    return trips.filter(
      (t) =>
        String(t.transportPerson?._id || t.transportPerson) === String(watchedPerson) &&
        t.status !== 'Cancelled'
    );
  }, [trips, watchedPerson]);

  const openCreate = () => {
    reset({
      date: dayjs().format('YYYY-MM-DD'),
      transportPerson: '',
      advanceType: 'Trip',
      trip: '',
      amount: '',
      paymentMode: 'Bank Transfer',
      transactionReference: '',
      remarks: '',
    });
    setCreateOpen(true);
  };

  const onCreateSubmit = async (values) => {
    try {
      const payload = {
        ...values,
        trip: values.advanceType === 'Trip' ? values.trip : null,
      };
      const res = await advanceApi.create(payload);
      showToast(res.message, 'success');
      setCreateOpen(false);
      await loadAdvances();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to create advance'), 'error');
    }
  };

  const openDetail = async (adv) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    setAllocTripId('');
    setAllocAmount('');
    setAllocDate(dayjs().format('YYYY-MM-DD'));
    setAllocRemarks('');
    setAllocException(false);
    try {
      const res = await advanceApi.getById(adv._id);
      setDetailData(res.data);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load advance details'), 'error');
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAllocateSubmit = async (e) => {
    e.preventDefault();
    if (!detailData?.advance || !allocTripId || !allocAmount) return;
    setAllocating(true);
    try {
      const res = await advanceApi.allocate(detailData.advance._id, {
        trip: allocTripId,
        allocatedAmount: Number(allocAmount),
        allocationDate: allocDate,
        remarks: allocRemarks,
        authorizedException: allocException,
      });
      showToast(res.message, 'success');
      await openDetail(detailData.advance);
      await loadAdvances();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Allocation failed'), 'error');
    } finally {
      setAllocating(false);
    }
  };

  const openEdit = (adv) => {
    setEditTarget(adv);
    setEditFields({
      date: dayjs(adv.date).format('YYYY-MM-DD'),
      paymentMode: adv.paymentMode,
      transactionReference: adv.transactionReference || '',
      remarks: adv.remarks || '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      const res = await advanceApi.update(editTarget._id, editFields);
      showToast(res.message, 'success');
      setEditTarget(null);
      await loadAdvances();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to update advance'), 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleReverse = async () => {
    if (!reverseTarget || !reverseReason.trim()) return;
    setReversing(true);
    try {
      const res = await advanceApi.reverse(reverseTarget._id, reverseReason);
      showToast(res.message, 'warning');
      setReverseTarget(null);
      setReverseReason('');
      await loadAdvances();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to reverse advance'), 'error');
    } finally {
      setReversing(false);
    }
  };

  const summary = meta.summary || {};

  return (
    <Box>
      <div className="tv-page-header">
        <Box>
          <Typography variant="h5" fontWeight={800}>
            Advance Payment & Allocation
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Record Trip-linked advances or unallocated General advances and allocate manually to trips
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AccountBalanceWalletRoundedIcon />} onClick={openCreate}>
          Record Advance
        </Button>
      </div>

      {/* Summary Strip */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2, mb: 2.5 }}>
        <Card>
          <CardContent sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              TOTAL ACTIVE ADVANCES
            </Typography>
            <Typography variant="h5" fontWeight={800} className="tv-mono">
              {formatINR(summary.totalAdvances || 0)}
            </Typography>
          </CardContent>
        </Card>
        <Card>
          <CardContent sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              ALLOCATED TO TRIPS
            </Typography>
            <Typography variant="h5" fontWeight={800} className="tv-mono" color="success.main">
              {formatINR(summary.totalAllocated || 0)}
            </Typography>
          </CardContent>
        </Card>
        <Card>
          <CardContent sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              UNALLOCATED GENERAL BALANCE
            </Typography>
            <Typography variant="h5" fontWeight={800} className="tv-mono" color="warning.main">
              {formatINR(summary.totalUnallocatedGeneral || 0)}
            </Typography>
          </CardContent>
        </Card>
      </Box>

      {error && <ErrorBanner message={error} onRetry={loadAdvances} />}

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.5} sx={{ mb: 2.5 }} alignItems="center" flexWrap="wrap" useFlexGap>
            <TextField
              size="small"
              placeholder="Search Advance ID, UTR/Ref, remarks..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              sx={{ minWidth: 230, flex: 1 }}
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
              sx={{ minWidth: 190 }}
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
              label="Type"
              value={typeFilter}
              onChange={(e) => {
                setPage(1);
                setTypeFilter(e.target.value);
              }}
              sx={{ minWidth: 130 }}
            >
              <MenuItem value="">All Types</MenuItem>
              <MenuItem value="Trip">Trip</MenuItem>
              <MenuItem value="General">General</MenuItem>
            </TextField>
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
            <FormControlLabel
              control={
                <Checkbox
                  checked={unallocatedOnly}
                  onChange={(e) => {
                    setPage(1);
                    setUnallocatedOnly(e.target.checked);
                  }}
                />
              }
              label="Unallocated Only"
            />
          </Stack>

          {loading ? (
            <TableSkeleton rows={6} columns={8} />
          ) : advances.length === 0 ? (
            <EmptyState title="No advances found" subtitle="Record an advance or adjust your filters." />
          ) : (
            <>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Advance ID</TableCell>
                      <TableCell>Date</TableCell>
                      <TableCell>Transport Person</TableCell>
                      <TableCell>Type / Trip</TableCell>
                      <TableCell>Mode & Ref</TableCell>
                      <TableCell align="right">Amount</TableCell>
                      <TableCell align="right">Allocated</TableCell>
                      <TableCell align="right">Unallocated</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {advances.map((a) => (
                      <TableRow key={a._id} hover>
                        <TableCell sx={{ fontWeight: 700 }}>
                          {a.advanceId}
                          {a.isDemo && <DemoBadge />}
                        </TableCell>
                        <TableCell>{formatDateIST(a.date)}</TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>
                            {a.transportPerson?.personName || '—'}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {a.transportPerson?.personId}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={a.advanceType}
                            size="small"
                            color={a.advanceType === 'General' ? 'warning' : 'info'}
                            variant="outlined"
                          />
                          {a.trip && (
                            <Typography variant="caption" display="block" color="text.secondary">
                              {a.trip.tripId}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">{a.paymentMode}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {a.transactionReference || '—'}
                          </Typography>
                        </TableCell>
                        <TableCell align="right" className="tv-mono" sx={{ fontWeight: 700 }}>
                          {formatINR(a.amount)}
                        </TableCell>
                        <TableCell align="right" className="tv-mono" sx={{ color: 'success.main' }}>
                          {formatINR(a.allocatedAmount)}
                        </TableCell>
                        <TableCell
                          align="right"
                          className="tv-mono"
                          sx={{
                            fontWeight: 700,
                            color: a.unallocatedBalance > 0 ? 'warning.main' : 'text.secondary',
                          }}
                        >
                          {formatINR(a.unallocatedBalance)}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={a.status}
                            size="small"
                            color={a.status === 'Active' ? 'success' : 'error'}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Tooltip
                            title={
                              a.unallocatedBalance > 0
                                ? 'Allocate General Advance / View History'
                                : 'View Allocation History'
                            }
                          >
                            <IconButton size="small" color="primary" onClick={() => openDetail(a)}>
                              {a.unallocatedBalance > 0 ? (
                                <CallSplitRoundedIcon fontSize="small" />
                              ) : (
                                <VisibilityRoundedIcon fontSize="small" />
                              )}
                            </IconButton>
                          </Tooltip>
                          {a.status === 'Active' && (
                            <>
                              <Tooltip title="Edit Metadata (Audited)">
                                <IconButton size="small" onClick={() => openEdit(a)}>
                                  <EditRoundedIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Reverse Advance">
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => setReverseTarget(a)}
                                >
                                  <UndoRoundedIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>

              {meta.totalPages > 1 && (
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
                  <Pagination
                    count={meta.totalPages}
                    page={meta.page}
                    onChange={(_, p) => setPage(p)}
                    color="primary"
                    size="small"
                  />
                </Box>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Record Advance Modal */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Record Advance Payment</DialogTitle>
        <form onSubmit={handleSubmit(onCreateSubmit)} noValidate>
          <DialogContent dividers>
            <Alert severity="info" sx={{ mb: 2 }}>
              <strong>General Advances</strong> remain unallocated until Accounts manually allocates
              them to specific trips.
            </Alert>
            <Stack spacing={2}>
              <TextField
                label="Advance Date *"
                type="date"
                size="small"
                InputLabelProps={{ shrink: true }}
                {...register('date')}
                error={Boolean(errors.date)}
                helperText={errors.date?.message}
              />
              <TextField
                select
                label="Transport Person *"
                size="small"
                value={watchedPerson}
                onChange={(e) => {
                  setValue('transportPerson', e.target.value, { shouldValidate: true });
                  setValue('trip', '', { shouldValidate: true });
                }}
                error={Boolean(errors.transportPerson)}
                helperText={errors.transportPerson?.message}
              >
                <MenuItem value="">Select Transport Person</MenuItem>
                {persons
                  .filter((p) => p.status === 'Active')
                  .map((p) => (
                    <MenuItem key={p._id} value={p._id}>
                      {p.personId} — {p.personName}
                    </MenuItem>
                  ))}
              </TextField>

              <TextField
                select
                label="Advance Type *"
                size="small"
                value={watchedType}
                {...register('advanceType')}
              >
                <MenuItem value="Trip">Trip-Linked Advance</MenuItem>
                <MenuItem value="General">General Advance (Unallocated)</MenuItem>
              </TextField>

              {watchedType === 'Trip' && (
                <TextField
                  select
                  label="Select Trip *"
                  size="small"
                  disabled={!watchedPerson}
                  value={watch('trip')}
                  {...register('trip')}
                  error={Boolean(errors.trip)}
                  helperText={errors.trip?.message}
                >
                  <MenuItem value="">Select Trip</MenuItem>
                  {personTripsForForm.map((t) => (
                    <MenuItem key={t._id} value={t._id}>
                      {t.tripId} — {t.loadingLocation} → {t.unloadingLocation} (Outstanding:{' '}
                      {formatINR(t.outstanding)})
                    </MenuItem>
                  ))}
                </TextField>
              )}

              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                <TextField
                  label="Advance Amount (₹) *"
                  type="number"
                  size="small"
                  {...register('amount')}
                  error={Boolean(errors.amount)}
                  helperText={errors.amount?.message}
                />
                <TextField
                  select
                  label="Payment Mode *"
                  size="small"
                  value={watch('paymentMode')}
                  {...register('paymentMode')}
                >
                  {PAYMENT_MODES.map((m) => (
                    <MenuItem key={m} value={m}>
                      {m}
                    </MenuItem>
                  ))}
                </TextField>
              </Box>

              <TextField label="Transaction Reference / UTR" size="small" {...register('transactionReference')} />
              <TextField label="Remarks" size="small" multiline rows={2} {...register('remarks')} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isSubmitting}>
              {isSubmitting ? 'Recording...' : 'Save Advance'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Advance Detail & Manual Allocation Modal */}
      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle fontWeight={800}>
          {detailData?.advance
            ? `${detailData.advance.advanceId} — ${detailData.advance.transportPerson?.personName}`
            : 'Advance Details & Allocation'}
        </DialogTitle>
        <DialogContent dividers>
          {detailLoading ? (
            <Skeleton variant="rounded" height={240} />
          ) : detailData ? (
            <Stack spacing={2.5}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5 }}>
                <Card variant="outlined">
                  <CardContent sx={{ p: 1.5 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>
                      TOTAL AMOUNT
                    </Typography>
                    <Typography variant="h6" fontWeight={800} className="tv-mono">
                      {formatINR(detailData.advance.amount)}
                    </Typography>
                  </CardContent>
                </Card>
                <Card variant="outlined">
                  <CardContent sx={{ p: 1.5 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>
                      ALLOCATED
                    </Typography>
                    <Typography variant="h6" fontWeight={800} className="tv-mono" color="success.main">
                      {formatINR(detailData.advance.allocatedAmount)}
                    </Typography>
                  </CardContent>
                </Card>
                <Card variant="outlined">
                  <CardContent sx={{ p: 1.5 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>
                      AVAILABLE TO ALLOCATE
                    </Typography>
                    <Typography variant="h6" fontWeight={800} className="tv-mono" color="warning.main">
                      {formatINR(detailData.advance.unallocatedBalance)}
                    </Typography>
                  </CardContent>
                </Card>
              </Box>

              {detailData.advance.status === 'Active' && detailData.advance.unallocatedBalance > 0 && (
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                      Allocate Unallocated Balance to Trip (Partial Allocation Supported)
                    </Typography>
                    {detailData.eligibleTrips.length === 0 ? (
                      <Alert severity="warning">
                        No trips with remaining payable balance found for this Transport Person.
                      </Alert>
                    ) : (
                      <form onSubmit={handleAllocateSubmit}>
                        <Stack spacing={1.5}>
                          <TextField
                            select
                            size="small"
                            label="Target Trip *"
                            value={allocTripId}
                            onChange={(e) => setAllocTripId(e.target.value)}
                            required
                          >
                            <MenuItem value="">Select Trip</MenuItem>
                            {detailData.eligibleTrips.map((t) => (
                              <MenuItem key={t._id} value={t._id}>
                                {t.tripId} ({t.loadingLocation} → {t.unloadingLocation}) • Payable:{' '}
                                {formatINR(t.remainingPayable)}
                              </MenuItem>
                            ))}
                          </TextField>
                          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
                            <TextField
                              type="number"
                              size="small"
                              label={`Allocation Amount (Max ₹${detailData.advance.unallocatedBalance})`}
                              value={allocAmount}
                              onChange={(e) => setAllocAmount(e.target.value)}
                              required
                            />
                            <TextField
                              type="date"
                              size="small"
                              label="Allocation Date"
                              InputLabelProps={{ shrink: true }}
                              value={allocDate}
                              onChange={(e) => setAllocDate(e.target.value)}
                              required
                            />
                          </Box>
                          <TextField
                            size="small"
                            label="Allocation Remarks"
                            value={allocRemarks}
                            onChange={(e) => setAllocRemarks(e.target.value)}
                          />
                          {isAdmin && (
                            <FormControlLabel
                              control={
                                <Checkbox
                                  checked={allocException}
                                  onChange={(e) => setAllocException(e.target.checked)}
                                />
                              }
                              label="Admin Authorized Exception (allow allocation beyond trip payable)"
                            />
                          )}
                          <Box>
                            <Button
                              type="submit"
                              variant="contained"
                              disabled={allocating}
                              startIcon={<CallSplitRoundedIcon />}
                            >
                              {allocating ? 'Allocating...' : 'Allocate to Trip'}
                            </Button>
                          </Box>
                        </Stack>
                      </form>
                    )}
                  </CardContent>
                </Card>
              )}

              <Box>
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                  Allocation History ({detailData.allocations.length})
                </Typography>
                {detailData.allocations.length === 0 ? (
                  <EmptyState title="No allocations recorded yet" />
                ) : (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Allocation ID</TableCell>
                          <TableCell>Date</TableCell>
                          <TableCell>Trip</TableCell>
                          <TableCell align="right">Allocated</TableCell>
                          <TableCell>Remarks</TableCell>
                          <TableCell>Status</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {detailData.allocations.map((al) => (
                          <TableRow key={al._id}>
                            <TableCell sx={{ fontWeight: 700 }}>{al.allocationId}</TableCell>
                            <TableCell>{formatDateIST(al.allocationDate)}</TableCell>
                            <TableCell>{al.trip?.tripId || '—'}</TableCell>
                            <TableCell align="right" className="tv-mono" sx={{ fontWeight: 700 }}>
                              {formatINR(al.allocatedAmount)}
                            </TableCell>
                            <TableCell>{al.remarks || '—'}</TableCell>
                            <TableCell>
                              <Chip
                                label={al.isReversed ? 'Reversed' : 'Active'}
                                size="small"
                                color={al.isReversed ? 'error' : 'success'}
                              />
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

      {/* Edit Metadata Modal */}
      <Dialog open={Boolean(editTarget)} onClose={() => setEditTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Edit Advance ({editTarget?.advanceId})</DialogTitle>
        <form onSubmit={handleSaveEdit}>
          <DialogContent dividers>
            <Stack spacing={2}>
              <TextField
                label="Date"
                type="date"
                size="small"
                InputLabelProps={{ shrink: true }}
                value={editFields.date}
                onChange={(e) => setEditFields({ ...editFields, date: e.target.value })}
              />
              <TextField
                select
                label="Payment Mode"
                size="small"
                value={editFields.paymentMode}
                onChange={(e) => setEditFields({ ...editFields, paymentMode: e.target.value })}
              >
                {PAYMENT_MODES.map((m) => (
                  <MenuItem key={m} value={m}>
                    {m}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Reference"
                size="small"
                value={editFields.transactionReference}
                onChange={(e) => setEditFields({ ...editFields, transactionReference: e.target.value })}
              />
              <TextField
                label="Audit Remarks *"
                size="small"
                required
                value={editFields.remarks}
                onChange={(e) => setEditFields({ ...editFields, remarks: e.target.value })}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={savingEdit}>
              Save
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Reverse Advance Modal */}
      <Dialog open={Boolean(reverseTarget)} onClose={() => setReverseTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Reverse Advance ({reverseTarget?.advanceId})</DialogTitle>
        <DialogContent dividers>
          <Alert severity="warning" sx={{ mb: 2 }}>
            Financial history is never deleted. Reversing marks this advance and its allocations as
            Reversed with an audit log.
          </Alert>
          <TextField
            label="Reversal Reason *"
            fullWidth
            size="small"
            multiline
            rows={2}
            value={reverseReason}
            onChange={(e) => setReverseReason(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReverseTarget(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={reversing || reverseReason.trim().length < 3}
            onClick={handleReverse}
          >
            {reversing ? 'Reversing...' : 'Confirm Reversal'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
