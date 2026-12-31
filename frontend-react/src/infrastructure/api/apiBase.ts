/**
 * Shared API base resolver, request helpers, and async job poller.
 * Automatically detects reverse-proxy ROOT_PATH prefixes when served under /ui.
 */

export function getApiPrefix(): string {
  const configured = (import.meta.env.VITE_API_BASE || '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  if (typeof window === 'undefined') return '';
  if (window.location.protocol === 'file:') return 'http://localhost:8111';

  const uiIdx = window.location.pathname.indexOf('/ui');
  if (uiIdx > 0) return window.location.pathname.slice(0, uiIdx);
  return '';
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${getApiPrefix()}${normalized}`;
}

export function serviceKeyHeaders(): Record<string, string> {
  const key = (import.meta.env.VITE_SERVICE_API_KEY || '').trim();
  return key ? { 'X-Service-Key': key } : {};
}

export function extractErrorMessage(data: unknown, status: number): string {
  if (data && typeof data === 'object') {
    const obj = data as { detail?: unknown; error?: unknown; message?: unknown };
    const detail = obj.detail;
    if (typeof detail === 'string' && detail.trim()) return detail;

    if (Array.isArray(detail)) {
      const formatted = detail
        .map((item) => {
          if (item && typeof item === 'object') {
            const err = item as { loc?: unknown[]; msg?: string };
            const loc = Array.isArray(err.loc) ? err.loc.join('.') : '';
            return loc ? `${loc}: ${err.msg || 'invalid'}` : err.msg || JSON.stringify(item);
          }
          return String(item);
        })
        .filter(Boolean)
        .join(' | ');
      if (formatted) return formatted;
    }

    if (detail && typeof detail === 'object') {
      const nested = detail as { issues?: Array<{ field?: string; message?: string }> };
      if (Array.isArray(nested.issues)) {
        const formatted = nested.issues
          .map((i) => `${i.field || 'field'}: ${i.message || 'invalid'}`)
          .join(' | ');
        if (formatted) return formatted;
      }
      return JSON.stringify(detail);
    }

    if (typeof obj.error === 'string' && obj.error.trim()) return obj.error;
    if (typeof obj.message === 'string' && obj.message.trim()) return obj.message;
  }
  return `HTTP ${status}`;
}

async function parseError(res: Response): Promise<Error> {
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json().catch(() => ({}));
    return new Error(extractErrorMessage(data, res.status));
  }
  const text = await res.text().catch(() => '');
  return new Error(text.trim().slice(0, 300) || `HTTP ${res.status}`);
}

export async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers || {});
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  if (!isFormData && init?.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  for (const [k, v] of Object.entries(serviceKeyHeaders())) {
    if (!headers.has(k)) headers.set(k, v);
  }

  const res = await fetch(apiUrl(path), { ...init, headers });
  if (!res.ok) throw await parseError(res);
  return (await res.json()) as T;
}

export async function requestText(path: string, init?: RequestInit): Promise<string> {
  const headers = new Headers(init?.headers || {});
  for (const [k, v] of Object.entries(serviceKeyHeaders())) {
    if (!headers.has(k)) headers.set(k, v);
  }

  const res = await fetch(apiUrl(path), { ...init, headers });
  if (!res.ok) throw await parseError(res);
  return res.text();
}

export async function requestBlob(path: string, init?: RequestInit): Promise<Blob> {
  const headers = new Headers(init?.headers || {});
  for (const [k, v] of Object.entries(serviceKeyHeaders())) {
    if (!headers.has(k)) headers.set(k, v);
  }

  const res = await fetch(apiUrl(path), { ...init, headers });
  if (!res.ok) throw await parseError(res);
  return res.blob();
}

export async function pollJob<T extends { status?: string; error?: string }>(
  statusPath: string,
  onProgress?: (data: T) => void,
  maxTries = 120,
  intervalMs = 2000,
): Promise<T> {
  for (let i = 0; i < maxTries; i++) {
    const data = await requestJson<T>(statusPath, { method: 'GET' });
    if (onProgress) onProgress(data);
    const st = (data.status || '').toLowerCase();
    if (st === 'completed' || st === 'done' || st === 'succeeded') return data;
    if (st === 'failed' || st === 'error') {
      throw new Error(data.error || 'Job thất bại trên máy chủ');
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error('Hết thời gian chờ xử lý trên máy chủ');
}
