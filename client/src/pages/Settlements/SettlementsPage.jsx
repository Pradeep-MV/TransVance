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
  Skeleton,
  Stack,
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
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import { useNavigate } from 'react-router-dom';
import { extractErrorMessage, settlementApi, transportPersonApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDateIST, formatINR, getStatusChipColor } from '../../utils/formatters';
import { DemoBadge, EmptyState, ErrorBanner, TableSkeleton } from '../../components/common/StateFeedback';

export const SettlementsPage = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [viewTab, setViewTab] = useState(0); // 0 = Trip-wise, 1 = Person-wise
  const [data, setData] = useState({ trips: [], personWise: [], summary: {} });
  const [persons, setPersons] = useState([]);

  const [search, setSearch] = useState('');
  const [personFilter, setPersonFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [tripDetailOpen, setTripDetailOpen] = useState(false);
  const [tripDetailLoading, setTripDetailLoading] = useState(false);
  const [tripDetail, setTripDetail] = useState(null);

  useEffect(() => {
    transportPersonApi
      .list({ all: 'true' })
      .then((r) => setPersons(r.data || []))
      .catch(() => {});
  }, []);

  const loadSettlements = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await settlementApi.list({
        search,
        transportPerson: personFilter,
        settlementStatus: statusFilter,
        startDate,
        endDate,
      });
      setData(res.data || { trips: [], personWise: [], summary: {} });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load fare settlements'));
    } finally {
      setLoading(false);
    }
  }, [search, personFilter, statusFilter, startDate, endDate]);

  useEffect(() => {
    loadSettlements();
  }, [loadSettlements]);

  const openTripBreakdown = async (trip) => {
    setTripDetailOpen(true);
    setTripDetailLoading(true);
    setTripDetail(null);
    try {
      const res = await settlementApi.getTrip(trip._id);
      setTripDetail(res.data);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load trip settlement breakdown'), 'error');
      setTripDetailOpen(false);
    } finally {
      setTripDetailLoading(false);
    }
  };

  const sum = data.summary || {};

  return (
    <Box>
      <div className="tv-page-header">
        <Box>
          <Typography variant="h5" fontWeight={800}>
            Fare Settlement
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Trip Outstanding = Final Approved Fare − Allocated Advances − Final Payments
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<PaymentsRoundedIcon />}
          onClick={() => navigate('/payments')}
        >
          Record Final Payment
        </Button>
      </div>

      <Alert severity="info" sx={{ mb: 2.5, borderRadius: 2.5 }}>
        <strong>Accounting Rule:</strong> Unallocated general advances are tracked separately in each
        transport person&apos;s account and are never mixed into trip-wise outstanding balances until
        manually allocated.
      </Alert>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(5, 1fr)' },
          gap: 1.5,
          mb: 2.5,
        }}
      >
        <Card>
          <CardContent sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              APPROVED FARE
            </Typography>
            <Typography variant="h6" fontWeight={800} className="tv-mono">
              {formatINR(sum.totalApprovedFare || 0)}
            </Typography>
          </CardContent>
        </Card>
        <Card>
          <CardContent sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              ALLOCATED ADVANCES
            </Typography>
            <Typography variant="h6" fontWeight={800} className="tv-mono">
              {formatINR(sum.totalAllocatedAdvances || 0)}
            </Typography>
          </CardContent>
        </Card>
        <Card>
          <CardContent sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              FINAL PAYMENTS
            </Typography>
            <Typography variant="h6" fontWeight={800} className="tv-mono" color="success.main">
              {formatINR(sum.totalFinalPayments || 0)}
            </Typography>
          </CardContent>
        </Card>
        <Card>
          <CardContent sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              TRIP OUTSTANDING
            </Typography>
            <Typography variant="h6" fontWeight={800} className="tv-mono" color="warning.main">
              {formatINR(sum.totalPendingOutstanding || 0)}
            </Typography>
          </CardContent>
        </Card>
        <Card>
          <CardContent sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              UNALLOCATED GENERAL ADV.
            </Typography>
            <Typography variant="h6" fontWeight={800} className="tv-mono" color="info.main">
              {formatINR(sum.totalUnallocatedGeneralAdvances || 0)}
            </Typography>
          </CardContent>
        </Card>
      </Box>

      {error && <ErrorBanner message={error} onRetry={loadSettlements} />}

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Tabs value={viewTab} onChange={(_, v) => setViewTab(v)} sx={{ mb: 2 }}>
            <Tab label={`Trip-wise Settlement (${data.trips.length})`} />
            <Tab label={`Person-wise Settlement (${data.personWise.length})`} />
          </Tabs>

          <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.5} sx={{ mb: 2.5 }} flexWrap="wrap" useFlexGap>
            <TextField
              size="small"
              placeholder="Search Trip ID, Person, Vehicle, Route..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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
              onChange={(e) => setPersonFilter(e.target.value)}
              sx={{ minWidth: 190 }}
            >
              <MenuItem value="">All Persons</MenuItem>
              {persons.map((p) => (
                <MenuItem key={p._id} value={p._id}>
                  {p.personId} — {p.personName}
                </MenuItem>
              ))}
            </TextField>
            {viewTab === 0 && (
              <TextField
                select
                size="small"
                label="Settlement Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                sx={{ minWidth: 165 }}
              >
                <MenuItem value="">All Statuses</MenuItem>
                <MenuItem value="Pending">Pending</MenuItem>
                <MenuItem value="Partially Paid">Partially Paid</MenuItem>
                <MenuItem value="Fully Paid">Fully Paid</MenuItem>
                <MenuItem value="Overpaid">Overpaid</MenuItem>
              </TextField>
            )}
            <TextField
              type="date"
              size="small"
              label="From"
              InputLabelProps={{ shrink: true }}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              sx={{ width: 145 }}
            />
            <TextField
              type="date"
              size="small"
              label="To"
              InputLabelProps={{ shrink: true }}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              sx={{ width: 145 }}
            />
          </Stack>

          {loading ? (
            <TableSkeleton rows={6} columns={8} />
          ) : viewTab === 0 ? (
            data.trips.length === 0 ? (
              <EmptyState title="No trips match your settlement filters" />
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Trip ID</TableCell>
                      <TableCell>Transport Person</TableCell>
                      <TableCell>Vehicle</TableCell>
                      <TableCell align="right">Approved Fare</TableCell>
                      <TableCell align="right">Allocated Adv.</TableCell>
                      <TableCell align="right">Final Payments</TableCell>
                      <TableCell align="right">Outstanding</TableCell>
                      <TableCell>Settlement Status</TableCell>
                      <TableCell align="right">Breakdown</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.trips.map((t) => (
                      <TableRow key={t._id} hover>
                        <TableCell sx={{ fontWeight: 700 }}>
                          {t.tripId}
                          {t.isDemo && <DemoBadge />}
                          <Typography variant="caption" display="block" color="text.secondary">
                            {formatDateIST(t.tripDate)}
                          </Typography>
                        </TableCell>
                        <TableCell>{t.transportPerson?.personName || '—'}</TableCell>
                        <TableCell>{t.vehicle?.vehicleNumber || '—'}</TableCell>
                        <TableCell align="right" className="tv-mono" sx={{ fontWeight: 600 }}>
                          {formatINR(t.approvedFare)}
                        </TableCell>
                        <TableCell align="right" className="tv-mono">
                          {formatINR(t.allocatedAdvances)}
                        </TableCell>
                        <TableCell align="right" className="tv-mono" sx={{ color: 'success.main' }}>
                          {formatINR(t.finalPayments)}
                        </TableCell>
                        <TableCell
                          align="right"
                          className="tv-mono"
                          sx={{
                            fontWeight: 800,
                            color:
                              t.outstanding > 0
                                ? 'warning.main'
                                : t.outstanding < 0
                                  ? 'error.main'
                                  : 'success.main',
                          }}
                        >
                          {formatINR(t.outstanding)}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={t.settlementStatus}
                            size="small"
                            color={getStatusChipColor(t.settlementStatus)}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Tooltip title="View Settlement Breakdown">
                            <IconButton size="small" color="primary" onClick={() => openTripBreakdown(t)}>
                              <VisibilityRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )
          ) : data.personWise.length === 0 ? (
            <EmptyState title="No person-wise settlement summaries found" />
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Person ID</TableCell>
                    <TableCell>Transport Person</TableCell>
                    <TableCell align="center">Trips</TableCell>
                    <TableCell align="right">Total Approved Fare</TableCell>
                    <TableCell align="right">Allocated Advances</TableCell>
                    <TableCell align="right">Final Payments</TableCell>
                    <TableCell align="right">Trip Outstanding</TableCell>
                    <TableCell align="right">Unallocated General Adv.</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.personWise.map((p) => (
                    <TableRow key={p.transportPerson?._id || p.transportPerson?.personId} hover>
                      <TableCell sx={{ fontWeight: 700 }}>{p.transportPerson?.personId || '—'}</TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>
                          {p.transportPerson?.personName || '—'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {p.transportPerson?.companyName || ''}
                        </Typography>
                      </TableCell>
                      <TableCell align="center">{p.tripCount}</TableCell>
                      <TableCell align="right" className="tv-mono">
                        {formatINR(p.totalApprovedFare)}
                      </TableCell>
                      <TableCell align="right" className="tv-mono">
                        {formatINR(p.totalAllocatedAdvances)}
                      </TableCell>
                      <TableCell align="right" className="tv-mono" sx={{ color: 'success.main' }}>
                        {formatINR(p.totalFinalPayments)}
                      </TableCell>
                      <TableCell align="right" className="tv-mono" sx={{ fontWeight: 800, color: 'warning.main' }}>
                        {formatINR(p.totalTripOutstanding)}
                      </TableCell>
                      <TableCell align="right" className="tv-mono" sx={{ fontWeight: 700, color: 'info.main' }}>
                        {formatINR(p.unallocatedGeneralAdvances)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      {/* Trip Settlement Breakdown Modal */}
      <Dialog open={tripDetailOpen} onClose={() => setTripDetailOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle fontWeight={800}>
          {tripDetail?.trip
            ? `Settlement Breakdown — ${tripDetail.trip.tripId}`
            : 'Trip Settlement Breakdown'}
        </DialogTitle>
        <DialogContent dividers>
          {tripDetailLoading ? (
            <Skeleton variant="rounded" height={240} />
          ) : tripDetail ? (
            <Stack spacing={2.5}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1.5 }}>
                <Card variant="outlined">
                  <CardContent sx={{ p: 1.5 }}>
                    <Typography variant="caption" color="text.secondary">APPROVED FARE</Typography>
                    <Typography variant="h6" fontWeight={800} className="tv-mono">
                      {formatINR(tripDetail.trip.finalApprovedFare)}
                    </Typography>
                  </CardContent>
                </Card>
                <Card variant="outlined">
                  <CardContent sx={{ p: 1.5 }}>
                    <Typography variant="caption" color="text.secondary">ALLOCATED ADV.</Typography>
                    <Typography variant="h6" fontWeight={800} className="tv-mono">
                      {formatINR(tripDetail.allocatedAdvances)}
                    </Typography>
                  </CardContent>
                </Card>
                <Card variant="outlined">
                  <CardContent sx={{ p: 1.5 }}>
                    <Typography variant="caption" color="text.secondary">FINAL PAYMENTS</Typography>
                    <Typography variant="h6" fontWeight={800} className="tv-mono" color="success.main">
                      {formatINR(tripDetail.finalPayments)}
                    </Typography>
                  </CardContent>
                </Card>
                <Card variant="outlined">
                  <CardContent sx={{ p: 1.5 }}>
                    <Typography variant="caption" color="text.secondary">OUTSTANDING</Typography>
                    <Typography variant="h6" fontWeight={800} className="tv-mono" color="warning.main">
                      {formatINR(tripDetail.outstanding)}
                    </Typography>
                  </CardContent>
                </Card>
              </Box>

              <Box>
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                  Allocated Advances ({tripDetail.allocations.length})
                </Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Alloc ID</TableCell>
                        <TableCell>Advance ID</TableCell>
                        <TableCell>Type</TableCell>
                        <TableCell>Date</TableCell>
                        <TableCell align="right">Allocated</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tripDetail.allocations.map((a) => (
                        <TableRow key={a._id}>
                          <TableCell sx={{ fontWeight: 700 }}>{a.allocationId}</TableCell>
                          <TableCell>{a.advance?.advanceId || '—'}</TableCell>
                          <TableCell>{a.advance?.advanceType || '—'}</TableCell>
                          <TableCell>{formatDateIST(a.allocationDate)}</TableCell>
                          <TableCell align="right" className="tv-mono" sx={{ fontWeight: 700 }}>
                            {formatINR(a.allocatedAmount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>

              <Box>
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                  Final Payments ({tripDetail.payments.length})
                </Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Payment ID</TableCell>
                        <TableCell>Date</TableCell>
                        <TableCell>Mode</TableCell>
                        <TableCell>Reference</TableCell>
                        <TableCell align="right">Amount</TableCell>
                        <TableCell>Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tripDetail.payments.map((p) => (
                        <TableRow key={p._id}>
                          <TableCell sx={{ fontWeight: 700 }}>{p.paymentId}</TableCell>
                          <TableCell>{formatDateIST(p.paymentDate)}</TableCell>
                          <TableCell>{p.paymentMode}</TableCell>
                          <TableCell>{p.transactionReference || '—'}</TableCell>
                          <TableCell align="right" className="tv-mono" sx={{ fontWeight: 700 }}>
                            {formatINR(p.amount)}
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={p.status}
                              size="small"
                              color={p.status === 'Completed' ? 'success' : 'error'}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>
            </Stack>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTripDetailOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
