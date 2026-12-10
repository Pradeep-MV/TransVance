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
import PendingActionsRoundedIcon from '@mui/icons-material/PendingActionsRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import FilterAltOffRoundedIcon from '@mui/icons-material/FilterAltOffRounded';
import AddRoadRoundedIcon from '@mui/icons-material/AddRoadRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import { dashboardApi, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatINR } from '../../utils/formatters';
import { ErrorBanner } from '../../components/common/StateFeedback';
import { DashboardCharts } from '../../components/charts/DashboardCharts';
import { DashboardTables } from '../../components/tables/DashboardTables';
import { IsometricCubeBadge } from '../../components/common/IsometricFreightArt';
import '../../styles/pages/dashboard.css';

const KpiCard = ({ title, value, subtitle, icon, color = '#0A192F', featured = false, loading }) => (
  <Card
    className="tv-kpi-card"
    sx={{
      position: 'relative',
      overflow: 'hidden',
      ...(featured
        ? {
            background:
              color === '#2563EB'
                ? 'linear-gradient(135deg, #1D4ED8 0%, #0284C7 100%)'
                : 'linear-gradient(135deg, #061124 0%, #0F294A 100%)',
            color: '#FFFFFF',
            borderColor: 'transparent',
            boxShadow: '0 12px 28px rgba(10, 25, 47, 0.2)',
          }
        : {
            borderLeft: `3.5px solid ${color}`,
          }),
    }}
  >
    <CardContent sx={{ p: '0 !important' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.4 }}>
        <Typography
          variant="caption"
          fontWeight={700}
          sx={{
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: featured ? 'rgba(255,255,255,0.78)' : 'text.secondary',
          }}
        >
          {title}
        </Typography>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 2.2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: featured ? 'rgba(255,255,255,0.14)' : `${color}15`,
            color: featured ? '#7DD3FC' : color,
          }}
        >
          {icon}
        </Box>
      </Box>
      {loading ? (
        <Skeleton variant="text" width="75%" height={36} sx={featured ? { bgcolor: 'rgba(255,255,255,0.18)' } : undefined} />
      ) : (
        <Typography variant="h5" fontWeight={800} className="tv-mono" sx={{ mb: 0.4 }}>
          {value}
        </Typography>
      )}
      {loading ? (
        <Skeleton variant="text" width="55%" sx={featured ? { bgcolor: 'rgba(255,255,255,0.14)' } : undefined} />
      ) : (
        <Typography variant="caption" sx={{ color: featured ? '#CBD5E1' : 'text.secondary' }}>
          {subtitle}
        </Typography>
      )}
    </CardContent>
  </Card>
);

export const DashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const role = user?.role || 'Admin';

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

  const invCounts = summary?.invoiceCounts || { total: 0, unpaid: 0, partiallyPaid: 0, paid: 0 };

  const adminKpis = [
    {
      title: 'Total Agreed Fare',
      value: formatINR(summary?.totalAgreedFare),
      subtitle: 'Manually negotiated trip fares',
      icon: <CurrencyRupeeRoundedIcon fontSize="small" />,
      color: '#0A192F',
      featured: true,
    },
    {
      title: 'Pending Outstanding',
      value: formatINR(summary?.pendingOutstanding),
      subtitle: `${summary?.pendingSettlementTrips ?? 0} trips awaiting settlement`,
      icon: <HourglassBottomRoundedIcon fontSize="small" />,
      color: '#2563EB',
      featured: true,
    },
    {
      title: 'Company Trips',
      value: summary?.totalTrips ?? 0,
      subtitle: `${summary?.activeTrips ?? 0} active • ${summary?.completedTrips ?? 0} completed`,
      icon: <RouteRoundedIcon fontSize="small" />,
      color: '#0284C7',
    },
    {
      title: 'Pending Fare Approvals',
      value: summary?.pendingFareApprovals ?? 0,
      subtitle: 'Proposed manual fares awaiting approval',
      icon: <PendingActionsRoundedIcon fontSize="small" />,
      color: '#D97706',
    },
    {
      title: 'Trip Invoices',
      value: invCounts.total,
      subtitle: `${invCounts.paid} paid • ${invCounts.unpaid + invCounts.partiallyPaid} open`,
      icon: <DescriptionRoundedIcon fontSize="small" />,
      color: '#1D4ED8',
    },
    {
      title: 'Transport Persons',
      value: summary?.totalTransportPersons ?? 0,
      subtitle: `${summary?.activeTransportPersons ?? 0} active partners`,
      icon: <GroupsRoundedIcon fontSize="small" />,
      color: '#0A192F',
    },
    {
      title: 'Fleet Vehicles',
      value: summary?.totalVehicles ?? 0,
      subtitle: `${summary?.activeVehicles ?? 0} active units`,
      icon: <LocalShippingRoundedIcon fontSize="small" />,
      color: '#2563EB',
    },
    {
      title: 'Total Advances',
      value: formatINR(summary?.totalAdvances),
      subtitle: `${formatINR(summary?.unallocatedGeneralAdvances)} unallocated general`,
      icon: <AccountBalanceWalletRoundedIcon fontSize="small" />,
      color: '#D97706',
    },
    {
      title: 'Final Payments',
      value: formatINR(summary?.totalFinalPayments),
      subtitle: 'Completed final disbursements',
      icon: <PaymentsRoundedIcon fontSize="small" />,
      color: '#16A34A',
    },
    {
      title: 'Monthly Transport Expense',
      value: formatINR(summary?.monthlyTransportationExpenses),
      subtitle: `Current month (${summary?.currentMonthLabel || 'IST'})`,
      icon: <CalendarMonthRoundedIcon fontSize="small" />,
      color: '#2563EB',
    },
  ];

  const operationsKpis = [
    {
      title: 'My Created Trips',
      value: summary?.totalTrips ?? 0,
      subtitle: `${summary?.cancelledTrips ?? 0} cancelled • scoped to your ID`,
      icon: <RouteRoundedIcon fontSize="small" />,
      color: '#0A192F',
      featured: true,
    },
    {
      title: 'Trips In Transit',
      value: summary?.inTransitTrips ?? 0,
      subtitle: `${summary?.activeTrips ?? 0} total active dispatches`,
      icon: <DirectionsTransitRoundedIcon fontSize="small" />,
      color: '#2563EB',
      featured: true,
    },
    {
      title: 'Completed Trips',
      value: summary?.completedTrips ?? 0,
      subtitle: `${summary?.draftTrips ?? 0} in Draft stage`,
      icon: <TaskAltRoundedIcon fontSize="small" />,
      color: '#16A34A',
    },
    {
      title: 'Awaiting Fare Approval',
      value: summary?.pendingFareApprovals ?? 0,
      subtitle: 'Manual fares pending Admin review',
      icon: <PendingActionsRoundedIcon fontSize="small" />,
      color: '#D97706',
    },
    {
      title: 'My Trips Invoice Count',
      value: invCounts.total,
      subtitle: `${invCounts.paid} settled • ${invCounts.unpaid + invCounts.partiallyPaid} pending`,
      icon: <DescriptionRoundedIcon fontSize="small" />,
      color: '#0284C7',
    },
    {
      title: 'Active Fleet Partners',
      value: summary?.activeTransportPersons ?? 0,
      subtitle: `${summary?.activeVehicles ?? 0} active vehicles available`,
      icon: <LocalShippingRoundedIcon fontSize="small" />,
      color: '#0A192F',
    },
  ];

  const accountsKpis = [
    {
      title: 'Assigned Agreed Fare',
      value: formatINR(summary?.totalAgreedFare),
      subtitle: `${summary?.totalTrips ?? 0} trips assigned to your ID`,
      icon: <CurrencyRupeeRoundedIcon fontSize="small" />,
      color: '#0A192F',
      featured: true,
    },
    {
      title: 'Assigned Outstanding',
      value: formatINR(summary?.pendingOutstanding),
      subtitle: `${summary?.pendingSettlementTrips ?? 0} assigned trips pending`,
      icon: <HourglassBottomRoundedIcon fontSize="small" />,
      color: '#2563EB',
      featured: true,
    },
    {
      title: 'Assigned Invoices',
      value: invCounts.total,
      subtitle: `${invCounts.unpaid} Unpaid • ${invCounts.partiallyPaid} Partial • ${invCounts.paid} Paid`,
      icon: <DescriptionRoundedIcon fontSize="small" />,
      color: '#2563EB',
    },
    {
      title: 'Advances Recorded',
      value: formatINR(summary?.totalAdvances),
      subtitle: `${formatINR(summary?.unallocatedGeneralAdvances)} unallocated general`,
      icon: <AccountBalanceWalletRoundedIcon fontSize="small" />,
      color: '#D97706',
    },
    {
      title: 'Final Payments Paid',
      value: formatINR(summary?.totalFinalPayments),
      subtitle: 'On your assigned trips',
      icon: <PaymentsRoundedIcon fontSize="small" />,
      color: '#16A34A',
    },
    {
      title: 'Assigned Trips',
      value: summary?.totalTrips ?? 0,
      subtitle: `${summary?.completedTrips ?? 0} completed • ${summary?.activeTrips ?? 0} active`,
      icon: <RouteRoundedIcon fontSize="small" />,
      color: '#0284C7',
    },
  ];

  const kpis =
    role === 'Operations' ? operationsKpis : role === 'Accounts' ? accountsKpis : adminKpis;

  const roleHeaderConfig = {
    Admin: {
      title: 'Executive Logistics Command',
      subtitle: 'Full company oversight across trips, invoices, fare approvals, settlements, and Accounts assignments',
      badge: 'ADMIN COMMAND CENTER',
      spotlightLabel: 'THIS MONTH FREIGHT SPEND',
      spotlightValue: formatINR(summary?.monthlyTransportationExpenses),
      spotlightMeta: `${invCounts.paid} / ${invCounts.total} Invoices Settled`,
    },
    Operations: {
      title: 'Operations Dispatch Desk',
      subtitle: `Scoped strictly to trips created by ${user?.name} — route insights, vehicle compliance & manual fares`,
      badge: 'OPERATIONS WORKSPACE',
      spotlightLabel: 'MY ACTIVE DISPATCHES',
      spotlightValue: `${summary?.activeTrips ?? 0} Trips`,
      spotlightMeta: `${summary?.pendingFareApprovals ?? 0} awaiting Admin fare approval`,
    },
    Accounts: {
      title: 'Accounts & Settlement Desk',
      subtitle: `Scoped strictly to trips and invoices assigned to ${user?.name} — advances, payments & PDF exports`,
      badge: 'ACCOUNTS WORKSPACE',
      spotlightLabel: 'ASSIGNED PENDING BALANCE',
      spotlightValue: formatINR(summary?.pendingOutstanding),
      spotlightMeta: `${invCounts.unpaid + invCounts.partiallyPaid} open invoices assigned`,
    },
  }[role] || {
    title: 'TransVance Command',
    subtitle: 'Live MongoDB metrics • IST',
    badge: role.toUpperCase(),
    spotlightLabel: 'LIVE STATUS',
    spotlightValue: 'Active',
    spotlightMeta: 'IST',
  };

  return (
    <Box>
      {/* Asymmetric Navy Telemetry Banner */}
      <Box
        sx={{
          p: { xs: 2.5, md: 3.2 },
          mb: 2.5,
          borderRadius: 4,
          position: 'relative',
          overflow: 'hidden',
          background:
            'radial-gradient(circle at 85% 20%, rgba(56, 189, 248, 0.22), transparent 45%), linear-gradient(130deg, #050E1E 0%, #0A192F 58%, #15386B 100%)',
          color: '#FFFFFF',
          boxShadow: '0 16px 36px rgba(6, 17, 36, 0.2)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '1.5fr 0.75fr' },
            gap: 2.5,
            alignItems: 'center',
          }}
        >
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.2 }}>
              <Chip
                label={roleHeaderConfig.badge}
                size="small"
                sx={{
                  bgcolor: 'rgba(56, 189, 248, 0.18)',
                  border: '1px solid rgba(56, 189, 248, 0.35)',
                  color: '#7DD3FC',
                  fontWeight: 800,
                  fontSize: '0.68rem',
                  letterSpacing: '0.07em',
                }}
              />
              <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>
                {dayjs().format('DD MMM YYYY')} • IST
              </Typography>
            </Stack>
            <Typography variant="h4" fontWeight={800} sx={{ color: '#FFFFFF', mb: 0.6 }}>
              {roleHeaderConfig.title}
            </Typography>
            <Typography variant="body2" sx={{ color: '#CBD5E1', maxWidth: 660, mb: 2.2 }}>
              {roleHeaderConfig.subtitle}
            </Typography>

            <Stack direction="row" spacing={1.2} flexWrap="wrap" useFlexGap>
              {role !== 'Accounts' && (
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<AddRoadRoundedIcon />}
                  onClick={() => navigate('/trips')}
                  sx={{ bgcolor: '#2563EB', background: '#2563EB', '&:hover': { bgcolor: '#1D4ED8' } }}
                >
                  Manage Trips
                </Button>
              )}
              <Button
                variant="outlined"
                size="small"
                startIcon={<DescriptionRoundedIcon />}
                onClick={() => navigate('/invoices')}
                sx={{
                  color: '#FFFFFF',
                  borderColor: 'rgba(255,255,255,0.28)',
                  bgcolor: 'rgba(255,255,255,0.06)',
                  '&:hover': { borderColor: '#38BDF8', bgcolor: 'rgba(56,189,248,0.12)' },
                }}
              >
                Trip Invoices
              </Button>
              {role !== 'Operations' && (
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<ReceiptLongRoundedIcon />}
                  onClick={() => navigate('/settlements')}
                  sx={{
                    color: '#FFFFFF',
                    borderColor: 'rgba(255,255,255,0.28)',
                    bgcolor: 'rgba(255,255,255,0.06)',
                    '&:hover': { borderColor: '#38BDF8', bgcolor: 'rgba(56,189,248,0.12)' },
                  }}
                >
                  Settlements
                </Button>
              )}
            </Stack>
          </Box>

          {/* 3D Glass Telemetry Spotlight */}
          <Box
            sx={{
              p: 2.2,
              borderRadius: 3.5,
              bgcolor: 'rgba(255, 255, 255, 0.07)',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              boxShadow: '0 8px 0 rgba(4, 12, 28, 0.55), 0 18px 34px rgba(0, 0, 0, 0.35)',
              backdropFilter: 'blur(12px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
            }}
          >
            <Box>
              <Typography
                variant="caption"
                sx={{ color: '#7DD3FC', fontWeight: 700, letterSpacing: '0.08em', display: 'block' }}
              >
                {roleHeaderConfig.spotlightLabel}
              </Typography>
              <Typography variant="h4" fontWeight={800} className="tv-mono" sx={{ color: '#FFFFFF', my: 0.6 }}>
                {loading ? '...' : roleHeaderConfig.spotlightValue}
              </Typography>
              <Typography variant="caption" sx={{ color: '#CBD5E1', display: 'block' }}>
                {roleHeaderConfig.spotlightMeta}
              </Typography>
            </Box>
            <IsometricCubeBadge />
          </Box>
        </Box>
      </Box>

      {/* Segmented Date Filter Pill Bar */}
      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ py: '12px !important', px: 2 }}>
          <Stack
            direction="row"
            spacing={1.5}
            flexWrap="wrap"
            useFlexGap
            alignItems="center"
            justifyContent="space-between"
          >
            <Stack
              direction="row"
              spacing={0.5}
              sx={{
                p: 0.5,
                borderRadius: 2.5,
                bgcolor: 'action.hover',
              }}
            >
              {[
                { key: 'all', label: 'All Time' },
                { key: 'month', label: 'This Month' },
                { key: '3m', label: 'Last 3M' },
                { key: '6m', label: 'Last 6M' },
              ].map((opt) => (
                <Button
                  key={opt.key}
                  size="small"
                  onClick={() => applyPreset(opt.key)}
                  variant={preset === opt.key ? 'contained' : 'text'}
                  sx={{
                    minWidth: 74,
                    py: 0.5,
                    px: 1.4,
                    borderRadius: 2,
                    fontSize: '0.78rem',
                    ...(preset !== opt.key ? { color: 'text.secondary' } : {}),
                  }}
                >
                  {opt.label}
                </Button>
              ))}
            </Stack>

            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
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
                sx={{ width: 146 }}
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
                sx={{ width: 146 }}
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
          </Stack>
        </CardContent>
      </Card>

      <Alert severity="info" sx={{ mb: 2.5, borderRadius: 3 }}>
        <strong>{role} Scope Active:</strong>{' '}
        {role === 'Admin'
          ? 'Viewing company-wide MongoDB metrics across all Operations & Accounts staff.'
          : role === 'Operations'
            ? 'Viewing only trips and invoices created by your Operations user account.'
            : 'Viewing only trips, invoices, and financial settlements assigned to your Accounts user ID.'}{' '}
        Negotiated fares are always entered manually and never calculated from distance.
      </Alert>

      {error && <ErrorBanner message={error} onRetry={() => loadDashboard(startDate, endDate)} />}

      {/* Role-Specific KPI Cards */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, minmax(0, 1fr))',
            lg: role === 'Admin' ? 'repeat(5, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))',
          },
          gap: 2,
          mb: 3,
        }}
      >
        {kpis.map((item) => (
          <KpiCard key={item.title} {...item} loading={loading} />
        ))}
      </Box>

      {/* Recharts Analytics */}
      <DashboardCharts charts={charts} loading={loading} />

      {/* Operational & Financial Tables */}
      <DashboardTables activity={activity} loading={loading} />
    </Box>
  );
};
