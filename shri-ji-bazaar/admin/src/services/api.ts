const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

function getAuthHeaders(): Record<string, string> {
  try {
    const raw = localStorage.getItem('admin-auth');
    const altRaw = raw || localStorage.getItem('admin_token');
    if (!altRaw) return {};

    let token = altRaw;
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        token = parsed?.token || parsed?.state?.token || altRaw;
      } catch {
        token = altRaw;
      }
    }

    if (!token) return {};
    return { Authorization: `Bearer ${token}` };
  } catch {
    return {};
  }
}

function buildUrl(path: string, params?: Record<string, any>): string {
  const base = `${API_BASE}${path}`;
  if (!params) return base;

  // Support both wrapped `{ params: {...} }` and direct query params
  const source = params.params && typeof params.params === 'object' && Object.keys(params).length === 1
    ? params.params
    : params;

  const searchParams = new URLSearchParams();
  Object.entries(source).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });
  const query = searchParams.toString();
  return query ? `${base}?${query}` : base;
}

/// Admin JWTs expire after 8h. If a stored token dies mid-session, the API
/// answers 401 with code INVALID_TOKEN/NO_TOKEN — previously the panel just
/// rendered "Invalid or expired token" behind every menu. Now any 401 clears
/// the stale session and bounces to the login screen so the admin re-signs
/// in instead of staring at broken menus.
function onUnauthorized(status: number): void {
  if (status !== 401) return;
  try {
    localStorage.removeItem('admin-auth');
    localStorage.removeItem('admin_token');
  } catch { /* ignore */ }
  if (!(window as any).__adminAuthExpired) {
    (window as any).__adminAuthExpired = true;
    window.location.href = '/login';
  }
}

function onAuthenticated(): void {
  (window as any).__adminAuthExpired = false;
}

export async function get<T = any>(path: string, params?: Record<string, any>): Promise<T> {
  const res = await fetch(buildUrl(path, params), { headers: getAuthHeaders() });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    onUnauthorized(res.status);
    throw new Error(body?.message || `Request failed: ${res.status}`);
  }
  onAuthenticated();
  return (await res.json()) as T;
}

export async function post<T = any>(path: string, body: any): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }, body: JSON.stringify(body) });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    onUnauthorized(res.status);
    throw new Error(body?.message || `Request failed: ${res.status}`);
  }
  onAuthenticated();
  return (await res.json()) as T;
}

export async function uploadFile<T = any>(path: string, file: File, fieldName = 'image', fields?: Record<string, string>): Promise<T> {
  const body = new FormData();
  body.append(fieldName, file);
  Object.entries(fields || {}).forEach(([key, value]) => body.append(key, value));
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body,
  });
  if (!res.ok) {
    const response = await res.json().catch(() => ({}));
    onUnauthorized(res.status);
    throw new Error(response?.message || `Upload failed: ${res.status}`);
  }
  onAuthenticated();
  return (await res.json()) as T;
}

export async function put<T = any>(path: string, body: any): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }, body: JSON.stringify(body) });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    onUnauthorized(res.status);
    throw new Error(body?.message || `Request failed: ${res.status}`);
  }
  onAuthenticated();
  return (await res.json()) as T;
}

export async function del<T = any>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { method: 'DELETE', headers: getAuthHeaders() });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    onUnauthorized(res.status);
    throw new Error(body?.message || `Request failed: ${res.status}`);
  }
  onAuthenticated();
  return (await res.json()) as T;
}

export async function patch<T = any>(path: string, body: any): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }, body: JSON.stringify(body) });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    onUnauthorized(res.status);
    throw new Error(body?.message || `Request failed: ${res.status}`);
  }
  onAuthenticated();
  return (await res.json()) as T;
}
