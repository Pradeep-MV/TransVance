import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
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
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import SyncRoundedIcon from '@mui/icons-material/SyncRounded';
import FilterAltOffRoundedIcon from '@mui/icons-material/FilterAltOffRounded';
import { extractErrorMessage, invoiceApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateIST, formatINR, getStatusChipColor } from '../../utils/formatters';
import { DemoBadge, EmptyState, ErrorBanner, TableSkeleton } from '../../components/common/StateFeedback';
import { generateInvoicePDF, TripInvoiceDialog } from '../../components/invoices/TripInvoiceDialog';

const PAYMENT_STATUSES = ['Unpaid', 'Partially Paid', 'Paid', 'Overpaid', 'Cancelled'];

export const InvoicesPage = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('Admin');
  const canDownload = hasRole('Admin', 'Accounts');

  const [invoices, setInvoices] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncing, setSyncing] = useState(false);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await invoiceApi.list({ search, paymentStatus, page, limit: 12 });
      setInvoices(res.data || []);
      setMeta(res.meta || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load trip invoices.'));
    } finally {
      setLoading(false);
    }
  }, [search, paymentStatus, page]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const handleSyncAll = async () => {
    setSyncing(true);
    try {
      const res = await invoiceApi.syncAll();
      showToast(res.message, 'success');
      await loadInvoices();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to sync invoices'), 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleQuickPdf = async (inv) => {
    try {
      const res = await invoiceApi.authorizeDownload(inv._id);
      generateInvoicePDF(res.data);
      showToast(`Downloaded ${res.data.invoiceNumber}.pdf`, 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'PDF download denied'), 'error');
    }
  };

  return (
    <Box>
      <div className="tv-page-header">
        <Box>
          <Typography variant="h5" fontWeight={800}>
            Trip Invoices & Billing
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Auto-generated unique invoices synced live with negotiated fares, advances, and final payments
          </Typography>
        </Box>
        {isAdmin && (
          <Button
            variant="outlined"
            startIcon={<SyncRoundedIcon />}
            disabled={syncing}
            onClick={handleSyncAll}
          >
            {syncing ? 'Syncing...' : 'Sync All Trip Invoices'}
          </Button>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadInvoices} />}

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
            <TextField
              size="small"
              placeholder="Search Invoice #, Trip ID, Origin, Destination..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              sx={{ flex: 1, minWidth: 240 }}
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
              label="Payment Status"
              value={paymentStatus}
              onChange={(e) => {
                setPage(1);
                setPaymentStatus(e.target.value);
              }}
              sx={{ minWidth: 180 }}
            >
              <MenuItem value="">All Statuses</MenuItem>
              {PAYMENT_STATUSES.map((st) => (
                <MenuItem key={st} value={st}>
                  {st}
                </MenuItem>
              ))}
            </TextField>
            {(search || paymentStatus) && (
              <Button
                size="small"
                variant="outlined"
                startIcon={<FilterAltOffRoundedIcon />}
                onClick={() => {
                  setSearch('');
                  setPaymentStatus('');
                  setPage(1);
                }}
              >
                Reset
              </Button>
            )}
          </Stack>

          {loading ? (
            <TableSkeleton rows={6} columns={8} />
          ) : invoices.length === 0 ? (
            <EmptyState
              title="No trip invoices found"
              subtitle="Invoices are automatically generated when trips are created within your visibility scope."
            />
          ) : (
            <>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>Invoice #</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>Trip ID</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>Date</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>Partner</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>Approved Fare</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>Outstanding</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>Status</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {invoices.map((inv) => (
                      <TableRow key={inv._id} hover>
                        <TableCell sx={{ fontWeight: 700, color: 'primary.main', whiteSpace: 'nowrap' }}>
                          {inv.invoiceNumber}
                          {inv.isDemo && <DemoBadge />}
                        </TableCell>
                        <TableCell sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                          {inv.trip?.tripId}
                        </TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>
                          {formatDateIST(inv.invoiceDate)}
                        </TableCell>
                        <TableCell sx={{ maxWidth: 180 }}>
                          <Typography variant="body2" fontWeight={600} noWrap>
                            {inv.transportPerson?.personName || '—'}
                          </Typography>
                        </TableCell>
                        <TableCell align="right" className="tv-mono" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                          {formatINR(inv.financials?.approvedNegotiatedFare)}
                        </TableCell>
                        <TableCell
                          align="right"
                          className="tv-mono"
                          sx={{
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            color: inv.financials?.outstandingBalance > 0 ? 'warning.main' : 'success.main',
                          }}
                        >
                          {formatINR(inv.financials?.outstandingBalance)}
                        </TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>
                          <Chip
                            label={inv.paymentStatus}
                            size="small"
                            color={getStatusChipColor(
                              inv.paymentStatus === 'Paid'
                                ? 'Fully Paid'
                                : inv.paymentStatus === 'Unpaid'
                                  ? 'Pending'
                                  : inv.paymentStatus
                            )}
                          />
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                          <Tooltip title="Preview Invoice">
                            <IconButton
                              size="small"
                              color="primary"
                              onClick={() => {
                                setSelectedInvoice(inv);
                                setPreviewOpen(true);
                              }}
                            >
                              <VisibilityRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {canDownload && (
                            <Tooltip title="Download PDF">
                              <IconButton size="small" color="secondary" onClick={() => handleQuickPdf(inv)}>
                                <DownloadRoundedIcon fontSize="small" />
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
                    Showing {invoices.length} of {meta.total} invoices
                  </Typography>
                  <Pagination
                    count={meta.totalPages}
                    page={meta.page}
                    onChange={(_, v) => setPage(v)}
                    size="small"
                    color="primary"
                  />
                </Box>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <TripInvoiceDialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        initialInvoice={selectedInvoice}
      />
    </Box>
  );
};
