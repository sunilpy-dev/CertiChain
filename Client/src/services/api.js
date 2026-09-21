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

  // Academic Corrections (Step 4)
  listAcademicCorrections: (params = {}) => {
    const query = new URLSearchParams();
    if (params.status) query.append('status', params.status);
    if (params.departmentId) query.append('departmentId', params.departmentId);
    if (params.institutionId) query.append('institutionId', params.institutionId);
    const queryString = query.toString() ? `?${query.toString()}` : '';
    return request(`/academic-corrections${queryString}`);
  },

  getAcademicCorrection: (id) => request(`/academic-corrections/${id}`),

  createAcademicCorrection: (data) =>
    request('/academic-corrections', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  verifyAcademicCorrection: (id) =>
    request(`/academic-corrections/${id}/verify`, {
      method: 'POST',
    }),

  rejectAcademicCorrection: (id, reason) =>
    request(`/academic-corrections/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  approveAcademicCorrection: (id) =>
    request(`/academic-corrections/${id}/approve`, {
      method: 'POST',
    }),

  // Phase 5: Certificate Generation & Download
  generateCertificate: (requestId) =>
    request(`/certificate-requests/${requestId}/generate`, {
      method: 'POST',
    }),

  getMyCertificates: () => request('/certificates/my'),

  getCertificateById: (certificateId) => request(`/certificates/${certificateId}`),

  // Phase 8: Public unauthenticated certificate verification
  verifyPublicCertificate: (certificateId) =>
    request(`/certificates/public/verify/${encodeURIComponent(certificateId)}`),

  recordBlockchainTransaction: (certificateId, data) =>
    request(`/certificates/${certificateId}/record-blockchain-tx`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  recordRevocationTransaction: (certificateId, data) =>
    request(`/certificates/${certificateId}/record-revocation-tx`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),


  downloadCertificatePdf: async (certificateId, filename) => {
    const token = tokenStorage.get();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const res = await fetch(`${API_BASE}/certificates/${certificateId}/download`, { headers });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.error?.message || 'Failed to download certificate PDF');
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || `${certificateId}.pdf`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },

  // Departments
  listDepartments: (institutionId) => {
    const query = institutionId ? `?institutionId=${encodeURIComponent(institutionId)}` : '';
    return request(`/departments${query}`);
  },

  // Student Registry & Provisioning
  listStudents: (params = {}) => {
    const query = new URLSearchParams();
    if (params.institutionId) query.append('institutionId', params.institutionId);
    if (params.departmentId) query.append('departmentId', params.departmentId);
    const queryString = query.toString() ? `?${query.toString()}` : '';
    return request(`/students${queryString}`);
  },

  provisionStudent: (studentData) =>
    request('/students', {
      method: 'POST',
      body: JSON.stringify(studentData),
    }),

  // Platform Admin
  listInstitutions: () => request('/admin/institutions'),

  createInstitution: (institutionData) =>
    request('/admin/institutions', {
      method: 'POST',
      body: JSON.stringify(institutionData),
    }),

  updateInstitution: (id, institutionData) =>
    request(`/admin/institutions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(institutionData),
    }),

  listAdminDepartments: (institutionId) => {
    const query = institutionId ? `?institutionId=${encodeURIComponent(institutionId)}` : '';
    return request(`/admin/departments${query}`);
  },

  createDepartment: (departmentData) =>
    request('/admin/departments', {
      method: 'POST',
      body: JSON.stringify(departmentData),
    }),

  listUsers: (params = {}) => {
    const query = new URLSearchParams();
    if (params.role) query.append('role', params.role);
    if (params.institutionId) query.append('institutionId', params.institutionId);
    const queryString = query.toString() ? `?${query.toString()}` : '';
    return request(`/admin/users${queryString}`);
  },

  provisionAuthority: (userData) =>
    request('/admin/users', {
      method: 'POST',
      body: JSON.stringify(userData),
    }),

  getSystemStats: () => request('/admin/stats'),

  // PDF Inspector
  inspectCertificatePdf: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const token = tokenStorage.get();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const res = await fetch(`${API_BASE}/certificates/inspect`, {
      method: 'POST',
      headers,
      body: formData,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const error = new Error(data?.error?.message || 'PDF inspection failed.');
      error.status = res.status;
      error.code = data?.error?.code;
      throw error;
    }
    return data;
  },
};
