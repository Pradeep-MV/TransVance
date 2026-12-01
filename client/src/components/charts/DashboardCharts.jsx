import { Box, Card, CardContent, Chip, Skeleton, Stack, Typography, useTheme } from '@mui/material';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatINR, formatINRCompact } from '../../utils/formatters';
import { EmptyState } from '../common/StateFeedback';

const PIE_COLORS = ['#D97706', '#1D4ED8', '#16A34A', '#DC2626'];

const ChartCard = ({ title, subtitle, loading, empty, children }) => (
  <Card sx={{ height: '100%' }}>
    <CardContent sx={{ p: 2.5 }}>
      <Box sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="caption" color="text.secondary">
            {subtitle}
          </Typography>
        )}
      </Box>
      {loading ? (
        <Skeleton variant="rounded" height={270} />
      ) : empty ? (
        <EmptyState title="No chart data in selected range" subtitle="Try expanding your date filter." />
      ) : (
        <Box sx={{ width: '100%', height: 270 }}>{children}</Box>
      )}
    </CardContent>
  </Card>
);

export const DashboardCharts = ({ charts, loading }) => {
  const theme = useTheme();
  const gridColor = theme.palette.divider;
  const textColor = theme.palette.text.secondary;

  const monthlyExpenses = charts?.monthlyExpenses || [];
  const monthlyTripCount = charts?.monthlyTripCount || [];
  const advancesVsPayments = charts?.advancesVsPayments || [];
  const personWiseExpenses = charts?.personWiseExpenses || [];
  const statusData = (charts?.outstandingAnalysis?.byStatus || []).filter((s) => s.count > 0);
  const topPendingPersons = charts?.outstandingAnalysis?.topPendingPersons || [];

  return (
    <Box sx={{ mb: 3 }}>
      <div className="tv-charts-grid-2">
        {/* 1. Monthly Transportation Expenses */}
        <ChartCard
          title="Monthly Transportation Expenses"
          subtitle="Total manually negotiated & approved trip fares (₹)"
          loading={loading}
          empty={monthlyExpenses.every((m) => m.expenses === 0)}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthlyExpenses} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="month" stroke={textColor} fontSize={12} />
              <YAxis stroke={textColor} fontSize={11} tickFormatter={(v) => formatINRCompact(v)} />
              <Tooltip formatter={(val) => [formatINR(val), 'Expenses']} />
              <Area
                type="monotone"
                dataKey="expenses"
                stroke="#1D4ED8"
                strokeWidth={2.5}
                fill="url(#expenseFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 2. Monthly Trip Count */}
        <ChartCard
          title="Monthly Trip Count"
          subtitle="Completed vs active trips dispatched per month"
          loading={loading}
          empty={monthlyTripCount.every((m) => m.total === 0)}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyTripCount} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="month" stroke={textColor} fontSize={12} />
              <YAxis stroke={textColor} fontSize={12} allowDecimals={false} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="completed" name="Completed" stackId="trips" fill="#16A34A" radius={[0, 0, 0, 0]} />
              <Bar dataKey="active" name="Active / Open" stackId="trips" fill="#0D9488" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 3. Advances vs Final Payments */}
        <ChartCard
          title="Advances vs Final Payments"
          subtitle="Monthly cash outflow comparison (₹)"
          loading={loading}
          empty={advancesVsPayments.every((m) => m.advances === 0 && m.finalPayments === 0)}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={advancesVsPayments} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="month" stroke={textColor} fontSize={12} />
              <YAxis stroke={textColor} fontSize={11} tickFormatter={(v) => formatINRCompact(v)} />
              <Tooltip formatter={(val) => formatINR(val)} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="advances" name="Advances Paid" fill="#D97706" radius={[5, 5, 0, 0]} />
              <Bar dataKey="finalPayments" name="Final Payments" fill="#0F294A" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 4. Person-wise Transportation Expenses */}
        <ChartCard
          title="Person-wise Transportation Expenses"
          subtitle="Top transport partners by agreed trip fare"
          loading={loading}
          empty={personWiseExpenses.length === 0}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={personWiseExpenses}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 24, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis type="number" stroke={textColor} fontSize={11} tickFormatter={(v) => formatINRCompact(v)} />
              <YAxis type="category" dataKey="name" stroke={textColor} fontSize={11} width={110} />
              <Tooltip formatter={(val) => [formatINR(val), 'Agreed Fare']} />
              <Bar dataKey="totalFare" name="Agreed Fare" fill="#0D9488" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* 5. Outstanding Balance Analysis */}
      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle1" fontWeight={700}>
              Outstanding Balance Analysis
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Trip-wise settlement status breakdown (unallocated general advances tracked separately)
            </Typography>
          </Box>

          {loading ? (
            <Skeleton variant="rounded" height={240} />
          ) : statusData.length === 0 ? (
            <EmptyState title="No settlement records available" />
          ) : (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: '1fr 1.2fr' },
                gap: 3,
                alignItems: 'center',
              }}
            >
              <Box sx={{ width: '100%', height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {statusData.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val, name, item) => [
                        `${val} trips (${formatINR(item?.payload?.amount || 0)} pending)`,
                        name,
                      ]}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </Box>

              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
                  Top Transport Persons with Pending Trip Balances
                </Typography>
                {topPendingPersons.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    All non-cancelled trips are fully settled.
                  </Typography>
                ) : (
                  <Stack spacing={1.2}>
                    {topPendingPersons.map((p) => (
                      <Box
                        key={p.personId || p.name}
                        sx={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          p: 1.25,
                          borderRadius: 2,
                          bgcolor: 'background.default',
                          border: '1px solid',
                          borderColor: 'divider',
                        }}
                      >
                        <Box>
                          <Typography variant="body2" fontWeight={600}>
                            {p.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {p.personId} • {p.tripCount} trips
                          </Typography>
                        </Box>
                        <Chip
                          label={formatINR(p.outstanding)}
                          size="small"
                          color="warning"
                          sx={{ fontWeight: 700 }}
                        />
                      </Box>
                    ))}
                  </Stack>
                )}
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};
