import { useEffect, useRef, useState } from 'react';
import {
  AppBar,
  Avatar,
  Badge,
  Box,
  Chip,
  ClickAwayListener,
  Divider,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Popover,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import NotificationsNoneRoundedIcon from '@mui/icons-material/NotificationsNoneRounded';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import DoneAllRoundedIcon from '@mui/icons-material/DoneAllRounded';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { dashboardApi, notificationApi } from '../services/api';
import { formatDateTimeIST, formatINR } from '../utils/formatters';

const ROUTE_LABELS = {
  '/dashboard': 'Command Center',
  '/transport-persons': 'Transport Persons',
  '/vehicles': 'Vehicle Master',
  '/trips': 'Trip Management',
  '/invoices': 'Trip Invoices',
  '/advances': 'Advance Payments',
  '/payments': 'Final Payments',
  '/settlements': 'Fare Settlement',
  '/ledger': 'Person Ledger',
  '/reports': 'Analytics & Reports',
  '/users': 'User Management',
  '/settings': 'ERP Settings',
};

export const Topbar = ({ onOpenMobileSidebar }) => {
  const { user, logout } = useAuth();
  const { mode, toggleTheme } = useAppTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const currentModule = ROUTE_LABELS[location.pathname] || 'Workspace';

  // Global search state
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchAnchorRef = useRef(null);

  // Notifications state
  const [notifAnchor, setNotifAnchor] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // User profile menu
  const [profileAnchor, setProfileAnchor] = useState(null);

  const loadNotifications = async () => {
    try {
      const res = await notificationApi.list();
      setNotifications(res?.data?.items || []);
      setUnreadCount(res?.data?.unreadCount || 0);
    } catch {
      // Non-blocking topbar fetch
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  useEffect(() => {
    const trimmed = searchText.trim();
    if (trimmed.length < 2) {
      setSearchResults(null);
      return undefined;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await dashboardApi.search(trimmed);
        setSearchResults(res.data);
        setSearchOpen(true);
      } catch {
        setSearchResults(null);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const handleMarkAllRead = async () => {
    try {
      await notificationApi.markAllRead();
      await loadNotifications();
      showToast('All notifications marked as read', 'info');
    } catch {
      showToast('Failed to update notifications', 'error');
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await notificationApi.markRead(id);
      await loadNotifications();
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    setProfileAnchor(null);
    await logout();
    showToast('Logged out of TransVance ERP', 'info');
    navigate('/login');
  };

  const roleColor =
    user?.role === 'Admin' ? 'primary' : user?.role === 'Accounts' ? 'info' : 'secondary';

  const hasSearchHits =
    searchResults &&
    (searchResults.trips?.length ||
      searchResults.persons?.length ||
      searchResults.vehicles?.length ||
      searchResults.advances?.length ||
      searchResults.payments?.length);

  return (
    <AppBar
      position="sticky"
      elevation={0}
      color="inherit"
      sx={{
        height: 68,
        justifyContent: 'center',
        borderBottom: '1px solid',
        borderColor: 'divider',
        bgcolor: mode === 'light' ? 'rgba(255, 255, 255, 0.86)' : 'rgba(15, 26, 46, 0.86)',
        backdropFilter: 'blur(12px)',
      }}
    >
      <Toolbar sx={{ gap: 1.5, justifyContent: 'space-between' }}>
        {/* Left: mobile menu + breadcrumb + spotlight global search */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, maxWidth: 640 }}>
          <IconButton
            onClick={onOpenMobileSidebar}
            sx={{ display: { xs: 'inline-flex', md: 'none' } }}
            aria-label="Open navigation menu"
          >
            <MenuRoundedIcon />
          </IconButton>

          <Box
            sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center', gap: 1, cursor: 'pointer' }}
            onClick={() => navigate('/dashboard')}
          >
            <img src="/logo/transvance-logo.svg" alt="TransVance" style={{ width: 28, height: 28 }} />
            <Typography variant="subtitle1" fontWeight={800}>
              TransVance
            </Typography>
          </Box>

          <Chip
            label={currentModule}
            size="small"
            sx={{
              display: { xs: 'none', lg: 'inline-flex' },
              bgcolor: mode === 'light' ? '#EFF6FF' : 'rgba(56, 189, 248, 0.14)',
              color: mode === 'light' ? '#0A192F' : '#7DD3FC',
              border: '1px solid',
              borderColor: mode === 'light' ? '#BFDBFE' : 'rgba(56, 189, 248, 0.3)',
              fontWeight: 700,
              px: 0.5,
            }}
          />

          <ClickAwayListener onClickAway={() => setSearchOpen(false)}>
            <Box ref={searchAnchorRef} sx={{ position: 'relative', flex: 1, display: { xs: 'none', sm: 'block' } }}>
              <TextField
                size="small"
                fullWidth
                placeholder="Search Trip ID, Vehicle No, Person, Payment ID..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onFocus={() => searchResults && setSearchOpen(true)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRoundedIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 2.5,
                    bgcolor: 'background.default',
                  },
                }}
              />

              {searchOpen && searchText.trim().length >= 2 && (
                <Paper
                  elevation={8}
                  sx={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    left: 0,
                    right: 0,
                    maxHeight: 380,
                    overflowY: 'auto',
                    zIndex: 1300,
                    p: 1,
                    borderRadius: 2.5,
                    border: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  {!hasSearchHits ? (
                    <Typography variant="body2" color="text.secondary" sx={{ p: 2, textAlign: 'center' }}>
                      No matching records found in MongoDB.
                    </Typography>
                  ) : (
                    <List dense disablePadding>
                      {searchResults.trips?.map((t) => (
                        <ListItemButton
                          key={t._id}
                          onClick={() => {
                            setSearchOpen(false);
                            navigate('/trips');
                          }}
                        >
                          <ListItemText
                            primary={`${t.tripId} — ${t.loadingLocation} → ${t.unloadingLocation}`}
                            secondary={`Trip • ${t.status}`}
                          />
                        </ListItemButton>
                      ))}
                      {searchResults.persons?.map((p) => (
                        <ListItemButton
                          key={p._id}
                          onClick={() => {
                            setSearchOpen(false);
                            navigate('/transport-persons');
                          }}
                        >
                          <ListItemText
                            primary={`${p.personId} — ${p.personName}`}
                            secondary={`${p.companyName || 'Transport Person'} • ${p.mobile}`}
                          />
                        </ListItemButton>
                      ))}
                      {searchResults.vehicles?.map((v) => (
                        <ListItemButton
                          key={v._id}
                          onClick={() => {
                            setSearchOpen(false);
                            navigate('/vehicles');
                          }}
                        >
                          <ListItemText
                            primary={`${v.vehicleNumber} (${v.vehicleId})`}
                            secondary={`Vehicle • ${v.vehicleType} • ${v.status}`}
                          />
                        </ListItemButton>
                      ))}
                      {searchResults.advances?.map((a) => (
                        <ListItemButton
                          key={a._id}
                          onClick={() => {
                            setSearchOpen(false);
                            navigate('/advances');
                          }}
                        >
                          <ListItemText
                            primary={`${a.advanceId} — ${formatINR(a.amount)}`}
                            secondary={`${a.advanceType} Advance`}
                          />
                        </ListItemButton>
                      ))}
                      {searchResults.payments?.map((p) => (
                        <ListItemButton
                          key={p._id}
                          onClick={() => {
                            setSearchOpen(false);
                            navigate('/payments');
                          }}
                        >
                          <ListItemText
                            primary={`${p.paymentId} — ${formatINR(p.amount)}`}
                            secondary={`Final Payment • ${p.paymentMode}`}
                          />
                        </ListItemButton>
                      ))}
                    </List>
                  )}
                </Paper>
              )}
            </Box>
          </ClickAwayListener>
        </Box>

        {/* Right: Theme toggle, Notifications, Role, User menu, Logout */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Tooltip title={mode === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}>
            <IconButton onClick={toggleTheme} color="inherit" aria-label="Toggle color theme">
              {mode === 'light' ? <DarkModeRoundedIcon /> : <LightModeRoundedIcon />}
            </IconButton>
          </Tooltip>

          <Tooltip title="Notifications & Alerts">
            <IconButton onClick={(e) => setNotifAnchor(e.currentTarget)} color="inherit">
              <Badge badgeContent={unreadCount} color="error">
                <NotificationsNoneRoundedIcon />
              </Badge>
            </IconButton>
          </Tooltip>

          <Popover
            open={Boolean(notifAnchor)}
            anchorEl={notifAnchor}
            onClose={() => setNotifAnchor(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            PaperProps={{ sx: { width: 360, maxHeight: 440, borderRadius: 3, p: 1.5 } }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 1, pb: 1 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Alerts & Notifications
              </Typography>
              {unreadCount > 0 && (
                <IconButton size="small" onClick={handleMarkAllRead} title="Mark all read">
                  <DoneAllRoundedIcon fontSize="small" color="primary" />
                </IconButton>
              )}
            </Box>
            <Divider />
            {notifications.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
                All clear! No pending operational alerts.
              </Typography>
            ) : (
              <List dense sx={{ maxHeight: 330, overflowY: 'auto' }}>
                {notifications.map((n) => (
                  <ListItemButton
                    key={n._id}
                    onClick={() => handleMarkRead(n._id)}
                    sx={{
                      borderRadius: 2,
                      mb: 0.5,
                      bgcolor: n.isRead ? 'transparent' : 'action.hover',
                    }}
                  >
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Chip
                            label={n.severity.toUpperCase()}
                            size="small"
                            color={n.severity === 'error' ? 'error' : n.severity === 'warning' ? 'warning' : 'info'}
                            sx={{ height: 18, fontSize: '0.62rem', fontWeight: 700 }}
                          />
                          <Typography variant="body2" fontWeight={n.isRead ? 500 : 700}>
                            {n.title}
                          </Typography>
                        </Box>
                      }
                      secondary={
                        <>
                          <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.4 }}>
                            {n.message}
                          </Typography>
                          <Typography variant="caption" color="text.disabled" sx={{ fontSize: '0.68rem' }}>
                            {n.module} • {formatDateTimeIST(n.createdAt)}
                          </Typography>
                        </>
                      }
                    />
                  </ListItemButton>
                ))}
              </List>
            )}
          </Popover>

          <Divider orientation="vertical" flexItem sx={{ mx: 0.5, display: { xs: 'none', sm: 'block' } }} />

          <Chip
            label={user?.role || 'Staff'}
            color={roleColor}
            size="small"
            variant="outlined"
            sx={{ fontWeight: 700, display: { xs: 'none', sm: 'inline-flex' } }}
          />

          <Box
            onClick={(e) => setProfileAnchor(e.currentTarget)}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              cursor: 'pointer',
              px: 1,
              py: 0.5,
              borderRadius: 2,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          >
            <Avatar sx={{ width: 34, height: 34, bgcolor: 'primary.main', fontSize: '0.88rem', fontWeight: 700 }}>
              {user?.name?.charAt(0)?.toUpperCase() || 'T'}
            </Avatar>
            <Box sx={{ display: { xs: 'none', md: 'block' }, textAlign: 'left' }}>
              <Typography variant="body2" fontWeight={600} lineHeight={1.2}>
                {user?.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {user?.userId}
              </Typography>
            </Box>
          </Box>

          <Menu
            anchorEl={profileAnchor}
            open={Boolean(profileAnchor)}
            onClose={() => setProfileAnchor(null)}
            PaperProps={{ sx: { width: 220, borderRadius: 2.5, mt: 1 } }}
          >
            <Box sx={{ px: 2, py: 1 }}>
              <Typography variant="subtitle2" fontWeight={700}>
                {user?.name}
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block">
                {user?.email}
              </Typography>
            </Box>
            <Divider />
            <MenuItem
              onClick={() => {
                setProfileAnchor(null);
                navigate('/settings');
              }}
            >
              <PersonOutlineRoundedIcon fontSize="small" sx={{ mr: 1.5 }} />
              Profile & Password
            </MenuItem>
            <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
              <LogoutRoundedIcon fontSize="small" sx={{ mr: 1.5 }} />
              Logout
            </MenuItem>
          </Menu>

          <Tooltip title="Logout">
            <IconButton onClick={handleLogout} color="error" size="small" aria-label="Logout">
              <LogoutRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Toolbar>
    </AppBar>
  );
};
