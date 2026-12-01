import { useEffect, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import { useNavigate } from 'react-router-dom';
import { dashboardApi } from '../../services/api';
import { formatINR } from '../../utils/formatters';

export const PhaseModulePage = ({ title, phase, description, rules = [], metricKey }) => {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    dashboardApi
      .getSummary()
      .then((res) => setSummary(res.data))
      .catch(() => {});
  }, []);

  const liveMetricDisplay = () => {
    if (!summary || !metricKey) return null;
    const val = summary[metricKey];
    if (val === undefined) return null;
    if (
      ['totalAgreedFare', 'totalAdvances', 'totalFinalPayments', 'pendingOutstanding'].includes(
        metricKey
      )
    ) {
      return formatINR(val);
    }
    return String(val);
  };

  return (
    <Box>
      <div className="tv-page-header">
        <Box>
          <Stack direction="row" spacing={1.2} alignItems="center" sx={{ mb: 0.5 }}>
            <Typography variant="h5" fontWeight={800}>
              {title}
            </Typography>
            <Chip label={`Scheduled for Phase ${phase}`} color="info" size="small" variant="outlined" />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {description}
          </Typography>
        </Box>

        <Button variant="outlined" startIcon={<ArrowBackRoundedIcon />} onClick={() => navigate('/dashboard')}>
          Back to Dashboard
        </Button>
      </div>

      <Alert severity="info" sx={{ mb: 3, borderRadius: 2.5 }}>
        <strong>Phase 1 Scope Active:</strong> The MongoDB schema, Mongoose collection, and live Dashboard
        aggregations for <strong>{title}</strong> are already active. Full interactive CRUD & workflows for
        this module will be built in <strong>Phase {phase}</strong>.
      </Alert>

      <Card>
        <CardContent sx={{ p: 3 }}>
          {liveMetricDisplay() && (
            <Box
              sx={{
                p: 2,
                mb: 3,
                borderRadius: 2.5,
                bgcolor: 'background.default',
                border: '1px solid',
                borderColor: 'divider',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 2,
              }}
            >
              <Typography variant="body2" color="text.secondary" fontWeight={600}>
                Live MongoDB Total:
              </Typography>
              <Typography variant="h6" fontWeight={800} className="tv-mono" color="primary">
                {liveMetricDisplay()}
              </Typography>
            </Box>
          )}

          <Typography variant="subtitle1" fontWeight={700} gutterBottom>
            Planned Business Rules & Capabilities (Phase {phase})
          </Typography>
          <Stack spacing={1.2} sx={{ mt: 1.5 }}>
            {rules.map((rule) => (
              <Box key={rule} sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
                <CheckCircleOutlineRoundedIcon color="success" fontSize="small" />
                <Typography variant="body2">{rule}</Typography>
              </Box>
            ))}
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
};
