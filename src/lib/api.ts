import { token } from './auth';

export async function api<T = any>(path: string, body?: unknown): Promise<T> {
  const t = await token();
  const r = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { ...(t ? { authorization: `Bearer ${t}` } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error((data as any).error || `Request failed (${r.status})`), { status: r.status });
  return data as T;
}

// Admin calls carry the Cloudflare Access cookie, not a Firebase token.
export async function adminApi<T = any>(path: string, body?: unknown): Promise<T> {
  const r = await fetch('/api/admin/' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data as any).error || `Request failed (${r.status})`);
  return data as T;
}

export type Attempt = { id: string; task: 'T1' | 'T2'; prompt_id: string; band: number; route: string; parent_id: string | null; created_at: number };

export const fmtDate = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
export const fmtBand = (b: number | null | undefined) => (b == null ? '–' : b.toFixed(1));
