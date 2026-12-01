import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import LoginRoundedIcon from '@mui/icons-material/LoginRounded';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../../layouts/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage } from '../../services/api';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid company email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@transvance.in', password: 'Password@123' },
  { label: 'Operations', email: 'ops@transvance.in', password: 'Password@123' },
  { label: 'Accounts', email: 'accounts@transvance.in', password: 'Password@123' },
];

export const LoginPage = () => {
  const { isAuthenticated, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  if (isAuthenticated) {
    const dest = location.state?.from?.pathname || '/dashboard';
    return <Navigate to={dest} replace />;
  }

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const loggedUser = await login(values);
      showToast(`Welcome back, ${loggedUser.name} (${loggedUser.role})`, 'success');
      const dest = location.state?.from?.pathname || '/dashboard';
      navigate(dest, { replace: true });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Unable to sign in. Check your credentials.'));
    }
  };

  const fillDemoAccount = (acct) => {
    setValue('email', acct.email, { shouldValidate: true });
    setValue('password', acct.password, { shouldValidate: true });
    setServerError('');
  };

  return (
    <AuthLayout>
      <Card sx={{ width: '100%', maxWidth: 440, p: 1.5, boxShadow: '0 14px 40px rgba(15,41,74,0.1)' }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2, mb: 2.5 }}>
            <img src="/logo/transvance-logo.svg" alt="TransVance" style={{ width: 34, height: 34 }} />
            <Box>
              <Typography variant="h6" fontWeight={800}>
                Sign in to TransVance
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Authorized Internal Staff Access Only
              </Typography>
            </Box>
          </Box>

          {serverError && (
            <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2 }}>
              {serverError}
            </Alert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <Stack spacing={2.2}>
              <TextField
                label="Staff Email"
                type="email"
                fullWidth
                autoComplete="email"
                placeholder="name@transvance.in"
                {...register('email')}
                error={Boolean(errors.email)}
                helperText={errors.email?.message}
              />

              <TextField
                label="Password"
                type={showPassword ? 'text' : 'password'}
                fullWidth
                autoComplete="current-password"
                {...register('password')}
                error={Boolean(errors.password)}
                helperText={errors.password?.message}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowPassword((prev) => !prev)}
                        edge="end"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <Button
                type="submit"
                variant="contained"
                size="large"
                fullWidth
                disabled={isSubmitting}
                startIcon={<LoginRoundedIcon />}
                sx={{ py: 1.3, fontSize: '0.95rem' }}
              >
                {isSubmitting ? 'Authenticating...' : 'Sign In'}
              </Button>
            </Stack>
          </form>

          <Divider sx={{ my: 3 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={600}>
              QUICK DEMO STAFF LOGIN
            </Typography>
          </Divider>

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap justifyContent="center">
            {DEMO_ACCOUNTS.map((acct) => (
              <Chip
                key={acct.role || acct.label}
                label={`Fill ${acct.label}`}
                onClick={() => fillDemoAccount(acct)}
                variant="outlined"
                color="primary"
                clickable
                size="small"
                sx={{ fontWeight: 600 }}
              />
            ))}
          </Stack>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', textAlign: 'center', mt: 1.5 }}
          >
            Demo credentials use MongoDB-seeded accounts (`Password@123`).
          </Typography>
        </CardContent>
      </Card>
    </AuthLayout>
  );
};
