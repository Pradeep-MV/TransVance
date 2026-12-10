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
import FilterAltOffRoundedIcon from '@mui/icons-material/FilterAltOffRounded';
import {
  extractErrorMessage,
  reportApi,
  transportPersonApi,
  vehicleApi,
} from '../../services/api';
import { formatINR } from '../../utils/formatters';
import { exportToExcel, exportToPDF, printTabularReport } from '../../utils/exportUtils';
import { EmptyState, ErrorBanner, TableSkeleton } from '../../components/common/StateFeedback';

const REPORT_CATALOG = [
  { key: 'transport-person-master', label: '1. Transport Person Master Report' },
  { key: 'vehicle-master', label: '2. Vehicle Master Report' },
  { key: 'trip-register', label: '3. Trip Register' },
  { key: 'trip-wise-fare', label: '4. Trip-wise Fare Report' },
  { key: 'person-wise-trip', label: '5. Person-wise Trip Report' },
  { key: 'distance-report', label: '6. Distance Report' },
  { key: 'advance-payment', label: '7. Advance Payment Report' },
  { key: 'general-advance', label: '8. General Advance Report' },
  { key: 'unallocated-advance', label: '9. Unallocated Advance Report' },
  { key: 'final-payment', label: '10. Final Payment Report' },
  { key: 'person-wise-ledger', label: '11. Person-wise Ledger Report' },
  { key: 'pending-outstanding', label: '12. Pending Outstanding Report' },
  { key: 'fully-settled-trips', label: '13. Fully Settled Trips Report' },
  { key: 'monthly-expenses', label: '14. Monthly Transportation Expense Report' },
  { key: 'vehicle-wise-trip', label: '15. Vehicle-wise Trip Report' },
  { key: 'payment-mode', label: '16. Payment Mode Report' },
];

export const ReportsPage = () => {
  const [reportKey, setReportKey] = useState('trip-register');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [transportPerson, setTransportPerson] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [tripStatus, setTripStatus] = useState('');
  const [paymentMode, setPaymentMode] = useState('');

  const [persons, setPersons] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      transportPersonApi.list({ all: 'true' }),
      vehicleApi.list({ all: 'true' }),
    ])
      .then(([pRes, vRes]) => {
        setPersons(pRes.data || []);
        setVehicles(vRes.data || []);
      })
      .catch(() => {});
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await reportApi.generate(reportKey, {
        startDate,
        endDate,
        transportPerson,
        vehicle,
        tripStatus,
        paymentMode,
      });
      setReportData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to generate report'));
    } finally {
      setLoading(false);
    }
  }, [reportKey, startDate, endDate, transportPerson, vehicle, tripStatus, paymentMode]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const resetFilters = () => {
    setStartDate('');
    setEndDate('');
    setTransportPerson('');
    setVehicle('');
    setTripStatus('');
    setPaymentMode('');
  };

  const buildExport = () => ({
    title: reportData?.title || reportKey,
    subtitle: `TransVance ERP Report • Records: ${reportData?.rows?.length || 0}`,
    filename: `TransVance_${reportKey}`,
    columns: reportData?.columns || [],
    rows: reportData?.rows || [],
  });

  return (
    <Box>
      <div className="tv-page-header">
        <Box>
          <Typography variant="h5" fontWeight={800}>
            Operational & Financial Reports (16 Reports)
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Live MongoDB reports with multi-filters and Excel, PDF, and Print exports
          </Typography>
        </Box>

        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            startIcon={<DownloadRoundedIcon />}
            disabled={!reportData || reportData.rows.length === 0}
            onClick={() => exportToExcel(buildExport())}
          >
            Export Excel
          </Button>
          <Button
            variant="outlined"
            color="error"
            startIcon={<PictureAsPdfRoundedIcon />}
            disabled={!reportData || reportData.rows.length === 0}
            onClick={() => exportToPDF(buildExport())}
          >
            Export PDF
          </Button>
          <Button
            variant="contained"
            startIcon={<PrintRoundedIcon />}
            disabled={!reportData || reportData.rows.length === 0}
            onClick={() => printTabularReport(buildExport())}
          >
            Print
          </Button>
        </Stack>
      </div>

      {/* Report Selector & Filters */}
      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ p: 2.5 }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: '1.6fr 1fr 1fr 1fr' },
              gap: 1.5,
              mb: 1.5,
            }}
          >
            <TextField
              select
              size="small"
              label="Select Report *"
              value={reportKey}
              onChange={(e) => setReportKey(e.target.value)}
            >
              {REPORT_CATALOG.map((r) => (
                <MenuItem key={r.key} value={r.key}>
                  {r.label}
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
            />
            <TextField
              type="date"
              size="small"
              label="To Date"
              InputLabelProps={{ shrink: true }}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
            <TextField
              select
              size="small"
              label="Transport Person"
              value={transportPerson}
              onChange={(e) => setTransportPerson(e.target.value)}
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
              label="Vehicle"
              value={vehicle}
              onChange={(e) => setVehicle(e.target.value)}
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
              label="Trip Status"
              value={tripStatus}
              onChange={(e) => setTripStatus(e.target.value)}
            >
              <MenuItem value="">All Trip Statuses</MenuItem>
              {['Draft', 'Assigned', 'In Transit', 'Delivered', 'Completed', 'Cancelled'].map((s) => (
                <MenuItem key={s} value={s}>
                  {s}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              select
              size="small"
              label="Payment Mode"
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
            >
              <MenuItem value="">All Payment Modes</MenuItem>
              {['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other'].map((m) => (
                <MenuItem key={m} value={m}>
                  {m}
                </MenuItem>
              ))}
            </TextField>

            <Button
              variant="outlined"
              startIcon={<FilterAltOffRoundedIcon />}
              onClick={resetFilters}
            >
              Reset Filters
            </Button>
          </Box>
        </CardContent>
      </Card>

      {error && <ErrorBanner message={error} onRetry={loadReport} />}

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          {reportData && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 2 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                {reportData.title}
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {Object.entries(reportData.totals || {}).map(([k, v]) => (
                  <Chip
                    key={k}
                    size="small"
                    variant="outlined"
                    color="primary"
                    label={`${k}: ${
                      k.toLowerCase().includes('fare') ||
                      k.toLowerCase().includes('amount') ||
                      k.toLowerCase().includes('outstanding') ||
                      k.toLowerCase().includes('unallocated') ||
                      k.toLowerCase().includes('completed') ||
                      k.toLowerCase().includes('outflow') ||
                      k.toLowerCase().includes('paid') ||
                      k.toLowerCase().includes('balance')
                        ? formatINR(v)
                        : v
                    }`}
                  />
                ))}
              </Stack>
            </Box>
          )}

          {loading ? (
            <TableSkeleton rows={7} columns={6} />
          ) : !reportData || reportData.rows.length === 0 ? (
            <EmptyState title="No data matched this report configuration" />
          ) : (
            <TableContainer sx={{ maxHeight: 540 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    {reportData.columns.map((col) => (
                      <TableCell key={col}>{col}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {reportData.rows.map((row, idx) => (
                    <TableRow key={idx} hover>
                      {reportData.columns.map((col) => (
                        <TableCell
                          key={col}
                          className={typeof row[col] === 'number' ? 'tv-mono' : undefined}
                        >
                          {col.includes('(₹)') && typeof row[col] === 'number'
                            ? formatINR(row[col])
                            : String(row[col] ?? '—')}
                        </TableCell>
                      ))}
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
