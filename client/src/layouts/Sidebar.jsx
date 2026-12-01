import {
  Box,
  Chip,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import RouteRoundedIcon from '@mui/icons-material/RouteRounded';
import AccountBalanceWalletRoundedIcon from '@mui/icons-material/AccountBalanceWalletRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import BalanceRoundedIcon from '@mui/icons-material/BalanceRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import AssessmentRoundedIcon from '@mui/icons-material/AssessmentRounded';
import ManageAccountsRoundedIcon from '@mui/icons-material/ManageAccountsRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { useAuth } from '../context/AuthContext';

export const NAV_ITEMS = [
  { label: 'Dashboard', path: '/dashboard', icon: <DashboardRoundedIcon />, phase: 1 },
  { label: 'Transport Persons', path: '/transport-persons', icon: <GroupsRoundedIcon />, phase: 2 },
  { label: 'Vehicle Master', path: '/vehicles', icon: <LocalShippingRoundedIcon />, phase: 2 },
  { label: 'Trip Management', path: '/trips', icon: <RouteRoundedIcon />, phase: 3 },
  { label: 'Advance Payments', path: '/advances', icon: <AccountBalanceWalletRoundedIcon />, phase: 5, roles: ['Admin', 'Accounts'] },
  { label: 'Final Payments', path: '/payments', icon: <PaymentsRoundedIcon />, phase: 6, roles: ['Admin', 'Accounts'] },
  { label: 'Fare Settlement', path: '/settlements', icon: <BalanceRoundedIcon />, phase: 6, roles: ['Admin', 'Accounts'] },
  { label: 'Person Ledger', path: '/ledger', icon: <ReceiptLongRoundedIcon />, phase: 7, roles: ['Admin', 'Accounts'] },
  { label: 'Reports', path: '/reports', icon: <AssessmentRoundedIcon />, phase: 7 },
  { label: 'User Management', path: '/users', icon: <ManageAccountsRoundedIcon />, phase: 1, roles: ['Admin'] },
  { label: 'Settings', path: '/settings', icon: <SettingsRoundedIcon />, phase: 1 },
];

export const Sidebar = ({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const drawerWidth = collapsed && !isMobile ? 78 : 264;

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  const handleNavigate = (path) => {
    navigate(path);
    if (isMobile) onCloseMobile();
  };

  const drawerContent = (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: 'linear-gradient(180deg, #0B1F3A 0%, #0F294A 55%, #12335C 100%)',
        color: '#E2E8F0',
      }}
    >
      {/* Brand header */}
      <Box
        sx={{
          height: 68,
          px: collapsed && !isMobile ? 1.5 : 2.2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed && !isMobile ? 'center' : 'space-between',
          borderBottom: '1px solid rgba(255,255,255,0.09)',
        }}
      >
        <Box
          sx={{ display: 'flex', alignItems: 'center', gap: 1.5, cursor: 'pointer', minWidth: 0 }}
          onClick={() => handleNavigate('/dashboard')}
        >
          <img
            src="/logo/transvance-logo.svg"
            alt="TransVance Logo"
            style={{ width: 36, height: 36, flexShrink: 0 }}
          />
          {(!collapsed || isMobile) && (
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="subtitle1"
                sx={{ fontWeight: 800, letterSpacing: '-0.02em', color: '#FFFFFF', lineHeight: 1.1 }}
              >
                TransVance
              </Typography>
              <Typography
                variant="caption"
                sx={{ color: '#5EEAD4', fontSize: '0.65rem', fontWeight: 600, display: 'block' }}
              >
                GOODS TRANSPORT ERP
              </Typography>
            </Box>
          )}
        </Box>

        {!isMobile && (
          <IconButton
            onClick={onToggleCollapse}
            size="small"
            sx={{
              color: '#94A3B8',
              '&:hover': { color: '#FFFFFF', bgcolor: 'rgba(255,255,255,0.08)' },
              ...(collapsed ? { position: 'absolute', right: 4, top: 20 } : {}),
            }}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRightRoundedIcon fontSize="small" /> : <ChevronLeftRoundedIcon fontSize="small" />}
          </IconButton>
        )}
      </Box>

      {/* Navigation items */}
      <Box sx={{ flex: 1, overflowY: 'auto', py: 1.5, px: 1.2 }}>
        <List disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: 0.4 }}>
          {visibleItems.map((item) => {
            const active =
              location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);

            const btn = (
              <ListItemButton
                key={item.path}
                onClick={() => handleNavigate(item.path)}
                selected={active}
                sx={{
                  borderRadius: 2.2,
                  minHeight: 44,
                  px: collapsed && !isMobile ? 1.5 : 1.75,
                  justifyContent: collapsed && !isMobile ? 'center' : 'flex-start',
                  color: active ? '#FFFFFF' : '#CBD5E1',
                  bgcolor: active ? 'rgba(29, 78, 216, 0.88)' : 'transparent',
                  boxShadow: active ? '0 4px 12px rgba(29, 78, 216, 0.35)' : 'none',
                  '&.Mui-selected': {
                    bgcolor: 'rgba(29, 78, 216, 0.88)',
                    '&:hover': { bgcolor: 'rgba(29, 78, 216, 0.96)' },
                  },
                  '&:hover': {
                    bgcolor: active ? 'rgba(29, 78, 216, 0.96)' : 'rgba(255, 255, 255, 0.07)',
                    color: '#FFFFFF',
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: collapsed && !isMobile ? 0 : 36,
                    color: active ? '#5EEAD4' : '#94A3B8',
                    justifyContent: 'center',
                  }}
                >
                  {item.icon}
                </ListItemIcon>
                {(!collapsed || isMobile) && (
                  <ListItemText
                    primary={item.label}
                    primaryTypographyProps={{
                      fontSize: '0.865rem',
                      fontWeight: active ? 600 : 500,
                      noWrap: true,
                    }}
                  />
                )}
                {(!collapsed || isMobile) && item.phase > 1 && (
                  <Chip
                    label={`P${item.phase}`}
                    size="small"
                    sx={{
                      height: 18,
                      fontSize: '0.62rem',
                      fontWeight: 700,
                      bgcolor: 'rgba(255,255,255,0.1)',
                      color: '#94A3B8',
                    }}
                  />
                )}
              </ListItemButton>
            );

            return collapsed && !isMobile ? (
              <Tooltip key={item.path} title={item.label} placement="right" arrow>
                {btn}
              </Tooltip>
            ) : (
              btn
            );
          })}
        </List>
      </Box>

      {/* Footer tagline */}
      {(!collapsed || isMobile) && (
        <Box
          sx={{
            p: 2,
            borderTop: '1px solid rgba(255,255,255,0.08)',
            bgcolor: 'rgba(0,0,0,0.15)',
          }}
        >
          <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block', fontWeight: 600 }}>
            TransVance ERP v1.0
          </Typography>
          <Typography variant="caption" sx={{ color: '#5EEAD4', fontSize: '0.7rem' }}>
            Transport Smarter. Settle Faster.
          </Typography>
        </Box>
      )}
    </Box>
  );

  if (isMobile) {
    return (
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={onCloseMobile}
        ModalProps={{ keepMounted: true }}
        sx={{
          '& .MuiDrawer-paper': { width: 264, border: 'none' },
        }}
      >
        {drawerContent}
      </Drawer>
    );
  }

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: drawerWidth,
        flexShrink: 0,
        transition: 'width 0.2s ease',
        '& .MuiDrawer-paper': {
          width: drawerWidth,
          transition: 'width 0.2s ease',
          overflowX: 'hidden',
          border: 'none',
        },
      }}
    >
      {drawerContent}
    </Drawer>
  );
};
