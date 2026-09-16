const API_BASE = '/api';

export const tokenStorage = {
  get: () => localStorage.getItem('certichain_token'),
  set: (token) => localStorage.setItem('certichain_token', token),
  clear: () => localStorage.removeItem('certichain_token'),
};

const request = async (endpoint, options = {}) => {
  const token = tokenStorage.get();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(data?.error?.message || `HTTP ${response.status}: Request failed`);
    error.status = response.status;
    error.code = data?.error?.code;
    error.details = data?.error?.details;
    throw error;
  }

  return data;
};

export const api = {
  // Health
  checkHealth: () => request('/health'),

  // Auth
  login: async (email, password) => {
    const data = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (data.token) {
      tokenStorage.set(data.token);
    }
    return data;
  },

  getMe: () => request('/auth/me'),

  logout: () => {
    tokenStorage.clear();
  },

  // Student Profile
  getStudentProfile: () => request('/students/me'),

  // Certificate Requests
  listCertificateRequests: (params = {}) => {
    const query = new URLSearchParams();
    if (params.status) query.append('status', params.status);
    if (params.departmentId) query.append('departmentId', params.departmentId);
    const queryString = query.toString() ? `?${query.toString()}` : '';
    return request(`/certificate-requests${queryString}`);
  },

  getCertificateRequest: (id) => request(`/certificate-requests/${id}`),

  createCertificateRequest: (data) =>
    request('/certificate-requests', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  verifyCertificateRequest: (id) =>
    request(`/certificate-requests/${id}/verify`, {
      method: 'POST',
    }),

  rejectCertificateRequest: (id, reason) =>
    request(`/certificate-requests/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  approveCertificateRequest: (id) =>
    request(`/certificate-requests/${id}/approve`, {
      method: 'POST',
    }),
};
