import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { MainLayout } from './layouts/MainLayout';
import { LoginPage } from './pages/Auth/LoginPage';
import { DashboardPage } from './pages/Dashboard/DashboardPage';
import { UsersPage } from './pages/Users/UsersPage';
import { SettingsPage } from './pages/Settings/SettingsPage';
import { TransportPersonsPage } from './pages/TransportPersons/TransportPersonsPage';
import { VehiclesPage } from './pages/Vehicles/VehiclesPage';
import { TripsPage } from './pages/Trips/TripsPage';
import { AdvancesPage } from './pages/Advances/AdvancesPage';
import { PaymentsPage } from './pages/Payments/PaymentsPage';
import { SettlementsPage } from './pages/Settlements/SettlementsPage';
import { LedgerPage } from './pages/Ledger/LedgerPage';
import { ReportsPage } from './pages/Reports/ReportsPage';
import { InvoicesPage } from './pages/Invoices/InvoicesPage';

export function App() {
  return (
    <AppThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route element={<ProtectedRoute />}>
                <Route element={<MainLayout />}>
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/dashboard" element={<DashboardPage />} />

                  <Route path="/transport-persons" element={<TransportPersonsPage />} />
                  <Route path="/vehicles" element={<VehiclesPage />} />
                  <Route path="/trips" element={<TripsPage />} />
                  <Route path="/invoices" element={<InvoicesPage />} />

                  <Route element={<ProtectedRoute allowedRoles={['Admin', 'Accounts']} />}>
                    <Route path="/advances" element={<AdvancesPage />} />
                    <Route path="/payments" element={<PaymentsPage />} />
                    <Route path="/settlements" element={<SettlementsPage />} />
                    <Route path="/ledger" element={<LedgerPage />} />
                  </Route>

                  <Route path="/reports" element={<ReportsPage />} />

                  <Route element={<ProtectedRoute allowedRoles={['Admin']} />}>
                    <Route path="/users" element={<UsersPage />} />
                  </Route>

                  <Route path="/settings" element={<SettingsPage />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </AppThemeProvider>
  );
}

export default App;
