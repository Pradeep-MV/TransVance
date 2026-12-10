import { Box, Chip, Stack, Typography } from '@mui/material';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined';
import { IsometricTruckScene } from '../components/common/IsometricFreightArt';

export const AuthLayout = ({ children }) => (
  <Box className="tv-auth-wrapper">
    <Box className="tv-auth-brand">
      {/* Brand mark */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.4, position: 'relative', zIndex: 1 }}>
        <Box
          sx={{
            p: 0.8,
            borderRadius: 2.2,
            bgcolor: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.14)',
            display: 'flex',
          }}
        >
          <img src="/logo/transvance-logo.svg" alt="TransVance Logo" style={{ width: 30, height: 30 }} />
        </Box>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800, color: '#FFFFFF', lineHeight: 1.1 }}>
            TransVance
          </Typography>
          <Typography variant="caption" sx={{ color: '#60A5FA', fontWeight: 700, letterSpacing: '0.11em', fontSize: '0.65rem' }}>
            FREIGHT & SETTLEMENT COMMAND
          </Typography>
        </Box>
      </Box>

      {/* Main narrative + corridor graphic */}
      <Box sx={{ my: 'auto', maxWidth: 500, position: 'relative', zIndex: 1 }}>
        <Chip
          label="INTERNAL LOGISTICS ERP • IST"
          size="small"
          sx={{
            height: 22,
            fontSize: '0.68rem',
            bgcolor: 'rgba(37, 99, 235, 0.25)',
            border: '1px solid rgba(96, 165, 250, 0.35)',
            color: '#93C5FD',
            fontWeight: 700,
            letterSpacing: '0.06em',
            mb: 1.4,
          }}
        />
        <Typography
          variant="h3"
          sx={{
            fontWeight: 800,
            mb: 1.2,
            lineHeight: 1.12,
            letterSpacing: '-0.03em',
            fontSize: { md: '2rem', lg: '2.35rem' },
          }}
        >
          Dispatch Smarter.
          <br />
          <Box component="span" sx={{ color: '#38BDF8' }}>
            Settle With Precision.
          </Box>
        </Typography>
        <Typography variant="body2" sx={{ color: '#CBD5E1', mb: 2, lineHeight: 1.55 }}>
          Unified freight command for Operations, Accounts, and Executive teams with automated trip invoicing,
          role isolation, and manual negotiated fare governance.
        </Typography>

        {/* 3D Isometric Freight Corridor Showcase */}
        <Box
          sx={{
            p: 1.5,
            mb: 2,
            borderRadius: 3,
            bgcolor: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            boxShadow: '0 12px 26px rgba(2, 10, 26, 0.4)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.2 }}>
            <Typography variant="caption" sx={{ color: '#93C5FD', fontWeight: 700, letterSpacing: '0.08em', fontSize: '0.68rem' }}>
              3D MULTI-DROP CORRIDOR ENGINE
            </Typography>
            <Typography variant="caption" sx={{ color: '#4ADE80', fontWeight: 700, fontSize: '0.68rem' }}>
              ● MANUAL FARE PROTECTED
            </Typography>
          </Box>
          <IsometricTruckScene height={118} />
        </Box>

        <Stack spacing={0.9}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
            <LocalShippingOutlinedIcon sx={{ color: '#38BDF8', fontSize: 18 }} />
            <Typography variant="caption" color="#E2E8F0" fontSize="0.8rem">
              Operations-scoped dispatches, multi-drop routes & manual fares
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
            <AccountBalanceOutlinedIcon sx={{ color: '#38BDF8', fontSize: 18 }} />
            <Typography variant="caption" color="#E2E8F0" fontSize="0.8rem">
              Assignee-isolated Accounts invoicing, PDF exports & ledgers
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
            <VerifiedUserOutlinedIcon sx={{ color: '#38BDF8', fontSize: 18 }} />
            <Typography variant="caption" color="#E2E8F0" fontSize="0.8rem">
              Audit-logged fare approvals, reversals & ownership transfers
            </Typography>
          </Box>
        </Stack>
      </Box>

      <Typography variant="caption" sx={{ color: '#94A3B8', position: 'relative', zIndex: 1 }}>
        © {new Date().getFullYear()} TransVance Logistics Pvt. Ltd. • Internal Operations ERP
      </Typography>
    </Box>

    <Box className="tv-auth-form-pane">{children}</Box>
  </Box>
);
