import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import PictureAsPdfRoundedIcon from '@mui/icons-material/PictureAsPdfRounded';
import PrintRoundedIcon from '@mui/icons-material/PrintRounded';
import { extractErrorMessage, ledgerApi, transportPersonApi } from '../../services/api';
import { formatDateIST, formatINR } from '../../utils/formatters';
import { exportToExcel, exportToPDF, printTabularReport } from '../../utils/exportUtils';
import { EmptyState, ErrorBanner, TableSkeleton } from '../../components/common/StateFeedback';

export const LedgerPage = () => {
  const [persons, setPersons] = useState([]);
  const [selectedPersonId, setSelectedPersonId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    transportPersonApi
      .list({ all: 'true' })
      .then((res) => {
        const list = res.data || [];
        setPersons(list);
        if (list.length > 0) setSelectedPersonId(list[0]._id);
      })
      .catch(() => {});
  }, []);

  const loadLedger = useCallback(async () => {
    if (!selectedPersonId) return;
    setLoading(true);
    setError('');
    try {
      const res = await ledgerApi.getPersonLedger(selectedPersonId, { startDate, endDate });
      setLedger(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to generate person ledger'));
    } finally {
      setLoading(false);
    }
  }, [selectedPersonId, startDate, endDate]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const buildExportPayload = () => {
    if (!ledger) return null;
    const columns = [
      'Date',
      'Transaction ID',
      'Trip ID',
      'Transaction Type',
      'Description',
      'Debit (₹)',
      'Credit (₹)',
      'Running Balance (₹)',
    ];
    const rows = ledger.entries.map((e) => ({
      Date: formatDateIST(e.date),
      'Transaction ID': e.transactionId,
      'Trip ID': e.tripId,
      'Transaction Type': e.transactionType,
      Description: e.description,
      'Debit (₹)': e.debit,
      'Credit (₹)': e.credit,
      'Running Balance (₹)': e.runningBalance,
    }));
    const personLabel = `${ledger.person.personId}_${ledger.person.personName.replace(/\s+/g, '_')}`;
    return {
      title: `Person Ledger — ${ledger.person.personId} (${ledger.person.personName})`,
      subtitle: `Earned Fare: ${formatINR(ledger.summary.earnedTransportationFare)} | Paid: ${formatINR(ledger.summary.totalMoneyPaid)} | Trip Outstanding: ${formatINR(ledger.summary.tripWiseOutstanding)} | Unallocated Adv: ${formatINR(ledger.summary.unallocatedAdvanceBalance)}`,
      filename: `TransVance_Ledger_${personLabel}`,
      columns,
      rows,
    };
  };

  return (
    <Box>
      <div className="tv-page-header">
        <Box>
          <Typography variant="h5" fontWeight={800}>
            Transport Person Financial Ledger
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Chronological Debit/Credit statement with running balance and Excel/PDF export
          </Typography>
        </Box>

        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            startIcon={<DownloadRoundedIcon />}
            disabled={!ledger || ledger.entries.length === 0}
            onClick={() => exportToExcel(buildExportPayload())}
          >
            Excel
          </Button>
          <Button
            variant="outlined"
            color="error"
            startIcon={<PictureAsPdfRoundedIcon />}
            disabled={!ledger || ledger.entries.length === 0}
            onClick={() => exportToPDF(buildExportPayload())}
          >
            PDF
          </Button>
          <Button
            variant="contained"
            startIcon={<PrintRoundedIcon />}
            disabled={!ledger || ledger.entries.length === 0}
            onClick={() => printTabularReport(buildExportPayload())}
          >
            Print
          </Button>
        </Stack>
      </div>

      {/* Filters */}
      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ p: 2 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems="center">
            <TextField
              select
              size="small"
              label="Select Transport Person"
              value={selectedPersonId}
              onChange={(e) => setSelectedPersonId(e.target.value)}
              sx={{ minWidth: 280, flex: 1 }}
            >
              {persons.map((p) => (
                <MenuItem key={p._id} value={p._id}>
                  {p.personId} — {p.personName} ({p.companyName || p.mobile})
                </MenuItem>
              ))}
            </TextField>
            <TextField
              type="date"
              size="small"
              label="From Date"
              InputLabelProps={{ shrink: true }}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              sx={{ width: 160 }}
            />
            <TextField
              type="date"
              size="small"
              label="To Date"
              InputLabelProps={{ shrink: true }}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              sx={{ width: 160 }}
            />
            {(startDate || endDate) && (
              <Button
                size="small"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
              >
                Clear Dates
              </Button>
            )}
          </Stack>
        </CardContent>
      </Card>

      {error && <ErrorBanner message={error} onRetry={loadLedger} />}

      {ledger && (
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
                EARNED FARE (CREDIT)
              </Typography>
              <Typography variant="h6" fontWeight={800} className="tv-mono" color="primary">
                {formatINR(ledger.summary.earnedTransportationFare)}
              </Typography>
            </CardContent>
          </Card>
          <Card>
            <CardContent sx={{ p: 2 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                TOTAL PAID (DEBIT)
              </Typography>
              <Typography variant="h6" fontWeight={800} className="tv-mono" color="success.main">
                {formatINR(ledger.summary.totalMoneyPaid)}
              </Typography>
            </CardContent>
          </Card>
          <Card>
            <CardContent sx={{ p: 2 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                TRIP OUTSTANDING
              </Typography>
              <Typography variant="h6" fontWeight={800} className="tv-mono" color="warning.main">
                {formatINR(ledger.summary.tripWiseOutstanding)}
              </Typography>
            </CardContent>
          </Card>
          <Card>
            <CardContent sx={{ p: 2 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                UNALLOCATED ADVANCE
              </Typography>
              <Typography variant="h6" fontWeight={800} className="tv-mono" color="info.main">
                {formatINR(ledger.summary.unallocatedAdvanceBalance)}
              </Typography>
            </CardContent>
          </Card>
          <Card>
            <CardContent sx={{ p: 2 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                NET ACCOUNT POSITION
              </Typography>
              <Typography variant="h6" fontWeight={800} className="tv-mono">
                {formatINR(ledger.summary.overallAccountBalance)}
              </Typography>
            </CardContent>
          </Card>
        </Box>
      )}

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          {loading ? (
            <TableSkeleton rows={8} columns={8} />
          ) : !ledger || ledger.entries.length === 0 ? (
            <EmptyState title="No ledger transactions found for selected criteria" />
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Date</TableCell>
                    <TableCell>Transaction ID</TableCell>
                    <TableCell>Trip ID</TableCell>
                    <TableCell>Type</TableCell>
                    <TableCell>Description</TableCell>
                    <TableCell align="right">Debit (Paid)</TableCell>
                    <TableCell align="right">Credit (Earned)</TableCell>
                    <TableCell align="right">Running Balance</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {startDate && (
                    <TableRow sx={{ bgcolor: 'action.hover' }}>
                      <TableCell colSpan={7} sx={{ fontWeight: 700 }}>
                        Opening Balance (before {formatDateIST(startDate)})
                      </TableCell>
                      <TableCell align="right" className="tv-mono" sx={{ fontWeight: 700 }}>
                        {formatINR(ledger.summary.openingBalance)}
                      </TableCell>
                    </TableRow>
                  )}
                  {ledger.entries.map((row, idx) => (
                    <TableRow key={`${row.transactionId}-${idx}`} hover>
                      <TableCell>{formatDateIST(row.date)}</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>{row.transactionId}</TableCell>
                      <TableCell>{row.tripId}</TableCell>
                      <TableCell>
                        <Chip
                          label={row.transactionType}
                          size="small"
                          variant="outlined"
                          color={
                            row.transactionType === 'Trip Fare'
                              ? 'primary'
                              : row.transactionType === 'Reversal'
                                ? 'error'
                                : row.transactionType === 'Advance Allocation'
                                  ? 'default'
                                  : 'success'
                          }
                        />
                      </TableCell>
                      <TableCell>{row.description}</TableCell>
                      <TableCell align="right" className="tv-mono" sx={{ color: 'success.main' }}>
                        {row.debit > 0 ? formatINR(row.debit) : '—'}
                      </TableCell>
                      <TableCell align="right" className="tv-mono" sx={{ color: 'primary.main' }}>
                        {row.credit > 0 ? formatINR(row.credit) : '—'}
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
        </CardContent>
      </Card>
    </Box>
  );
};
