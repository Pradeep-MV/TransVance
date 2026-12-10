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
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import PrintRoundedIcon from '@mui/icons-material/PrintRounded';
import UndoRoundedIcon from '@mui/icons-material/UndoRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import dayjs from 'dayjs';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  extractErrorMessage,
  paymentApi,
  transportPersonApi,
  tripApi,
} from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateIST, formatINR } from '../../utils/formatters';
import { DemoBadge, EmptyState, ErrorBanner, TableSkeleton } from '../../components/common/StateFeedback';

const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other'];

const paymentSchema = z.object({
  paymentDate: z.string().min(1, 'Payment date is required'),
  transportPerson: z.string().min(1, 'Select Transport Person'),
  trip: z.string().min(1, 'Select Trip'),
  amount: z.coerce.number({ invalid_type_error: 'Enter valid amount' }).positive('Amount must be > 0'),
  paymentMode: z.enum(['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other']),
  transactionReference: z.string().trim().max(100).optional().default(''),
  remarks: z.string().trim().max(500).optional().default(''),
  authorizedException: z.boolean().optional().default(false),
});

const escapeHtml = (str) =>
  String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export const PaymentsPage = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('Admin');

  const [payments, setPayments] = useState([]);
  const [persons, setPersons] = useState([]);
  const [trips, setTrips] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1, totalCompletedAmount: 0 });

  const [search, setSearch] = useState('');
  const [personFilter, setPersonFilter] = useState('');
  const [modeFilter, setModeFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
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
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      paymentDate: dayjs().format('YYYY-MM-DD'),
      transportPerson: '',
      trip: '',
      amount: '',
      paymentMode: 'Bank Transfer',
      transactionReference: '',
      remarks: '',
      authorizedException: false,
    },
  });

  const watchedPerson = watch('transportPerson');
  const watchedTrip = watch('trip');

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

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await paymentApi.list({
        search,
        transportPerson: personFilter,
        paymentMode: modeFilter,
        startDate,
        endDate,
        page,
        limit: 10,
      });
      setPayments(res.data || []);
      setMeta(res.meta || { total: 0, page: 1, totalPages: 1, totalCompletedAmount: 0 });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load final payments'));
    } finally {
      setLoading(false);
    }
  }, [search, personFilter, modeFilter, startDate, endDate, page]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const personTrips = useMemo(() => {
    if (!watchedPerson) return [];
    return trips.filter(
      (t) =>
        String(t.transportPerson?._id || t.transportPerson) === String(watchedPerson) &&
        t.status !== 'Cancelled'
    );
  }, [trips, watchedPerson]);

  const selectedTripObj = useMemo(
    () => personTrips.find((t) => String(t._id) === String(watchedTrip)) || null,
    [personTrips, watchedTrip]
  );

  const openCreate = () => {
    reset({
      paymentDate: dayjs().format('YYYY-MM-DD'),
      transportPerson: '',
      trip: '',
      amount: '',
      paymentMode: 'Bank Transfer',
      transactionReference: '',
      remarks: '',
      authorizedException: false,
    });
    setFormOpen(true);
  };

  const onSubmit = async (values) => {
    try {
      const res = await paymentApi.create(values);
      showToast(res.message, 'success');
      setFormOpen(false);
      await loadPayments();
      const tRes = await tripApi.list({ limit: 50 });
      setTrips(tRes.data || []);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to record payment'), 'error');
    }
  };

  const handleReverse = async () => {
    if (!reverseTarget || !reverseReason.trim()) return;
    setReversing(true);
    try {
      const res = await paymentApi.reverse(reverseTarget._id, reverseReason);
      showToast(res.message, 'warning');
      setReverseTarget(null);
      setReverseReason('');
      await loadPayments();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to reverse payment'), 'error');
    } finally {
      setReversing(false);
    }
  };

  const handlePrintReceipt = (p) => {
    const win = window.open('', '_blank', 'width=760,height=600');
    if (!win) {
      showToast('Allow popups to print payment receipt.', 'warning');
      return;
    }

    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Payment Receipt - ${escapeHtml(p.paymentId)}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 30px; color: #0f172a; }
            .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #0f294a; padding-bottom: 12px; margin-bottom: 18px; }
            .box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 14px; margin-bottom: 16px; font-size: 13px; }
            .row { margin: 6px 0; }
            .amt { font-size: 22px; font-weight: 800; color: #16a34a; margin: 10px 0; }
          </style>
        </head>
        <body>
          <div class="hdr">
            <div>
              <strong style="font-size:18px;color:#0f294a;">TransVance Logistics Pvt. Ltd.</strong>
              <div style="font-size:12px;color:#475569;">Final Payment Voucher & Receipt</div>
            </div>
            <div style="text-align:right;">
              <strong>${escapeHtml(p.paymentId)}</strong>
              <div style="font-size:12px;">Date: ${escapeHtml(formatDateIST(p.paymentDate))} | Status: ${escapeHtml(p.status)}</div>
            </div>
          </div>
          <div class="box">
            <div class="row"><strong>Paid To:</strong> ${escapeHtml(p.transportPerson?.personName)} (${escapeHtml(p.transportPerson?.personId)})</div>
            <div class="row"><strong>Trip ID:</strong> ${escapeHtml(p.trip?.tripId || '—')} (${escapeHtml(p.trip?.loadingLocation || '')} → ${escapeHtml(p.trip?.unloadingLocation || '')})</div>
            <div class="row"><strong>Payment Mode:</strong> ${escapeHtml(p.paymentMode)}</div>
            <div class="row"><strong>Reference / UTR:</strong> ${escapeHtml(p.transactionReference || '—')}</div>
            <div class="amt">Amount Paid: ${escapeHtml(formatINR(p.amount))}</div>
            <div class="row"><strong>Remarks:</strong> ${escapeHtml(p.remarks || '—')}</div>
          </div>
          <div style="display:flex;justify-content:space-between;margin-top:46px;font-size:12px;">
            <div>Accounts Sign: ___________________</div>
            <div>Receiver Sign: ___________________</div>
          </div>
          <script>window.onload = function(){ window.print(); }</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <Box>
      <div className="tv-page-header">
        <Box>
          <Typography variant="h5" fontWeight={800}>
            Final Payment Management
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Record trip final settlements, print payment vouchers, and process audit-safe reversals
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<PaymentsRoundedIcon />} onClick={openCreate}>
          Record Final Payment
        </Button>
      </div>

      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="body2" color="text.secondary" fontWeight={600}>
            Total Completed Final Payments (Filtered View)
          </Typography>
          <Typography variant="h5" fontWeight={800} className="tv-mono" color="success.main">
            {formatINR(meta.totalCompletedAmount || 0)}
          </Typography>
        </CardContent>
      </Card>

      {error && <ErrorBanner message={error} onRetry={loadPayments} />}

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.5} sx={{ mb: 2.5 }} flexWrap="wrap" useFlexGap>
            <TextField
              size="small"
              placeholder="Search Payment ID, UTR/Ref..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              sx={{ minWidth: 220, flex: 1 }}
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
              label="Payment Mode"
              value={modeFilter}
              onChange={(e) => {
                setPage(1);
                setModeFilter(e.target.value);
              }}
              sx={{ minWidth: 145 }}
            >
              <MenuItem value="">All Modes</MenuItem>
              {PAYMENT_MODES.map((m) => (
                <MenuItem key={m} value={m}>
                  {m}
                </MenuItem>
              ))}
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
          </Stack>

          {loading ? (
            <TableSkeleton rows={6} columns={8} />
          ) : payments.length === 0 ? (
            <EmptyState title="No final payments found" />
          ) : (
            <>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Payment ID</TableCell>
                      <TableCell>Date</TableCell>
                      <TableCell>Transport Person</TableCell>
                      <TableCell>Trip</TableCell>
                      <TableCell>Mode & Ref</TableCell>
                      <TableCell align="right">Amount</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {payments.map((p) => (
                      <TableRow key={p._id} hover>
                        <TableCell sx={{ fontWeight: 700 }}>
                          {p.paymentId}
                          {p.isDemo && <DemoBadge />}
                        </TableCell>
                        <TableCell>{formatDateIST(p.paymentDate)}</TableCell>
                        <TableCell>{p.transportPerson?.personName || '—'}</TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>
                            {p.trip?.tripId || '—'}
                          </Typography>
                          {p.trip && (
                            <Typography variant="caption" color="text.secondary">
                              {p.trip.loadingLocation} → {p.trip.unloadingLocation}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">{p.paymentMode}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {p.transactionReference || '—'}
                          </Typography>
                        </TableCell>
                        <TableCell
                          align="right"
                          className="tv-mono"
                          sx={{
                            fontWeight: 700,
                            color: p.status === 'Completed' ? 'success.main' : 'text.disabled',
                            textDecoration: p.status === 'Reversed' ? 'line-through' : 'none',
                          }}
                        >
                          {formatINR(p.amount)}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={p.status}
                            size="small"
                            color={p.status === 'Completed' ? 'success' : 'error'}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Tooltip title="Print Payment Receipt">
                            <IconButton size="small" color="primary" onClick={() => handlePrintReceipt(p)}>
                              <PrintRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {p.status === 'Completed' && (
                            <Tooltip title="Reverse Payment (Preserves Audit History)">
                              <IconButton size="small" color="error" onClick={() => setReverseTarget(p)}>
                                <UndoRoundedIcon fontSize="small" />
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

      {/* Record Final Payment Modal */}
      <Dialog open={formOpen} onClose={() => setFormOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Record Final Payment</DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <DialogContent dividers>
            <Stack spacing={2}>
              <TextField
                label="Payment Date *"
                type="date"
                size="small"
                InputLabelProps={{ shrink: true }}
                {...register('paymentDate')}
                error={Boolean(errors.paymentDate)}
                helperText={errors.paymentDate?.message}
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
                {persons.map((p) => (
                  <MenuItem key={p._id} value={p._id}>
                    {p.personId} — {p.personName}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                select
                label="Select Trip *"
                size="small"
                disabled={!watchedPerson}
                value={watchedTrip}
                {...register('trip')}
                error={Boolean(errors.trip)}
                helperText={errors.trip?.message}
              >
                <MenuItem value="">Select Trip</MenuItem>
                {personTrips.map((t) => (
                  <MenuItem key={t._id} value={t._id}>
                    {t.tripId} — Fare: {formatINR(t.finalApprovedFare)} | Outstanding:{' '}
                    {formatINR(t.outstanding)} ({t.fareApproval?.status})
                  </MenuItem>
                ))}
              </TextField>

              {selectedTripObj && (
                <Alert
                  severity={selectedTripObj.fareApproval?.status === 'Approved' ? 'info' : 'warning'}
                >
                  Approved Fare: <strong>{formatINR(selectedTripObj.finalApprovedFare)}</strong> •
                  Allocated Advances: <strong>{formatINR(selectedTripObj.allocatedAdvances)}</strong> •
                  Already Paid: <strong>{formatINR(selectedTripObj.finalPayments)}</strong> •
                  Remaining Payable: <strong>{formatINR(selectedTripObj.outstanding)}</strong>
                </Alert>
              )}

              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                <TextField
                  label="Payment Amount (₹) *"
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

              <TextField label="Transaction Reference / UTR / Cheque No" size="small" {...register('transactionReference')} />
              <TextField label="Remarks" size="small" multiline rows={2} {...register('remarks')} />

              {isAdmin && (
                <FormControlLabel
                  control={<Checkbox {...register('authorizedException')} />}
                  label="Admin Authorized Exception (allow overpayment beyond outstanding)"
                />
              )}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isSubmitting}>
              {isSubmitting ? 'Processing...' : 'Save Payment'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Reverse Payment Modal */}
      <Dialog open={Boolean(reverseTarget)} onClose={() => setReverseTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Reverse Payment ({reverseTarget?.paymentId})</DialogTitle>
        <DialogContent dividers>
          <Alert severity="warning" sx={{ mb: 2 }}>
            Payments cannot be permanently deleted. Reversing preserves the original record and adds
            a reversal audit entry.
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
