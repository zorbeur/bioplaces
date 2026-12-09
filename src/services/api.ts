export const API_BASE = '/api';

let inMemoryAuthToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  inMemoryAuthToken = token;
};

export const getAuthToken = (): string | null => inMemoryAuthToken;

export const apiFetch = async (endpoint: string, options: RequestInit = {}) => {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');

  if (inMemoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `API Error: ${response.status}`);
  }

  return response.status === 204 ? null : response.json();
};

export const AuthService = {
  getAdminStatus: (): Promise<{ adminClaimed: boolean; requiresPasscode: boolean }> =>
    apiFetch('/auth/admin-status'),
  claimAdmin: async (data: { name: string; email: string; password: string; passcode?: string }) => {
    const res = await apiFetch('/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res?.token) setAuthToken(res.token);
    return res?.user ?? res;
  },
  login: async (data: { email: string; password: string }) => {
    const res = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res?.token) setAuthToken(res.token);
    return res?.user ?? res;
  },
  register: async (data: any) => {
    const res = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res?.token) setAuthToken(res.token);
    return res?.user ?? res;
  },
  getGoogleConfig: (): Promise<{ configured?: boolean; isConfigured?: boolean; redirectUri?: string }> =>
    apiFetch('/auth/google/config'),
  getGoogleUrl: (): Promise<{ url: string }> => apiFetch('/auth/google/url'),
  logout: async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },
};

export const UserService = {
  getMe: () => apiFetch('/users/me'),
  getAll: () => apiFetch('/users'),
  getLeaderboard: () => apiFetch('/users/leaderboard'),
  lookupDriver: (driverId: string) =>
    apiFetch(`/users/drivers/${encodeURIComponent(driverId.trim().toUpperCase())}`),
  updateMyDrivers: (registeredDriverIds: string[]) =>
    apiFetch('/users/me/drivers', {
      method: 'PATCH',
      body: JSON.stringify({ registeredDriverIds }),
    }),
  updateRole: (id: string, data: any) =>
    apiFetch(`/users/${encodeURIComponent(id)}/role`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
};

export const ProductService = {
  getAll: () => apiFetch('/products'),
  create: (data: any) => apiFetch('/products', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: any) =>
    apiFetch(`/products/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: string) =>
    apiFetch(`/products/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export const OrderService = {
  getAll: () => apiFetch('/orders'),
  getById: (id: string) => apiFetch(`/orders/${encodeURIComponent(id)}`),
  create: (data: {
    items: Array<{ productId: string; quantity: number }>;
    clientName: string;
    clientPhone: string;
    deliveryAddress: string;
    coordinates?: { latitude: number; longitude: number; accuracy?: number };
    notes?: string;
    referralCode?: string;
  }) => apiFetch('/orders', { method: 'POST', body: JSON.stringify(data) }),
  payDeposit: (id: string) =>
    apiFetch(`/orders/${encodeURIComponent(id)}/deposit`, { method: 'POST' }),
  updateStatus: (
    id: string,
    data: {
      status?: 'pending' | 'preparing' | 'delivering' | 'delivered' | 'cancelled';
      assignedDriverId?: string | null;
      notes?: string;
      deliveryCode?: string;
    }
  ) =>
    apiFetch(`/orders/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  submitRating: (id: string, data: { rating: number; feedback?: string }) =>
    apiFetch(`/orders/${encodeURIComponent(id)}/rating`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  sendMessage: (id: string, data: { text: string }) =>
    apiFetch(`/orders/${encodeURIComponent(id)}/messages`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  purgeAll: () => apiFetch('/orders', { method: 'DELETE' }),
};

export const SettingsService = {
  get: () => apiFetch('/settings'),
  update: (data: any) => apiFetch('/settings', { method: 'PUT', body: JSON.stringify(data) }),
};

export const LogsService = {
  get: () => apiFetch('/logs'),
  add: (message: string) =>
    apiFetch('/logs', { method: 'POST', body: JSON.stringify({ message }) }),
};
