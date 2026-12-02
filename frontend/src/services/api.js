import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

const api = axios.create({
  baseURL:         `${BASE_URL}/api`,
  timeout:         30000,
  withCredentials: true,  // Send the httpOnly mdd_jwt cookie on every request
  headers:         { 'Content-Type': 'application/json' },
});

// When a non-auth API call returns 401 (session expired), notify AuthContext to clear the user.
// AuthContext registers this handler on mount; ProtectedRoute then redirects via React Router
// (no full page reload — unlike window.location.href).
let _onUnauthorized = null;
export function setUnauthorizedHandler(fn) { _onUnauthorized = fn; }

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const is401 = err.response?.status === 401;
    const isAuthEndpoint = err.config?.url?.includes('/auth/');
    if (is401 && !isAuthEndpoint) {
      _onUnauthorized?.();
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  login:  (email, password) => api.post('/auth/login',  { email, password }),
  logout: ()               => api.post('/auth/logout'),
  me:     ()               => api.get('/auth/me'),
  refresh: ()              => api.post('/auth/refresh'),
};

export const checksAPI = {
  submit: (domain, enableMonitoring = false) => api.post('/checks', { domain, enableMonitoring }),
};

export const casesAPI = {
  list:     (params)               => api.get('/cases', { params }),
  get:      (id)                   => api.get(`/cases/${id}`),
  pdfUrl:   (id)                   => `${BASE_URL}/api/cases/${id}/pdf`,
  decision: (id, decision, notes)  => api.post(`/cases/${id}/decision`, { decision, notes }),
  annotate: (id, note)             => api.post(`/cases/${id}/annotation`, { note }),
};

export const adminAPI = {
  dashboard: () => api.get('/admin/dashboard'),
  users:     () => api.get('/admin/users'),
  createUser:(data) => api.post('/admin/users', data),
  deleteUser:(id)   => api.delete(`/admin/users/${id}`),
  auditLog:  (params) => api.get('/admin/audit-log', { params }),
};

export const analyticsAPI = {
  dashboard: () => api.get('/analytics/dashboard'),
};

export default api;
