import { type Env } from '../../_lib';

// Streams pre-rendered MP3s from R2 with HTTP range support. 404 tells the player to fall back to TTS.
export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) => {
  const key = ([] as string[]).concat(params.path || []).join('/');
  if (!env.AUDIO || !/^[\w./-]{3,200}\.mp3$/.test(key) || key.includes('..')) return new Response('Not found', { status: 404 });
  const range = request.headers.get('range');
  let obj: R2ObjectBody | R2Object | null;
  if (range) {
    const m = range.match(/bytes=(\d*)-(\d*)/);
    const head = await env.AUDIO.head(key);
    if (!head) return new Response('Not found', { status: 404 });
    const size = head.size;
    let start = m?.[1] ? +m[1] : 0, end = m?.[2] ? +m[2] : size - 1;
    if (!m?.[1] && m?.[2]) { start = Math.max(0, size - +m[2]); end = size - 1; }
    end = Math.min(end, size - 1);
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    obj = await env.AUDIO.get(key, { range: { offset: start, length: end - start + 1 } });
    if (!obj || !('body' in obj)) return new Response('Not found', { status: 404 });
    return new Response(obj.body, { status: 206, headers: {
      'content-type': 'audio/mpeg', 'accept-ranges': 'bytes', 'content-length': String(end - start + 1),
      'content-range': `bytes ${start}-${end}/${size}`, 'cache-control': 'public, max-age=86400', etag: head.httpEtag } });
  }
  obj = await env.AUDIO.get(key);
  if (!obj || !('body' in obj)) return new Response('Not found', { status: 404 });
  return new Response(obj.body, { headers: { 'content-type': 'audio/mpeg', 'accept-ranges': 'bytes', 'content-length': String(obj.size),
    'cache-control': 'public, max-age=86400', etag: obj.httpEtag } });
};

export const onRequestHead: PagesFunction<Env> = async ({ env, params }) => {
  const key = ([] as string[]).concat(params.path || []).join('/');
  const h = env.AUDIO && /^[\w./-]{3,200}\.mp3$/.test(key) ? await env.AUDIO.head(key) : null;
  return new Response(null, { status: h ? 200 : 404, headers: h ? { 'content-type': 'audio/mpeg', 'content-length': String(h.size), 'accept-ranges': 'bytes' } : {} });
};
