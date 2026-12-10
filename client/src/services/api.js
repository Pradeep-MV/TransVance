import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('transvance_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    const config = error?.config;

    // Retry once on transient proxy startup/reset errors (502/503/504)
    if ([502, 503, 504].includes(status) && config && !config._retried) {
      config._retried = true;
      await new Promise((resolve) => setTimeout(resolve, 900));
      return api(config);
    }

    if (status === 401 && !config?.url?.includes('/auth/login')) {
      localStorage.removeItem('transvance_token');
      localStorage.removeItem('transvance_user');
      window.dispatchEvent(new Event('transvance:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export const extractErrorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
  if (err?.response?.data?.message) return err.response.data.message;
  if ([502, 503, 504].includes(err?.response?.status)) {
    return 'Backend server is starting up. Please make sure "npm run dev" is running in server/ and try again.';
  }
  return err?.message || fallback;
};

export const authApi = {
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  updateProfile: (payload) => api.put('/auth/profile', payload).then((r) => r.data),
  changePassword: (payload) => api.put('/auth/change-password', payload).then((r) => r.data),
};

export const dashboardApi = {
  getSummary: (params) => api.get('/dashboard/summary', { params }).then((r) => r.data),
  getCharts: (params) => api.get('/dashboard/charts', { params }).then((r) => r.data),
  getRecentActivity: (params) => api.get('/dashboard/recent-activity', { params }).then((r) => r.data),
  search: (q) => api.get('/dashboard/search', { params: { q } }).then((r) => r.data),
};

export const userApi = {
  list: (params) => api.get('/users', { params }).then((r) => r.data),
  create: (payload) => api.post('/users', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/users/${id}`, payload).then((r) => r.data),
  toggleStatus: (id, isActive) =>
    api.patch(`/users/${id}/status`, { isActive }).then((r) => r.data),
};

export const notificationApi = {
  list: () => api.get('/notifications').then((r) => r.data),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.patch('/notifications/read-all').then((r) => r.data),
};

export const settingsApi = {
  get: () => api.get('/settings').then((r) => r.data),
  update: (payload) => api.put('/settings', payload).then((r) => r.data),
  getAuditLogs: (params = {}) =>
    api.get('/settings/audit-logs', { params }).then((r) => r.data),
};

export const transportPersonApi = {
  list: (params) => api.get('/transport-persons', { params }).then((r) => r.data),
  getById: (id) => api.get(`/transport-persons/${id}`).then((r) => r.data),
  create: (payload) => api.post('/transport-persons', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/transport-persons/${id}`, payload).then((r) => r.data),
  toggleStatus: (id, status) =>
    api.patch(`/transport-persons/${id}/status`, { status }).then((r) => r.data),
};

export const vehicleApi = {
  list: (params) => api.get('/vehicles', { params }).then((r) => r.data),
  getById: (id) => api.get(`/vehicles/${id}`).then((r) => r.data),
  create: (payload) => api.post('/vehicles', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/vehicles/${id}`, payload).then((r) => r.data),
  toggleStatus: (id, status) =>
    api.patch(`/vehicles/${id}/status`, { status }).then((r) => r.data),
};

export const tripApi = {
  list: (params) => api.get('/trips', { params }).then((r) => r.data),
  getAccountsAssignees: () => api.get('/trips/accounts-assignees').then((r) => r.data),
  getById: (id) => api.get(`/trips/${id}`).then((r) => r.data),
  create: (payload) => api.post('/trips', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/trips/${id}`, payload).then((r) => r.data),
  delete: (id) => api.delete(`/trips/${id}`).then((r) => r.data),
  assignAccounts: (id, payload) =>
    api.patch(`/trips/${id}/assign-accounts`, payload).then((r) => r.data),
  updateStatus: (id, payload) => api.patch(`/trips/${id}/status`, payload).then((r) => r.data),
  approveFare: (id, payload) => api.post(`/trips/${id}/approve-fare`, payload).then((r) => r.data),
  uploadDocument: (id, formData) =>
    api
      .post(`/trips/${id}/documents`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data),
  downloadDocument: (id, docId) =>
    api.get(`/trips/${id}/documents/${docId}`, { responseType: 'blob' }),
};

export const invoiceApi = {
  list: (params) => api.get('/invoices', { params }).then((r) => r.data),
  getById: (id) => api.get(`/invoices/${id}`).then((r) => r.data),
  getByTripId: (tripId) => api.get(`/invoices/trip/${tripId}`).then((r) => r.data),
  authorizeDownload: (id) => api.get(`/invoices/${id}/download`).then((r) => r.data),
  syncAll: () => api.post('/invoices/sync').then((r) => r.data),
};

export const mapsApi = {
  getStatus: () => api.get('/maps/status').then((r) => r.data),
  autocomplete: (input) => api.get('/maps/places/autocomplete', { params: { input } }).then((r) => r.data),
  placeDetails: (placeId) => api.get('/maps/places/details', { params: { placeId } }).then((r) => r.data),
  calculateRoute: (payload) => api.post('/maps/route', payload).then((r) => r.data),
};

export const advanceApi = {
  list: (params) => api.get('/advances', { params }).then((r) => r.data),
  getById: (id) => api.get(`/advances/${id}`).then((r) => r.data),
  create: (payload) => api.post('/advances', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/advances/${id}`, payload).then((r) => r.data),
  allocate: (id, payload) => api.post(`/advances/${id}/allocate`, payload).then((r) => r.data),
  reverse: (id, reason) => api.post(`/advances/${id}/reverse`, { reason }).then((r) => r.data),
};

export const paymentApi = {
  list: (params) => api.get('/payments', { params }).then((r) => r.data),
  create: (payload) => api.post('/payments', payload).then((r) => r.data),
  reverse: (id, reason) => api.post(`/payments/${id}/reverse`, { reason }).then((r) => r.data),
};

export const settlementApi = {
  list: (params) => api.get('/settlements', { params }).then((r) => r.data),
  getTrip: (tripId) => api.get(`/settlements/${tripId}`).then((r) => r.data),
  getPerson: (personId) => api.get(`/settlements/person/${personId}`).then((r) => r.data),
};

export const ledgerApi = {
  getPersonLedger: (personId, params) =>
    api.get(`/ledger/person/${personId}`, { params }).then((r) => r.data),
};

export const reportApi = {
  generate: (reportKey, params) =>
    api.get(`/reports/generate/${reportKey}`, { params }).then((r) => r.data),
};

export default api;
