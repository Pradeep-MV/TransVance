import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import RouteRoundedIcon from '@mui/icons-material/RouteRounded';
import DirectionsTransitRoundedIcon from '@mui/icons-material/DirectionsTransitRounded';
import TaskAltRoundedIcon from '@mui/icons-material/TaskAltRounded';
import CurrencyRupeeRoundedIcon from '@mui/icons-material/CurrencyRupeeRounded';
import AccountBalanceWalletRoundedIcon from '@mui/icons-material/AccountBalanceWalletRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import HourglassBottomRoundedIcon from '@mui/icons-material/HourglassBottomRounded';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import FilterAltOffRoundedIcon from '@mui/icons-material/FilterAltOffRounded';
import dayjs from 'dayjs';
import { dashboardApi, extractErrorMessage } from '../../services/api';
import { formatINR } from '../../utils/formatters';
import { ErrorBanner } from '../../components/common/StateFeedback';
import { DashboardCharts } from '../../components/charts/DashboardCharts';
import { DashboardTables } from '../../components/tables/DashboardTables';
import '../../styles/pages/dashboard.css';

const KpiCard = ({ title, value, subtitle, icon, color = '#0F294A', loading }) => (
  <Card className="tv-kpi-card">
    <CardContent sx={{ p: '0 !important' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
        <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase' }}>
          {title}
        </Typography>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: `${color}15`,
            color,
          }}
        >
          {icon}
        </Box>
      </Box>
      {loading ? (
        <Skeleton variant="text" width="75%" height={36} />
      ) : (
        <Typography variant="h5" fontWeight={800} className="tv-mono" sx={{ mb: 0.4 }}>
          {value}
        </Typography>
      )}
      {loading ? (
        <Skeleton variant="text" width="55%" />
      ) : (
        <Typography variant="caption" color="text.secondary">
          {subtitle}
        </Typography>
      )}
    </CardContent>
  </Card>
);

export const DashboardPage = () => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [preset, setPreset] = useState('all');

  const [summary, setSummary] = useState(null);
  const [charts, setCharts] = useState(null);
  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (sDate, eDate) => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (sDate) params.startDate = sDate;
      if (eDate) params.endDate = eDate;

      const [sumRes, chartRes, actRes] = await Promise.all([
        dashboardApi.getSummary(params),
        dashboardApi.getCharts(params),
        dashboardApi.getRecentActivity(params),
      ]);

      setSummary(sumRes.data);
      setCharts(chartRes.data);
      setActivity(actRes.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard data from MongoDB.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(startDate, endDate);
  }, [loadDashboard, startDate, endDate]);

  const applyPreset = (key) => {
    setPreset(key);
    const today = dayjs();
    if (key === 'all') {
      setStartDate('');
      setEndDate('');
    } else if (key === 'month') {
      setStartDate(today.startOf('month').format('YYYY-MM-DD'));
      setEndDate(today.endOf('month').format('YYYY-MM-DD'));
    } else if (key === '3m') {
      setStartDate(today.subtract(3, 'month').startOf('day').format('YYYY-MM-DD'));
      setEndDate(today.format('YYYY-MM-DD'));
    } else if (key === '6m') {
      setStartDate(today.subtract(6, 'month').startOf('day').format('YYYY-MM-DD'));
      setEndDate(today.format('YYYY-MM-DD'));
    }
  };

  const handleResetFilters = () => {
    setPreset('all');
    setStartDate('');
    setEndDate('');
  };

  const kpis = [
    {
      title: 'Total Transport Persons',
      value: summary?.totalTransportPersons ?? 0,
      subtitle: `${summary?.activeTransportPersons ?? 0} active partners`,
      icon: <GroupsRoundedIcon fontSize="small" />,
      color: '#0F294A',
    },
    {
      title: 'Total Vehicles',
      value: summary?.totalVehicles ?? 0,
      subtitle: `${summary?.activeVehicles ?? 0} active fleet units`,
      icon: <LocalShippingRoundedIcon fontSize="small" />,
      color: '#1D4ED8',
    },
    {
      title: 'Total Trips',
      value: summary?.totalTrips ?? 0,
      subtitle: `${summary?.cancelledTrips ?? 0} cancelled trips`,
      icon: <RouteRoundedIcon fontSize="small" />,
      color: '#0D9488',
    },
    {
      title: 'Active Trips',
      value: summary?.activeTrips ?? 0,
      subtitle: 'Draft / Assigned / In Transit / Delivered',
      icon: <DirectionsTransitRoundedIcon fontSize="small" />,
      color: '#D97706',
    },
    {
      title: 'Completed Trips',
      value: summary?.completedTrips ?? 0,
      subtitle: 'Closed & verified trips',
      icon: <TaskAltRoundedIcon fontSize="small" />,
      color: '#16A34A',
    },
    {
      title: 'Total Agreed Fare',
      value: formatINR(summary?.totalAgreedFare),
      subtitle: 'Manually negotiated trip fares',
      icon: <CurrencyRupeeRoundedIcon fontSize="small" />,
      color: '#0F294A',
    },
    {
      title: 'Total Advances',
      value: formatINR(summary?.totalAdvances),
      subtitle: `${formatINR(summary?.unallocatedGeneralAdvances)} unallocated general`,
      icon: <AccountBalanceWalletRoundedIcon fontSize="small" />,
      color: '#D97706',
    },
    {
      title: 'Total Final Payments',
      value: formatINR(summary?.totalFinalPayments),
      subtitle: 'Completed final disbursements',
      icon: <PaymentsRoundedIcon fontSize="small" />,
      color: '#16A34A',
    },
    {
      title: 'Pending Outstanding',
      value: formatINR(summary?.pendingOutstanding),
      subtitle: `${summary?.pendingSettlementTrips ?? 0} trips awaiting settlement`,
      icon: <HourglassBottomRoundedIcon fontSize="small" />,
      color: '#DC2626',
    },
    {
      title: 'Monthly Transport Expense',
      value: formatINR(summary?.monthlyTransportationExpenses),
      subtitle: `Current month (${summary?.currentMonthLabel || 'IST'})`,
      icon: <CalendarMonthRoundedIcon fontSize="small" />,
      color: '#1D4ED8',
    },
  ];

  return (
    <Box>
      {/* Page Header & Date Filters */}
      <div className="tv-page-header">
        <Box>
          <Typography variant="h5" fontWeight={800}>
            Operations & Financial Dashboard
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Live MongoDB metrics • Indian Rupee (₹) • IST (Asia/Kolkata)
          </Typography>
        </Box>

        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
          <Chip
            label="All Time"
            clickable
            color={preset === 'all' ? 'primary' : 'default'}
            onClick={() => applyPreset('all')}
          />
          <Chip
            label="This Month"
            clickable
            color={preset === 'month' ? 'primary' : 'default'}
            onClick={() => applyPreset('month')}
          />
          <Chip
            label="Last 3 Months"
            clickable
            color={preset === '3m' ? 'primary' : 'default'}
            onClick={() => applyPreset('3m')}
          />
          <Chip
            label="Last 6 Months"
            clickable
            color={preset === '6m' ? 'primary' : 'default'}
            onClick={() => applyPreset('6m')}
          />
          <TextField
            type="date"
            size="small"
            label="From"
            InputLabelProps={{ shrink: true }}
            value={startDate}
            onChange={(e) => {
              setPreset('custom');
              setStartDate(e.target.value);
            }}
            sx={{ width: 148 }}
          />
          <TextField
            type="date"
            size="small"
            label="To"
            InputLabelProps={{ shrink: true }}
            value={endDate}
            onChange={(e) => {
              setPreset('custom');
              setEndDate(e.target.value);
            }}
            sx={{ width: 148 }}
          />
          {(startDate || endDate) && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<FilterAltOffRoundedIcon />}
              onClick={handleResetFilters}
            >
              Reset
            </Button>
          )}
          <Button
            size="small"
            variant="contained"
            startIcon={<RefreshRoundedIcon />}
            onClick={() => loadDashboard(startDate, endDate)}
            disabled={loading}
          >
            Refresh
          </Button>
        </Stack>
      </div>

      <Alert severity="info" sx={{ mb: 2.5, borderRadius: 2.5 }}>
        <strong>Demo Dataset Notice:</strong> Sample records tagged with <code>DEMO</code> are seeded in
        MongoDB for Phase 1 verification. All negotiated fares are manually entered — route distance never
        auto-calculates trip fares.
      </Alert>

      {error && <ErrorBanner message={error} onRetry={() => loadDashboard(startDate, endDate)} />}

      {/* 10 Summary Cards */}
      <div className="tv-kpi-grid">
        {kpis.map((item) => (
          <KpiCard key={item.title} {...item} loading={loading} />
        ))}
      </div>

      {/* 5 Recharts Analytics Visualizations */}
      <DashboardCharts charts={charts} loading={loading} />

      {/* 5 Operational & Financial Tables */}
      <DashboardTables activity={activity} loading={loading} />
    </Box>
  );
};
