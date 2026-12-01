import { Box, Chip, Stack, Typography } from '@mui/material';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined';

export const AuthLayout = ({ children }) => (
  <Box className="tv-auth-wrapper">
    <Box className="tv-auth-brand">
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <img src="/logo/transvance-logo.svg" alt="TransVance Logo" style={{ width: 44, height: 44 }} />
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800, color: '#FFFFFF', lineHeight: 1.1 }}>
            TransVance
          </Typography>
          <Typography variant="caption" sx={{ color: '#5EEAD4', fontWeight: 700, letterSpacing: '0.08em' }}>
            GOODS TRANSPORT MANAGEMENT ERP
          </Typography>
        </Box>
      </Box>

      <Box sx={{ my: 'auto', maxWidth: 460 }}>
        <Chip
          label="Internal Staff Portal"
          size="small"
          sx={{
            bgcolor: 'rgba(20, 184, 166, 0.2)',
            color: '#5EEAD4',
            fontWeight: 700,
            mb: 2.5,
          }}
        />
        <Typography variant="h3" sx={{ fontWeight: 800, mb: 2, lineHeight: 1.18 }}>
          Transport Smarter.
          <br />
          Settle Faster.
        </Typography>
        <Typography variant="body1" sx={{ color: '#CBD5E1', mb: 4, lineHeight: 1.7 }}>
          Centralized operations and financial control for transport partners, fleet compliance,
          manually negotiated trip fares, advance allocations, and person-wise ledgers.
        </Typography>

        <Stack spacing={2}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <LocalShippingOutlinedIcon sx={{ color: '#5EEAD4' }} />
            <Typography variant="body2" color="#E2E8F0">
              Trip dispatch, route insights, and manual negotiated fare governance
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <AccountBalanceOutlinedIcon sx={{ color: '#5EEAD4' }} />
            <Typography variant="body2" color="#E2E8F0">
              Exact paise/Decimal128 advances, allocations, settlements, and ledgers
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <VerifiedUserOutlinedIcon sx={{ color: '#5EEAD4' }} />
            <Typography variant="body2" color="#E2E8F0">
              Role-based access control for Admin, Operations, and Accounts teams
            </Typography>
          </Box>
        </Stack>
      </Box>

      <Typography variant="caption" sx={{ color: '#94A3B8' }}>
        © {new Date().getFullYear()} TransVance Logistics Pvt. Ltd. • Internal Operations ERP
      </Typography>
    </Box>

    <Box className="tv-auth-form-pane">{children}</Box>
  </Box>
);
