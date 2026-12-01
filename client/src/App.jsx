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
import { PhaseModulePage } from './pages/Modules/PhaseModulePage';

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

                  <Route
                    path="/transport-persons"
                    element={
                      <PhaseModulePage
                        title="Transport Persons Master"
                        phase={2}
                        metricKey="totalTransportPersons"
                        description="Manage transport partners, bank/UPI details, PAN/GST, and partner-wise ledgers."
                        rules={[
                          'Auto-generated Person ID (TP-XXXX) with duplicate mobile protection',
                          'Linked vehicles, trip history, advance balance, and payment history',
                          'Activate or deactivate partners (inactive partners blocked from new trips)',
                        ]}
                      />
                    }
                  />

                  <Route
                    path="/vehicles"
                    element={
                      <PhaseModulePage
                        title="Vehicle Master"
                        phase={2}
                        metricKey="totalVehicles"
                        description="Manage multiple vehicles per transport person with compliance expiry tracking."
                        rules={[
                          'Each vehicle strictly linked to an existing Transport Person',
                          'Search by vehicle registration number & filter by transport person',
                          'Automated alerts for expiring Insurance, Fitness, Permit, and PUC certificates',
                        ]}
                      />
                    }
                  />

                  <Route
                    path="/trips"
                    element={
                      <PhaseModulePage
                        title="Trip Management & Fare Negotiation"
                        phase={3}
                        metricKey="totalTrips"
                        description="Create and track goods trips with manual fare negotiation and Admin fare approval."
                        rules={[
                          'Final Approved Fare = Negotiated Fare + Additional Charges - Deductions',
                          'Negotiated fare must be entered manually; Google Maps (Phase 4) never sets fares',
                          'Strict status lifecycle (Draft -> Assigned -> In Transit -> Delivered -> Completed / Cancelled)',
                        ]}
                      />
                    }
                  />

                  <Route element={<ProtectedRoute allowedRoles={['Admin', 'Accounts']} />}>
                    <Route
                      path="/advances"
                      element={
                        <PhaseModulePage
                          title="Advance Payment Management"
                          phase={5}
                          metricKey="totalAdvances"
                          description="Record trip-linked advances and unallocated general advances with manual partial allocations."
                          rules={[
                            'Supports multiple advances per trip and unallocated general advances',
                            'Manual advance allocation only — prevents allocating beyond available balance',
                            'Audit-safe tracking using MongoDB Decimal128 & transactions',
                          ]}
                        />
                      }
                    />
                    <Route
                      path="/payments"
                      element={
                        <PhaseModulePage
                          title="Final Payment Management"
                          phase={6}
                          metricKey="totalFinalPayments"
                          description="Record multiple final payments per trip with receipt printing and audit-safe reversals."
                          rules={[
                            'Supports multiple final payments against a single trip',
                            'No permanent deletion — reversals create audited reversal entries',
                            'Duplicate submission prevention and server-side balance verification',
                          ]}
                        />
                      }
                    />
                    <Route
                      path="/settlements"
                      element={
                        <PhaseModulePage
                          title="Fare Settlement"
                          phase={6}
                          metricKey="pendingOutstanding"
                          description="Trip-wise & person-wise settlement calculation: Approved Fare - Allocated Advances - Final Payments."
                          rules={[
                            'Unallocated general advances remain separate from trip outstanding balances',
                            'Automatic settlement status classification (Pending, Partially Paid, Fully Paid, Overpaid)',
                            'Person-wise and trip-wise settlement reconciliation',
                          ]}
                        />
                      }
                    />
                    <Route
                      path="/ledger"
                      element={
                        <PhaseModulePage
                          title="Transport Person Ledger"
                          phase={7}
                          description="Chronological financial ledger with running Debit/Credit balance and Excel/PDF export."
                          rules={[
                            'Chronological entries for Trip Fare, Trip Advance, General Advance, Allocation, Payment, Reversal',
                            'Clear separation of earned fare, paid cash, unallocated advances, and net balance',
                            'Date range filtering with Excel and PDF exports',
                          ]}
                        />
                      }
                    />
                  </Route>

                  <Route
                    path="/reports"
                    element={
                      <PhaseModulePage
                        title="Operational & Financial Reports"
                        phase={7}
                        description="16 comprehensive MongoDB-backed operational, trip, advance, settlement, and expense reports."
                        rules={[
                          'Trip Register, Distance Report, Trip-wise Fare & Monthly Expense Reports',
                          'Advance, General Advance, Unallocated Balance & Pending Outstanding Reports',
                          'Export any filtered report to Excel, PDF, or print-ready layout',
                        ]}
                      />
                    }
                  />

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
