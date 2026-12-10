import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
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

  return (
    <AuthLayout>
      <Card
        sx={{
          width: '100%',
          maxWidth: 450,
          p: 2,
          borderRadius: 4,
          boxShadow: '0 22px 50px rgba(6, 17, 36, 0.12)',
          borderTop: '4px solid #0A192F',
        }}
      >
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.4, mb: 3 }}>
            <Box
              sx={{
                p: 1,
                borderRadius: 2.5,
                bgcolor: '#EFF6FF',
                border: '1px solid #DBEAFE',
                display: 'flex',
              }}
            >
              <img src="/logo/transvance-logo.svg" alt="TransVance" style={{ width: 32, height: 32 }} />
            </Box>
            <Box>
              <Typography variant="h5" fontWeight={800}>
                Staff Sign In
              </Typography>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                TransVance Operations & Accounts Portal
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

          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', textAlign: 'center', mt: 2.5 }}
          >
            Contact your System Administrator if you need account access or a password reset.
          </Typography>
        </CardContent>
      </Card>
    </AuthLayout>
  );
};
