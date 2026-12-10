import {
  Avatar,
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
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { useAuth } from '../context/AuthContext';

export const NAV_ITEMS = [
  { label: 'Dashboard', path: '/dashboard', icon: <DashboardRoundedIcon />, group: 'COMMAND' },
  { label: 'Transport Persons', path: '/transport-persons', icon: <GroupsRoundedIcon />, group: 'FLEET & DISPATCH' },
  { label: 'Vehicle Master', path: '/vehicles', icon: <LocalShippingRoundedIcon />, group: 'FLEET & DISPATCH' },
  { label: 'Trip Management', path: '/trips', icon: <RouteRoundedIcon />, group: 'FLEET & DISPATCH' },
  { label: 'Trip Invoices', path: '/invoices', icon: <DescriptionRoundedIcon />, group: 'FINANCE & BILLING' },
  { label: 'Advance Payments', path: '/advances', icon: <AccountBalanceWalletRoundedIcon />, group: 'FINANCE & BILLING', roles: ['Admin', 'Accounts'] },
  { label: 'Final Payments', path: '/payments', icon: <PaymentsRoundedIcon />, group: 'FINANCE & BILLING', roles: ['Admin', 'Accounts'] },
  { label: 'Fare Settlement', path: '/settlements', icon: <BalanceRoundedIcon />, group: 'FINANCE & BILLING', roles: ['Admin', 'Accounts'] },
  { label: 'Person Ledger', path: '/ledger', icon: <ReceiptLongRoundedIcon />, group: 'FINANCE & BILLING', roles: ['Admin', 'Accounts'] },
  { label: 'Reports', path: '/reports', icon: <AssessmentRoundedIcon />, group: 'ANALYTICS & ADMIN' },
  { label: 'User Management', path: '/users', icon: <ManageAccountsRoundedIcon />, group: 'ANALYTICS & ADMIN', roles: ['Admin'] },
  { label: 'Settings', path: '/settings', icon: <SettingsRoundedIcon />, group: 'ANALYTICS & ADMIN' },
];

const GROUP_ORDER = ['COMMAND', 'FLEET & DISPATCH', 'FINANCE & BILLING', 'ANALYTICS & ADMIN'];

export const Sidebar = ({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const drawerWidth = collapsed && !isMobile ? 78 : 268;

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
        background: 'linear-gradient(180deg, #050E1E 0%, #0A192F 54%, #0E2342 100%)',
        color: '#E2E8F0',
        borderRight: '1px solid rgba(255,255,255,0.07)',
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
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <Box
          sx={{ display: 'flex', alignItems: 'center', gap: 1.4, cursor: 'pointer', minWidth: 0 }}
          onClick={() => handleNavigate('/dashboard')}
        >
          <Box
            sx={{
              p: 0.7,
              borderRadius: 2,
              bgcolor: 'rgba(56, 189, 248, 0.14)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              display: 'flex',
              flexShrink: 0,
            }}
          >
            <img
              src="/logo/transvance-logo.svg"
              alt="TransVance Logo"
              style={{ width: 26, height: 26 }}
            />
          </Box>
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
                sx={{ color: '#38BDF8', fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.1em', display: 'block' }}
              >
                FREIGHT COMMAND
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
              bgcolor: 'rgba(255,255,255,0.04)',
              '&:hover': { color: '#FFFFFF', bgcolor: 'rgba(255,255,255,0.12)' },
              ...(collapsed ? { position: 'absolute', right: 4, top: 20 } : {}),
            }}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRightRoundedIcon fontSize="small" /> : <ChevronLeftRoundedIcon fontSize="small" />}
          </IconButton>
        )}
      </Box>

      {/* Grouped Navigation */}
      <Box sx={{ flex: 1, overflowY: 'auto', py: 1.5, px: 1.3 }}>
        {GROUP_ORDER.map((group) => {
          const groupItems = visibleItems.filter((i) => i.group === group);
          if (groupItems.length === 0) return null;

          return (
            <Box key={group} sx={{ mb: 1.6 }}>
              {(!collapsed || isMobile) && (
                <Typography
                  variant="caption"
                  sx={{
                    px: 1.5,
                    pb: 0.6,
                    display: 'block',
                    color: '#64748B',
                    fontSize: '0.64rem',
                    fontWeight: 800,
                    letterSpacing: '0.1em',
                  }}
                >
                  {group}
                </Typography>
              )}

              <List disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: 0.35 }}>
                {groupItems.map((item) => {
                  const active =
                    location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);

                  const btn = (
                    <ListItemButton
                      key={item.path}
                      onClick={() => handleNavigate(item.path)}
                      selected={active}
                      sx={{
                        position: 'relative',
                        borderRadius: 2.2,
                        minHeight: 41,
                        px: collapsed && !isMobile ? 1.5 : 1.6,
                        justifyContent: collapsed && !isMobile ? 'center' : 'flex-start',
                        color: active ? '#FFFFFF' : '#94A3B8',
                        background: active
                          ? 'linear-gradient(90deg, rgba(37, 99, 235, 0.32) 0%, rgba(56, 189, 248, 0.08) 100%)'
                          : 'transparent',
                        border: active ? '1px solid rgba(56, 189, 248, 0.25)' : '1px solid transparent',
                        '&::before': active
                          ? {
                              content: '""',
                              position: 'absolute',
                              left: 0,
                              top: '20%',
                              bottom: '20%',
                              width: '3.5px',
                              borderRadius: '0 4px 4px 0',
                              backgroundColor: '#38BDF8',
                            }
                          : undefined,
                        '&.Mui-selected': {
                          background:
                            'linear-gradient(90deg, rgba(37, 99, 235, 0.32) 0%, rgba(56, 189, 248, 0.08) 100%)',
                          '&:hover': {
                            background:
                              'linear-gradient(90deg, rgba(37, 99, 235, 0.42) 0%, rgba(56, 189, 248, 0.14) 100%)',
                          },
                        },
                        '&:hover': {
                          bgcolor: 'rgba(255, 255, 255, 0.05)',
                          color: '#F8FAFC',
                        },
                      }}
                    >
                      <ListItemIcon
                        sx={{
                          minWidth: collapsed && !isMobile ? 0 : 34,
                          color: active ? '#38BDF8' : '#64748B',
                          justifyContent: 'center',
                          '& svg': { fontSize: 20 },
                        }}
                      >
                        {item.icon}
                      </ListItemIcon>
                      {(!collapsed || isMobile) && (
                        <ListItemText
                          primary={item.label}
                          primaryTypographyProps={{
                            fontSize: '0.84rem',
                            fontWeight: active ? 700 : 500,
                            noWrap: true,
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
          );
        })}
      </Box>

      {/* Active Staff Identity Capsule */}
      {(!collapsed || isMobile) && (
        <Box
          sx={{
            m: 1.4,
            p: 1.5,
            borderRadius: 3,
            border: '1px solid rgba(255,255,255,0.09)',
            bgcolor: 'rgba(255,255,255,0.04)',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
            <Avatar
              sx={{
                width: 34,
                height: 34,
                bgcolor: '#2563EB',
                color: '#FFFFFF',
                fontSize: '0.85rem',
                fontWeight: 800,
              }}
            >
              {user?.name?.charAt(0)?.toUpperCase() || 'T'}
            </Avatar>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="body2" sx={{ color: '#FFFFFF', fontWeight: 700 }} noWrap>
                {user?.name || 'Staff User'}
              </Typography>
              <StackBox role={user?.role} />
            </Box>
          </Box>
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
          '& .MuiDrawer-paper': { width: 268, border: 'none' },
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

const StackBox = ({ role }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.7, mt: 0.2 }}>
    <Box
      sx={{
        width: 7,
        height: 7,
        borderRadius: '50%',
        bgcolor: '#4ADE80',
        boxShadow: '0 0 6px #4ADE80',
      }}
    />
    <Chip
      label={role || 'Staff'}
      size="small"
      sx={{
        height: 17,
        fontSize: '0.62rem',
        fontWeight: 700,
        bgcolor: 'rgba(56, 189, 248, 0.16)',
        color: '#7DD3FC',
      }}
    />
  </Box>
);
