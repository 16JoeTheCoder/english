import { fail, account, today, getLimits, type Env } from '../../_lib';

// Synthesises one line of speech with Workers AI Deepgram Aura-2 and caches it in R2 by voice + text hash.
// Signed-in only, per-user daily cap. The browser falls back to its own speech engine on any error.
const VOICES = new Set(['hyperion', 'draco', 'pandora', 'arcas', 'asteria', 'luna', 'orion', 'athena', 'helios', 'thalia', 'zeus']);

async function sha(s: string) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return [...d].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}
async function toBytes(res: any): Promise<ArrayBuffer | null> {
  if (!res) return null;
  if (res instanceof Response) return res.ok ? res.arrayBuffer() : null;
  if (res instanceof ReadableStream) return new Response(res).arrayBuffer();
  if (res instanceof ArrayBuffer) return res;
  if (ArrayBuffer.isView(res)) return (res as Uint8Array).slice().buffer as ArrayBuffer;
  const b64 = res.audio || res.result?.audio;
  if (typeof b64 === 'string') return Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer as ArrayBuffer;
  return null;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const acc = await account(request, env);
  if (acc instanceof Response) return acc;
  const b = await request.json<any>().catch(() => ({}));
  const text = String(b.text || '').replace(/\s+/g, ' ').trim();
  const voice = VOICES.has(b.voice) ? String(b.voice) : 'asteria';
  if (!text || text.length > 400) return fail(400, 'Send 1 to 400 characters of text.');
  const key = `tts/${voice}/${await sha(voice + '|' + text)}.mp3`;
  const headers = { 'content-type': 'audio/mpeg', 'cache-control': 'private, max-age=604800', 'x-tts-key': key };

  if (env.AUDIO) {
    const hit = await env.AUDIO.get(key);
    if (hit) return new Response(hit.body, { headers: { ...headers, 'x-tts': 'cache' } });
  }
  const day = today(), cap = (await getLimits(env)).tts;
  // One round trip: bump and read the counter together.
  const n = (await env.DB.prepare('INSERT INTO tts_usage (uid,day,n) VALUES (?,?,1) ON CONFLICT(uid,day) DO UPDATE SET n=n+1 RETURNING n').bind(acc.u.uid, day).first<any>())?.n || 1;
  if (n > cap) return fail(429, 'Daily audio limit reached; using your browser voice instead.');

  let bytes: ArrayBuffer | null = null;
  try {
    const res = await env.AI.run('@cf/deepgram/aura-2-en' as any, { text, speaker: voice, encoding: 'mp3' } as any, { returnRawResponse: true } as any);
    bytes = await toBytes(res);
  } catch (e: any) {
    return fail(502, 'Speech synthesis is unavailable: ' + String(e?.message || e).slice(0, 120));
  }
  if (!bytes || bytes.byteLength < 200) return fail(502, 'Speech synthesis returned no audio.');
  // Cache in R2 after the response goes out, so the first play doesn't wait on the write.
  if (env.AUDIO) waitUntil(env.AUDIO.put(key, bytes, { httpMetadata: { contentType: 'audio/mpeg' } }).catch(() => {}));
  return new Response(bytes, { headers: { ...headers, 'x-tts': 'fresh' } });
};
