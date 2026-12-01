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
  (error) => {
    const status = error?.response?.status;
    if (status === 401 && !error.config?.url?.includes('/auth/login')) {
      localStorage.removeItem('transvance_token');
      localStorage.removeItem('transvance_user');
      window.dispatchEvent(new Event('transvance:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export const extractErrorMessage = (err, fallback = 'Something went wrong. Please try again.') =>
  err?.response?.data?.message || err?.message || fallback;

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
  getAuditLogs: (limit = 15) => api.get('/settings/audit-logs', { params: { limit } }).then((r) => r.data),
};

export default api;
