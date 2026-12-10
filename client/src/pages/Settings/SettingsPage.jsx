import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  FormControlLabel,
  MenuItem,
  Skeleton,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import KeyRoundedIcon from '@mui/icons-material/KeyRounded';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authApi, extractErrorMessage, settingsApi, userApi } from '../../services/api';
import { formatDateTimeIST } from '../../utils/formatters';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
    .optional()
    .or(z.literal('')),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(6, 'New password must be at least 6 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'New passwords do not match',
  });

export const SettingsPage = () => {
  const { user, updateStoredUser, hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('Admin');

  const [companySettings, setCompanySettings] = useState(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsError, setSettingsError] = useState('');
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditModule, setAuditModule] = useState('');
  const [auditSearch, setAuditSearch] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [accountsUsers, setAccountsUsers] = useState([]);

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      mobile: user?.mobile || '',
    },
  });

  const passwordForm = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  useEffect(() => {
    if (user) {
      profileForm.reset({
        name: user.name || '',
        mobile: user.mobile || '',
      });
    }
  }, [user, profileForm]);

  const loadSettings = async () => {
    setSettingsLoading(true);
    setSettingsError('');
    try {
      const res = await settingsApi.get();
      setCompanySettings(res.data);
    } catch (err) {
      setSettingsError(extractErrorMessage(err, 'Unable to load company settings'));
    } finally {
      setSettingsLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    settingsApi
      .getAuditLogs({ module: auditModule, search: auditSearch, limit: 30 })
      .then((res) => setAuditLogs(res.data || []))
      .catch(() => {});
  }, [isAdmin, auditModule, auditSearch]);

  useEffect(() => {
    if (!isAdmin) return;
    userApi
      .list({ role: 'Accounts', status: 'true', limit: 50 })
      .then((res) => setAccountsUsers(res.data || []))
      .catch(() => {});
  }, [isAdmin]);

  const handleProfileSave = async (values) => {
    try {
      const res = await authApi.updateProfile(values);
      updateStoredUser(res.data.user);
      showToast('Profile updated successfully', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update profile'), 'error');
    }
  };

  const handlePasswordChange = async (values) => {
    try {
      const res = await authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      updateStoredUser(res.data.user, res.data.token);
      passwordForm.reset();
      showToast('Password updated successfully', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to change password'), 'error');
    }
  };

  const handleCompanySettingsSave = async (e) => {
    e.preventDefault();
    if (!companySettings) return;
    setSavingSettings(true);
    try {
      const res = await settingsApi.update({
        companyName: companySettings.companyName,
        tagline: companySettings.tagline,
        gstNumber: companySettings.gstNumber,
        panNumber: companySettings.panNumber,
        address: companySettings.address,
        supportEmail: companySettings.supportEmail,
        supportPhone: companySettings.supportPhone,
        expiryAlertDays: Number(companySettings.expiryAlertDays) || 30,
        requireFareApprovalForPayment: Boolean(companySettings.requireFareApprovalForPayment),
        accountsAssignmentMode: companySettings.accountsAssignmentMode || 'default_user',
        defaultAccountsUser:
          companySettings.defaultAccountsUser?._id || companySettings.defaultAccountsUser || null,
      });
      setCompanySettings(res.data);
      showToast('Company ERP settings saved to MongoDB', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to save settings'), 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <Box>
      <div className="tv-page-header">
        <Box>
          <Typography variant="h5" fontWeight={800}>
            Profile & ERP Settings
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage your staff account security and TransVance company configuration
          </Typography>
        </Box>
        <Chip label={`${user?.userId} • ${user?.role}`} color="primary" variant="outlined" />
      </div>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2.5, mb: 3 }}>
        {/* My Profile */}
        <Card>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="subtitle1" fontWeight={700} gutterBottom>
              My Staff Profile
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 2 }}>
              Role and email are managed by your Administrator.
            </Typography>
            <form onSubmit={profileForm.handleSubmit(handleProfileSave)} noValidate>
              <Stack spacing={2}>
                <TextField label="Email" value={user?.email || ''} disabled fullWidth size="small" />
                <TextField
                  label="Full Name"
                  fullWidth
                  size="small"
                  {...profileForm.register('name')}
                  error={Boolean(profileForm.formState.errors.name)}
                  helperText={profileForm.formState.errors.name?.message}
                />
                <TextField
                  label="Mobile Number"
                  fullWidth
                  size="small"
                  {...profileForm.register('mobile')}
                  error={Boolean(profileForm.formState.errors.mobile)}
                  helperText={profileForm.formState.errors.mobile?.message}
                />
                <Box>
                  <Button
                    type="submit"
                    variant="contained"
                    startIcon={<SaveRoundedIcon />}
                    disabled={profileForm.formState.isSubmitting}
                  >
                    Save Profile
                  </Button>
                </Box>
              </Stack>
            </form>
          </CardContent>
        </Card>

        {/* Change Password */}
        <Card>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="subtitle1" fontWeight={700} gutterBottom>
              Change Password
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 2 }}>
              Changing your password immediately refreshes your JWT security token.
            </Typography>
            <form onSubmit={passwordForm.handleSubmit(handlePasswordChange)} noValidate>
              <Stack spacing={2}>
                <TextField
                  label="Current Password"
                  type="password"
                  fullWidth
                  size="small"
                  {...passwordForm.register('currentPassword')}
                  error={Boolean(passwordForm.formState.errors.currentPassword)}
                  helperText={passwordForm.formState.errors.currentPassword?.message}
                />
                <TextField
                  label="New Password"
                  type="password"
                  fullWidth
                  size="small"
                  {...passwordForm.register('newPassword')}
                  error={Boolean(passwordForm.formState.errors.newPassword)}
                  helperText={passwordForm.formState.errors.newPassword?.message}
                />
                <TextField
                  label="Confirm New Password"
                  type="password"
                  fullWidth
                  size="small"
                  {...passwordForm.register('confirmPassword')}
                  error={Boolean(passwordForm.formState.errors.confirmPassword)}
                  helperText={passwordForm.formState.errors.confirmPassword?.message}
                />
                <Box>
                  <Button
                    type="submit"
                    variant="contained"
                    color="secondary"
                    startIcon={<KeyRoundedIcon />}
                    disabled={passwordForm.formState.isSubmitting}
                  >
                    Update Password
                  </Button>
                </Box>
              </Stack>
            </form>
          </CardContent>
        </Card>
      </Box>

      {/* Company ERP Settings */}
      {settingsLoading ? (
        <Skeleton variant="rounded" height={240} sx={{ mb: 3 }} />
      ) : settingsError ? (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          action={
            <Button color="inherit" size="small" onClick={loadSettings}>
              Retry
            </Button>
          }
        >
          {settingsError}
        </Alert>
      ) : companySettings ? (
        <Card sx={{ mb: 3 }}>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="subtitle1" fontWeight={700} gutterBottom>
              Company & Operational Configuration
            </Typography>
            {!isAdmin && (
              <Alert severity="info" sx={{ mb: 2 }}>
                Only Admin users can modify company-wide ERP settings.
              </Alert>
            )}
            <form onSubmit={handleCompanySettingsSave}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
                  gap: 2,
                  mb: 2,
                }}
              >
                <TextField
                  label="Company Name"
                  size="small"
                  disabled={!isAdmin}
                  value={companySettings.companyName || ''}
                  onChange={(e) => setCompanySettings({ ...companySettings, companyName: e.target.value })}
                />
                <TextField
                  label="Tagline"
                  size="small"
                  disabled={!isAdmin}
                  value={companySettings.tagline || ''}
                  onChange={(e) => setCompanySettings({ ...companySettings, tagline: e.target.value })}
                />
                <TextField
                  label="GST Number"
                  size="small"
                  disabled={!isAdmin}
                  value={companySettings.gstNumber || ''}
                  onChange={(e) => setCompanySettings({ ...companySettings, gstNumber: e.target.value })}
                />
                <TextField
                  label="PAN Number"
                  size="small"
                  disabled={!isAdmin}
                  value={companySettings.panNumber || ''}
                  onChange={(e) => setCompanySettings({ ...companySettings, panNumber: e.target.value })}
                />
                <TextField
                  label="Support Email"
                  size="small"
                  disabled={!isAdmin}
                  value={companySettings.supportEmail || ''}
                  onChange={(e) => setCompanySettings({ ...companySettings, supportEmail: e.target.value })}
                />
                <TextField
                  label="Support Phone"
                  size="small"
                  disabled={!isAdmin}
                  value={companySettings.supportPhone || ''}
                  onChange={(e) => setCompanySettings({ ...companySettings, supportPhone: e.target.value })}
                />
                <TextField
                  label="Vehicle Document Expiry Alert Window (Days)"
                  type="number"
                  size="small"
                  disabled={!isAdmin}
                  value={companySettings.expiryAlertDays || 30}
                  onChange={(e) => setCompanySettings({ ...companySettings, expiryAlertDays: e.target.value })}
                />
                <TextField
                  select
                  label="Trip Accounts Assignment Mode"
                  size="small"
                  disabled={!isAdmin}
                  value={companySettings.accountsAssignmentMode || 'default_user'}
                  onChange={(e) =>
                    setCompanySettings({ ...companySettings, accountsAssignmentMode: e.target.value })
                  }
                >
                  <MenuItem value="default_user">Default Accounts User (Admin Configured)</MenuItem>
                  <MenuItem value="least_loaded">Least-Loaded Active Accounts User</MenuItem>
                  <MenuItem value="manual">Manual Selection by Operations / Admin</MenuItem>
                </TextField>
                <TextField
                  select
                  label="Default Accounts Assignee"
                  size="small"
                  disabled={!isAdmin || companySettings.accountsAssignmentMode === 'least_loaded'}
                  value={
                    companySettings.defaultAccountsUser?._id || companySettings.defaultAccountsUser || ''
                  }
                  onChange={(e) =>
                    setCompanySettings({
                      ...companySettings,
                      defaultAccountsUser: e.target.value || null,
                    })
                  }
                >
                  <MenuItem value="">First Active Accounts Staff</MenuItem>
                  {accountsUsers.map((u) => (
                    <MenuItem key={u._id} value={u._id}>
                      {u.userId} — {u.name} ({u.email})
                    </MenuItem>
                  ))}
                </TextField>
              </Box>
              <TextField
                label="Registered Office Address"
                fullWidth
                size="small"
                multiline
                rows={2}
                disabled={!isAdmin}
                value={companySettings.address || ''}
                onChange={(e) => setCompanySettings({ ...companySettings, address: e.target.value })}
                sx={{ mb: 2 }}
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={Boolean(companySettings.requireFareApprovalForPayment)}
                    disabled={!isAdmin}
                    onChange={(e) =>
                      setCompanySettings({
                        ...companySettings,
                        requireFareApprovalForPayment: e.target.checked,
                      })
                    }
                  />
                }
                label="Require Admin Fare Approval before Final Payment release"
              />
              {isAdmin && (
                <Box sx={{ mt: 2 }}>
                  <Button type="submit" variant="contained" disabled={savingSettings} startIcon={<SaveRoundedIcon />}>
                    {savingSettings ? 'Saving...' : 'Save Company Settings'}
                  </Button>
                </Box>
              )}
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Recent Audit Logs (Admin) */}
      {isAdmin && (
        <Card>
          <CardContent sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                System Audit Trail
              </Typography>
              <Stack direction="row" spacing={1.5}>
                <TextField
                  size="small"
                  placeholder="Search record ID, user, action..."
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  sx={{ width: 220 }}
                />
                <TextField
                  select
                  size="small"
                  label="Module"
                  value={auditModule}
                  onChange={(e) => setAuditModule(e.target.value)}
                  sx={{ minWidth: 165 }}
                >
                  <MenuItem value="">All Modules</MenuItem>
                  {['Auth', 'UserManagement', 'TransportPersons', 'Vehicles', 'Trips', 'Advances', 'Payments', 'Settings', 'System'].map((m) => (
                    <MenuItem key={m} value={m}>
                      {m}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>
            </Box>
            <Divider sx={{ mb: 1.5 }} />
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Timestamp (IST)</TableCell>
                    <TableCell>Staff User</TableCell>
                    <TableCell>Module</TableCell>
                    <TableCell>Action</TableCell>
                    <TableCell>Record ID</TableCell>
                    <TableCell>Remarks</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {auditLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                        No audit logs matched your filter.
                      </TableCell>
                    </TableRow>
                  ) : (
                    auditLogs.map((log) => (
                      <TableRow key={log._id} hover>
                        <TableCell>{formatDateTimeIST(log.createdAt)}</TableCell>
                        <TableCell>
                          {log.userName} ({log.userRole})
                        </TableCell>
                        <TableCell>{log.module}</TableCell>
                        <TableCell>
                          <Chip label={log.action} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>{log.recordId}</TableCell>
                        <TableCell>{log.remarks || '—'}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};
