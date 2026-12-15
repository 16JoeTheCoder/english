import { token } from './auth';
import { PREVIEW, fixture } from './preview';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export class ApiError extends Error { constructor(m: string, public status: number, public data: any) { super(m); } }

async function call<T>(method: Method, path: string, body?: unknown, extra: RequestInit = {}): Promise<T> {
  if (PREVIEW && path.startsWith('/api/')) return fixture(method, path) as T;
  const t = await token().catch(() => null);
  const r = await fetch(path, {
    method, ...extra,
    headers: { ...(t ? { authorization: `Bearer ${t}` } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError((data as any).error || `Request failed (${r.status})`, r.status, data);
  return data as T;
}

/** GET when body is undefined, POST otherwise (Phase 1 signature). */
export const api = <T = any>(path: string, body?: unknown) => call<T>(body === undefined ? 'GET' : 'POST', path, body);
export const apiPut = <T = any>(path: string, body: unknown) => call<T>('PUT', path, body);
export const apiPatch = <T = any>(path: string, body: unknown) => call<T>('PATCH', path, body);
export const apiDelete = <T = any>(path: string) => call<T>('DELETE', path);

// Admin: the Access cookie rides along (same-origin), plus the Firebase token when signed in, so either path can pass.
export const adminApi = <T = any>(path: string, body?: unknown) =>
  call<T>(body === undefined ? 'GET' : 'POST', '/api/admin/' + path, body, { credentials: 'same-origin' });

export type Attempt = { id: string; task: 'T1' | 'T2'; prompt_id: string; band: number; route: string; parent_id: string | null; created_at: number };

export const fmtDate = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
export const fmtBand = (b: number | null | undefined) => (b == null ? '–' : b.toFixed(1));
export const fmtClock = (secs: number) => {
  const s = Math.abs(Math.round(secs));
  return `${secs < 0 ? '+' : ''}${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
