// Pre-render every Listening line to MP3 and upload to R2 (bucket bandmate-audio) at
//   listening/<testId>/p<part>/<lineId>.mp3
// The player plays lines in order with each line's pauseAfter, so no stitching is needed.
//
// Usage:
//   ELEVENLABS_API_KEY=... node scripts/build-listening-audio.mjs --provider elevenlabs [--test l1] [--upload] [--force]
//   CF_ACCOUNT_ID=... CF_API_TOKEN=... node scripts/build-listening-audio.mjs --provider aura [--upload]
// Files are written to .audio/ first; --upload pushes them with `wrangler r2 object put --remote`.
// ElevenLabs voices: set ELEVEN_VOICE_<VOICE>=<voiceId> to override the defaults below (match accent and sex).
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true; };
const provider = arg('provider') || 'elevenlabs', only = arg('test'), upload = !!arg('upload'), force = !!arg('force');

// Bandmate voice -> ElevenLabs voice id (premade voices; replace with your own via env).
const ELEVEN = {
  hyperion: process.env.ELEVEN_VOICE_HYPERION || 'IKne3meq5aSn9XLyUdCD', // Australian male
  draco: process.env.ELEVEN_VOICE_DRACO || 'JBFqnCBsd6RMkjVDRZzb',       // British male
  pandora: process.env.ELEVEN_VOICE_PANDORA || 'Xb7hH8MSUJpSbSDYk0k2',   // British female
  arcas: process.env.ELEVEN_VOICE_ARCAS || 'nPczCjzI2devNBz1zQrb',       // American male
  asteria: process.env.ELEVEN_VOICE_ASTERIA || 'EXAVITQu4vr4xnSDxMaL',   // American female
};

async function eleven(text, voice) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error('Set ELEVENLABS_API_KEY');
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVEN[voice]}?output_format=mp3_44100_64`, {
    method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({ text, model_id: process.env.ELEVEN_MODEL || 'eleven_v4', voice_settings: { stability: 0.5 } }),
  });
  if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return Buffer.from(await r.arrayBuffer());
}
async function aura(text, voice) {
  const { CF_ACCOUNT_ID: acct, CF_API_TOKEN: tok } = process.env;
  if (!acct || !tok) throw new Error('Set CF_ACCOUNT_ID and CF_API_TOKEN');
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acct}/ai/run/@cf/deepgram/aura-2-en`, {
    method: 'POST', headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json' }, body: JSON.stringify({ text, speaker: voice, encoding: 'mp3' }),
  });
  if (!r.ok) throw new Error(`Aura ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const ct = r.headers.get('content-type') || '';
  if (ct.includes('json')) { const j = await r.json(); return Buffer.from(j.result?.audio || j.audio, 'base64'); }
  return Buffer.from(await r.arrayBuffer());
}

const dir = join(root, 'content', 'listening');
const files = readdirSync(dir).filter(f => f.endsWith('.json') && (!only || f === `${only}.json`));
const jobs = [];
for (const f of files) {
  const t = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  for (const p of t.parts) for (const l of p.script) {
    const voice = p.speakers.find(s => s.id === l.speaker)?.voice || 'pandora';
    const key = `listening/${t.id}/p${p.n}/${l.id}.mp3`;
    jobs.push({ key, out: join(root, '.audio', key), text: l.text, voice });
  }
}
const CONC = Number(arg('concurrency')) || 8;
let made = 0, skipped = 0, up = 0, i = 0;
const retry = async (fn, n = 4) => { for (let a = 0; ; a++) try { return await fn(); } catch (e) { if (a >= n) throw e; await new Promise(r => setTimeout(r, 1500 * (a + 1))); } };
const run = (cmd, args) => new Promise((res, rej) => execFile(cmd, args, { shell: process.platform === 'win32' }, e => e ? rej(e) : res()));
async function worker() {
  while (i < jobs.length) {
    const j = jobs[i++];
    if (!existsSync(j.out) || force) {
      mkdirSync(dirname(j.out), { recursive: true });
      writeFileSync(j.out, await retry(() => provider === 'aura' ? aura(j.text, j.voice) : eleven(j.text, j.voice))); made++;
    } else skipped++;
    if (upload) { await retry(() => run('npx', ['wrangler', 'r2', 'object', 'put', `bandmate-audio/${j.key}`, '--file', `"${j.out}"`, '--content-type', 'audio/mpeg', '--remote'])); up++; }
    process.stdout.write(`\r${made} rendered, ${up} uploaded / ${jobs.length}   `);
  }
}
await Promise.all(Array.from({ length: CONC }, worker));
console.log(`\nDone. ${made} rendered, ${skipped} already on disk${upload ? `, ${up} uploaded to R2` : ' (run again with --upload to push)'}.`);
