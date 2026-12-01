import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import { useNavigate } from 'react-router-dom';
import { formatDateIST, formatINR, getStatusChipColor } from '../../utils/formatters';
import { DemoBadge, EmptyState, TableSkeleton } from '../common/StateFeedback';

const SectionTableCard = ({ title, subtitle, actionPath, actionLabel = 'Open Module', loading, empty, children }) => {
  const navigate = useNavigate();

  return (
    <Card sx={{ mb: 2.5 }}>
      <CardContent sx={{ p: 2.5 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 2 }}>
          <Box>
            <Typography variant="subtitle1" fontWeight={700}>
              {title}
            </Typography>
            {subtitle && (
              <Typography variant="caption" color="text.secondary">
                {subtitle}
              </Typography>
            )}
          </Box>
          {actionPath && (
            <Button
              size="small"
              endIcon={<ArrowForwardRoundedIcon />}
              onClick={() => navigate(actionPath)}
            >
              {actionLabel}
            </Button>
          )}
        </Box>

        {loading ? (
          <TableSkeleton rows={4} columns={5} />
        ) : empty ? (
          <EmptyState />
        ) : (
          <TableContainer>{children}</TableContainer>
        )}
      </CardContent>
    </Card>
  );
};

export const DashboardTables = ({ activity, loading }) => {
  const recentTrips = activity?.recentTrips || [];
  const recentPayments = activity?.recentPayments || [];
  const pendingSettlements = activity?.pendingSettlements || [];
  const latestAdvances = activity?.latestAdvances || [];
  const recentPersons = activity?.recentPersons || [];

  return (
    <Box>
      {/* 1. Recent Trips */}
      <SectionTableCard
        title="Recent Trips"
        subtitle="Latest goods transportation trips with manually negotiated fares"
        actionPath="/trips"
        loading={loading}
        empty={recentTrips.length === 0}
      >
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Trip ID</TableCell>
              <TableCell>Date</TableCell>
              <TableCell>Transport Person</TableCell>
              <TableCell>Vehicle</TableCell>
              <TableCell>Route</TableCell>
              <TableCell align="right">Approved Fare</TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {recentTrips.map((t) => (
              <TableRow key={t._id} hover>
                <TableCell sx={{ fontWeight: 700 }}>
                  {t.tripId}
                  {t.isDemo && <DemoBadge />}
                </TableCell>
                <TableCell>{formatDateIST(t.tripDate)}</TableCell>
                <TableCell>{t.transportPerson?.personName || '—'}</TableCell>
                <TableCell>{t.vehicle?.vehicleNumber || '—'}</TableCell>
                <TableCell>
                  {t.loadingLocation} → {t.unloadingLocation}
                </TableCell>
                <TableCell align="right" className="tv-mono" sx={{ fontWeight: 600 }}>
                  {formatINR(t.finalApprovedFare)}
                </TableCell>
                <TableCell>
                  <Chip label={t.status} size="small" color={getStatusChipColor(t.status)} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </SectionTableCard>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2.5 }}>
        {/* 2. Pending Settlements */}
        <SectionTableCard
          title="Pending Settlements"
          subtitle="Trip Outstanding = Final Approved Fare − Allocated Advances − Final Payments"
          actionPath="/settlements"
          loading={loading}
          empty={pendingSettlements.length === 0}
        >
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Trip ID</TableCell>
                <TableCell>Person</TableCell>
                <TableCell align="right">Approved</TableCell>
                <TableCell align="right">Paid + Adv</TableCell>
                <TableCell align="right">Outstanding</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pendingSettlements.map((s) => (
                <TableRow key={s._id} hover>
                  <TableCell sx={{ fontWeight: 700 }}>{s.tripId}</TableCell>
                  <TableCell>{s.transportPerson?.personName || '—'}</TableCell>
                  <TableCell align="right" className="tv-mono">
                    {formatINR(s.approvedFare)}
                  </TableCell>
                  <TableCell align="right" className="tv-mono">
                    {formatINR(s.allocatedAdvances + s.finalPayments)}
                  </TableCell>
                  <TableCell align="right" className="tv-mono" sx={{ fontWeight: 700, color: 'warning.main' }}>
                    {formatINR(s.outstanding)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SectionTableCard>

        {/* 3. Recent Payments */}
        <SectionTableCard
          title="Recent Final Payments"
          subtitle="Latest trip settlement disbursements"
          actionPath="/payments"
          loading={loading}
          empty={recentPayments.length === 0}
        >
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Payment ID</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Person</TableCell>
                <TableCell>Trip</TableCell>
                <TableCell>Mode</TableCell>
                <TableCell align="right">Amount</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {recentPayments.map((p) => (
                <TableRow key={p._id} hover>
                  <TableCell sx={{ fontWeight: 700 }}>{p.paymentId}</TableCell>
                  <TableCell>{formatDateIST(p.paymentDate)}</TableCell>
                  <TableCell>{p.transportPerson?.personName || '—'}</TableCell>
                  <TableCell>{p.trip?.tripId || '—'}</TableCell>
                  <TableCell>
                    <Chip label={p.paymentMode} size="small" variant="outlined" />
                  </TableCell>
                  <TableCell align="right" className="tv-mono" sx={{ fontWeight: 700, color: 'success.main' }}>
                    {formatINR(p.amount)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SectionTableCard>

        {/* 4. Latest Advances */}
        <SectionTableCard
          title="Latest Advances"
          subtitle="Trip-linked & unallocated general advances"
          actionPath="/advances"
          loading={loading}
          empty={latestAdvances.length === 0}
        >
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Advance ID</TableCell>
                <TableCell>Person</TableCell>
                <TableCell>Type</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell align="right">Unallocated</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {latestAdvances.map((a) => (
                <TableRow key={a._id} hover>
                  <TableCell sx={{ fontWeight: 700 }}>{a.advanceId}</TableCell>
                  <TableCell>{a.transportPerson?.personName || '—'}</TableCell>
                  <TableCell>
                    <Chip
                      label={a.advanceType}
                      size="small"
                      color={a.advanceType === 'General' ? 'warning' : 'info'}
                      variant="outlined"
                    />
                  </TableCell>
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
        </SectionTableCard>

        {/* 5. Recently Added Transport Persons */}
        <SectionTableCard
          title="Recently Added Transport Persons"
          subtitle="Registered vehicle owners & fleet operators"
          actionPath="/transport-persons"
          loading={loading}
          empty={recentPersons.length === 0}
        >
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Person ID</TableCell>
                <TableCell>Name / Company</TableCell>
                <TableCell>Mobile</TableCell>
                <TableCell>City</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {recentPersons.map((tp) => (
                <TableRow key={tp._id} hover>
                  <TableCell sx={{ fontWeight: 700 }}>{tp.personId}</TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>
                      {tp.personName}
                    </Typography>
                    {tp.companyName && (
                      <Typography variant="caption" color="text.secondary">
                        {tp.companyName}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell className="tv-mono">{tp.mobile}</TableCell>
                  <TableCell>{tp.city || '—'}</TableCell>
                  <TableCell>
                    <Chip label={tp.status} size="small" color={getStatusChipColor(tp.status)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SectionTableCard>
      </Box>
    </Box>
  );
};
