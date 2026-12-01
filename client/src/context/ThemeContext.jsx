import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createTheme, ThemeProvider, CssBaseline } from '@mui/material';

const ThemeContext = createContext(null);

export const AppThemeProvider = ({ children }) => {
  const [mode, setMode] = useState(() => localStorage.getItem('transvance_theme') || 'light');

  useEffect(() => {
    localStorage.setItem('transvance_theme', mode);
    document.documentElement.setAttribute('data-theme', mode);
  }, [mode]);

  const toggleTheme = () => {
    setMode((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: {
            main: mode === 'light' ? '#0F294A' : '#3B82F6',
            light: '#1E3A5F',
            dark: '#091B33',
          },
          secondary: {
            main: '#1D4ED8',
          },
          info: {
            main: '#0D9488',
          },
          success: {
            main: '#16A34A',
          },
          warning: {
            main: '#D97706',
          },
          error: {
            main: '#DC2626',
          },
          background: {
            default: mode === 'light' ? '#F4F6FA' : '#0B1220',
            paper: mode === 'light' ? '#FFFFFF' : '#111C30',
          },
          divider: mode === 'light' ? '#E2E8F0' : '#23324D',
        },
        shape: {
          borderRadius: 12,
        },
        typography: {
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          h4: { fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif", fontWeight: 700 },
          h5: { fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif", fontWeight: 700 },
          h6: { fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif", fontWeight: 700 },
          button: { textTransform: 'none', fontWeight: 600 },
        },
        components: {
          MuiCard: {
            styleOverrides: {
              root: {
                backgroundImage: 'none',
                borderRadius: 14,
                border: mode === 'light' ? '1px solid #E2E8F0' : '1px solid #23324D',
                boxShadow:
                  mode === 'light'
                    ? '0 1px 3px rgba(15, 41, 74, 0.06)'
                    : '0 1px 4px rgba(0, 0, 0, 0.3)',
              },
            },
          },
          MuiButton: {
            styleOverrides: {
              root: {
                borderRadius: 10,
                paddingLeft: 16,
                paddingRight: 16,
              },
            },
          },
          MuiTableCell: {
            styleOverrides: {
              head: {
                fontWeight: 700,
                fontSize: '0.75rem',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              },
            },
          },
        },
      }),
    [mode]
  );

  return (
    <ThemeContext.Provider value={{ mode, toggleTheme }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemeContext.Provider>
  );
};

export const useAppTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useAppTheme must be used inside AppThemeProvider');
  return ctx;
};
