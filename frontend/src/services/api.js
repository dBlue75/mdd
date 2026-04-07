import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

const api = axios.create({
  baseURL:         `${BASE_URL}/api`,
  timeout:         30000,
  withCredentials: true,  // Send the httpOnly ds_jwt cookie on every request
  headers:         { 'Content-Type': 'application/json' },
});

// Redirect to login on 401 — cookie is cleared server-side on logout
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  login:  (email, password) => api.post('/auth/login',  { email, password }),
  logout: ()               => api.post('/auth/logout'),
  me:     ()               => api.get('/auth/me'),
};

export const checksAPI = {
  submit: (domain) => api.post('/checks', { domain }),
};

export const casesAPI = {
  list:     (params)               => api.get('/cases', { params }),
  get:      (id)                   => api.get(`/cases/${id}`),
  pdfUrl:   (id)                   => `${BASE_URL}/api/cases/${id}/pdf`,
  decision: (id, decision, notes)  => api.post(`/cases/${id}/decision`, { decision, notes }),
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
