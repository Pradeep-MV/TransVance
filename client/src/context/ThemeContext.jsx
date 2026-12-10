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
            main: mode === 'light' ? '#0A192F' : '#38BDF8',
            light: '#16355E',
            dark: '#061124',
          },
          secondary: {
            main: '#2563EB',
            light: '#60A5FA',
            dark: '#1D4ED8',
          },
          info: {
            main: '#0284C7',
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
            default: mode === 'light' ? '#F3F6FB' : '#080F1D',
            paper: mode === 'light' ? '#FFFFFF' : '#0F1A2E',
          },
          divider: mode === 'light' ? '#D8E2F0' : '#1E2F4D',
        },
        shape: {
          borderRadius: 14,
        },
        typography: {
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          h4: { fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif", fontWeight: 800, letterSpacing: '-0.025em' },
          h5: { fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif", fontWeight: 800, letterSpacing: '-0.02em' },
          h6: { fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif", fontWeight: 700, letterSpacing: '-0.015em' },
          subtitle1: { fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif", fontWeight: 700 },
          button: { textTransform: 'none', fontWeight: 600, letterSpacing: '0.01em' },
        },
        components: {
          MuiCard: {
            styleOverrides: {
              root: {
                backgroundImage: 'none',
                borderRadius: 16,
                border: mode === 'light' ? '1px solid #D8E2F0' : '1px solid #1E2F4D',
                boxShadow:
                  mode === 'light'
                    ? '0 2px 12px rgba(6, 17, 36, 0.045)'
                    : '0 4px 16px rgba(0, 0, 0, 0.35)',
                transition: 'box-shadow 0.2s ease, border-color 0.2s ease',
              },
            },
          },
          MuiButton: {
            styleOverrides: {
              root: {
                borderRadius: 11,
                paddingLeft: 18,
                paddingRight: 18,
                fontWeight: 600,
              },
              containedPrimary: {
                background:
                  mode === 'light'
                    ? 'linear-gradient(135deg, #0A192F 0%, #1D4ED8 100%)'
                    : 'linear-gradient(135deg, #2563EB 0%, #0EA5E9 100%)',
                boxShadow:
                  mode === 'light'
                    ? '0 4px 0 #061124, 0 10px 20px rgba(29, 78, 216, 0.24)'
                    : '0 4px 0 #1E3A8A, 0 10px 20px rgba(14, 165, 233, 0.22)',
                transition: 'transform 0.14s ease, box-shadow 0.14s ease',
                '&:hover': {
                  background:
                    mode === 'light'
                      ? 'linear-gradient(135deg, #061124 0%, #1E40AF 100%)'
                      : 'linear-gradient(135deg, #1D4ED8 0%, #0284C7 100%)',
                  transform: 'translateY(-1px)',
                  boxShadow:
                    mode === 'light'
                      ? '0 5px 0 #061124, 0 14px 24px rgba(29, 78, 216, 0.32)'
                      : '0 5px 0 #1E3A8A, 0 14px 24px rgba(14, 165, 233, 0.3)',
                },
                '&:active': {
                  transform: 'translateY(2px)',
                  boxShadow:
                    mode === 'light'
                      ? '0 2px 0 #061124, 0 4px 10px rgba(29, 78, 216, 0.2)'
                      : '0 2px 0 #1E3A8A, 0 4px 10px rgba(14, 165, 233, 0.2)',
                },
              },
            },
          },
          MuiOutlinedInput: {
            styleOverrides: {
              root: {
                borderRadius: 11,
                transition: 'box-shadow 0.18s ease',
                '&.Mui-focused': {
                  boxShadow: '0 0 0 3px rgba(37, 99, 235, 0.12)',
                },
              },
            },
          },
          MuiTableHead: {
            styleOverrides: {
              root: {
                backgroundColor: mode === 'light' ? '#F0F5FF' : '#13213B',
              },
            },
          },
          MuiTableRow: {
            styleOverrides: {
              root: {
                '&.MuiTableRow-hover:hover': {
                  backgroundColor: mode === 'light' ? '#F7FAFF' : 'rgba(56, 189, 248, 0.05)',
                },
              },
            },
          },
          MuiTableCell: {
            styleOverrides: {
              head: {
                fontWeight: 700,
                fontSize: '0.72rem',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: mode === 'light' ? '#1E3A5F' : '#93C5FD',
                borderBottom: mode === 'light' ? '1.5px solid #D8E2F0' : '1.5px solid #1E2F4D',
              },
            },
          },
          MuiDialog: {
            styleOverrides: {
              paper: {
                borderRadius: 18,
                border: mode === 'light' ? '1px solid #D8E2F0' : '1px solid #1E2F4D',
                boxShadow: '0 24px 60px rgba(6, 17, 36, 0.22)',
              },
            },
          },
          MuiChip: {
            styleOverrides: {
              root: {
                fontWeight: 600,
                borderRadius: 8,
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
