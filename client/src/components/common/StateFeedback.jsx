import { Alert, Box, Button, Chip, Skeleton, Stack, Typography } from '@mui/material';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';

export const TableSkeleton = ({ rows = 5, columns = 5 }) => (
  <Stack spacing={1.2} sx={{ py: 1 }}>
    {Array.from({ length: rows }).map((_, rIdx) => (
      <Box key={rIdx} sx={{ display: 'flex', gap: 1.5 }}>
        {Array.from({ length: columns }).map((__, cIdx) => (
          <Skeleton key={cIdx} variant="rounded" height={28} sx={{ flex: 1 }} />
        ))}
      </Box>
    ))}
  </Stack>
);

export const EmptyState = ({ title = 'No records found', subtitle = 'Try adjusting your filters or date range.' }) => (
  <Box
    sx={{
      py: 5,
      px: 2,
      textAlign: 'center',
      color: 'text.secondary',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 1,
    }}
  >
    <InboxOutlinedIcon sx={{ fontSize: 40, opacity: 0.45 }} />
    <Typography variant="subtitle2" color="text.primary">
      {title}
    </Typography>
    <Typography variant="caption">{subtitle}</Typography>
  </Box>
);

export const ErrorBanner = ({ message, onRetry }) => (
  <Alert
    severity="error"
    sx={{ mb: 2, borderRadius: 2.5 }}
    action={
      onRetry && (
        <Button color="inherit" size="small" startIcon={<RefreshIcon />} onClick={onRetry}>
          Retry
        </Button>
      )
    }
  >
    {message}
  </Alert>
);

export const DemoBadge = () => (
  <Chip
    label="DEMO"
    size="small"
    variant="outlined"
    color="warning"
    sx={{ height: 18, fontSize: '0.62rem', fontWeight: 700, ml: 0.75 }}
  />
);
