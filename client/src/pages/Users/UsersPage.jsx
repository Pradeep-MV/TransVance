import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  MenuItem,
  Pagination,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import PersonAddRoundedIcon from '@mui/icons-material/PersonAddRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { extractErrorMessage, userApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { formatDateTimeIST } from '../../utils/formatters';
import { EmptyState, ErrorBanner, TableSkeleton } from '../../components/common/StateFeedback';

const userFormSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required'),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
    .optional()
    .or(z.literal('')),
  role: z.enum(['Admin', 'Operations', 'Accounts']),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .optional()
    .or(z.literal('')),
});

export const UsersPage = () => {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(userFormSchema),
    defaultValues: { name: '', email: '', mobile: '', role: 'Operations', password: '' },
  });

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await userApi.list({
        search,
        role: roleFilter,
        status: statusFilter,
        page,
        limit: 10,
      });
      setUsers(res.data || []);
      setMeta(res.meta || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load staff users'));
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter, page]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openCreateDialog = () => {
    setEditingUser(null);
    reset({ name: '', email: '', mobile: '', role: 'Operations', password: '' });
    setDialogOpen(true);
  };

  const openEditDialog = (u) => {
    setEditingUser(u);
    reset({
      name: u.name,
      email: u.email,
      mobile: u.mobile || '',
      role: u.role,
      password: '',
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values) => {
    if (!editingUser && (!values.password || values.password.length < 6)) {
      showToast('Password (min 6 characters) is required when creating a new user.', 'error');
      return;
    }

    try {
      if (editingUser) {
        const payload = { ...values };
        if (!payload.password) delete payload.password;
        await userApi.update(editingUser._id, payload);
        showToast(`Updated staff user ${values.name}`, 'success');
      } else {
        await userApi.create(values);
        showToast(`Created staff account for ${values.name}`, 'success');
      }
      setDialogOpen(false);
      await loadUsers();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to save user'), 'error');
    }
  };

  const handleToggleStatus = async (u) => {
    try {
      await userApi.toggleStatus(u._id, !u.isActive);
      showToast(`${u.name} is now ${!u.isActive ? 'Active' : 'Inactive'}`, 'success');
      await loadUsers();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to change user status'), 'error');
    }
  };

  return (
    <Box>
      <div className="tv-page-header">
        <Box>
          <Typography variant="h5" fontWeight={800}>
            User Management
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Internal staff accounts & backend role-based access control (Admin, Operations, Accounts)
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<PersonAddRoundedIcon />} onClick={openCreateDialog}>
          Add Staff User
        </Button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadUsers} />}

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2.5 }}>
            <TextField
              size="small"
              placeholder="Search by ID, name, email, mobile..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              sx={{ flex: 1 }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRoundedIcon fontSize="small" />
                  </InputAdornment>
                ),
              }}
            />
            <TextField
              select
              size="small"
              label="Role"
              value={roleFilter}
              onChange={(e) => {
                setPage(1);
                setRoleFilter(e.target.value);
              }}
              sx={{ minWidth: 150 }}
            >
              <MenuItem value="">All Roles</MenuItem>
              <MenuItem value="Admin">Admin</MenuItem>
              <MenuItem value="Operations">Operations</MenuItem>
              <MenuItem value="Accounts">Accounts</MenuItem>
            </TextField>
            <TextField
              select
              size="small"
              label="Status"
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              sx={{ minWidth: 140 }}
            >
              <MenuItem value="">All Status</MenuItem>
              <MenuItem value="active">Active</MenuItem>
              <MenuItem value="inactive">Inactive</MenuItem>
            </TextField>
          </Stack>

          {loading ? (
            <TableSkeleton rows={5} columns={6} />
          ) : users.length === 0 ? (
            <EmptyState title="No staff users found" />
          ) : (
            <>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>User ID</TableCell>
                      <TableCell>Staff Name</TableCell>
                      <TableCell>Email & Mobile</TableCell>
                      <TableCell>Role</TableCell>
                      <TableCell>Last Login (IST)</TableCell>
                      <TableCell>Active</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {users.map((u) => {
                      const isSelf = String(u._id) === String(currentUser?.id);
                      return (
                        <TableRow key={u._id} hover>
                          <TableCell sx={{ fontWeight: 700 }}>{u.userId}</TableCell>
                          <TableCell>
                            <Typography variant="body2" fontWeight={600}>
                              {u.name} {isSelf && <Chip label="You" size="small" sx={{ ml: 0.5, height: 18 }} />}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">{u.email}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              {u.mobile || '—'}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={u.role}
                              size="small"
                              color={u.role === 'Admin' ? 'primary' : u.role === 'Accounts' ? 'info' : 'secondary'}
                              variant="outlined"
                            />
                          </TableCell>
                          <TableCell>{formatDateTimeIST(u.lastLoginAt)}</TableCell>
                          <TableCell>
                            <Switch
                              checked={u.isActive}
                              disabled={isSelf}
                              onChange={() => handleToggleStatus(u)}
                              size="small"
                              color="success"
                            />
                          </TableCell>
                          <TableCell align="right">
                            <Tooltip title="Edit User">
                              <IconButton size="small" onClick={() => openEditDialog(u)}>
                                <EditRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>

              {meta.totalPages > 1 && (
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
                  <Pagination
                    count={meta.totalPages}
                    page={meta.page}
                    onChange={(_, p) => setPage(p)}
                    color="primary"
                    size="small"
                  />
                </Box>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Staff Modal */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>
          {editingUser ? `Edit Staff User (${editingUser.userId})` : 'Create New Staff Account'}
        </DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <DialogContent dividers>
            <Stack spacing={2}>
              <TextField
                label="Full Name"
                fullWidth
                {...register('name')}
                error={Boolean(errors.name)}
                helperText={errors.name?.message}
              />
              <TextField
                label="Company Email"
                type="email"
                fullWidth
                {...register('email')}
                error={Boolean(errors.email)}
                helperText={errors.email?.message}
              />
              <TextField
                label="Mobile Number (10 digits)"
                fullWidth
                placeholder="98XXXXXXXX"
                {...register('mobile')}
                error={Boolean(errors.mobile)}
                helperText={errors.mobile?.message}
              />
              <TextField
                select
                label="ERP Role"
                fullWidth
                defaultValue={editingUser?.role || 'Operations'}
                {...register('role')}
                error={Boolean(errors.role)}
                helperText={errors.role?.message}
              >
                <MenuItem value="Admin">Admin (Full ERP & Approvals)</MenuItem>
                <MenuItem value="Operations">Operations (Persons, Vehicles & Trips)</MenuItem>
                <MenuItem value="Accounts">Accounts (Advances, Payments & Settlements)</MenuItem>
              </TextField>
              <TextField
                label={editingUser ? 'New Password (leave blank to keep unchanged)' : 'Initial Password'}
                type="password"
                fullWidth
                {...register('password')}
                error={Boolean(errors.password)}
                helperText={errors.password?.message}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : editingUser ? 'Save Changes' : 'Create User'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};
