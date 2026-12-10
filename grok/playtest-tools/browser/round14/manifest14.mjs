import fs from 'fs'; import { execFileSync } from 'child_process';
const base = process.env.BASE || 'http://localhost:5173';
const m = await (await fetch(base + '/assets/audio/voice-manifest.json')).json();
const out = []; let ok = 0;
for (const [key, src] of Object.entries(m.lines)) {
  const r = await fetch(base + '/assets/audio/' + src); const buf = Buffer.from(await r.arrayBuffer());
  let dur = null, dec = null;
  try { fs.writeFileSync('/tmp/clip.mp3', buf); const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'json', '/tmp/clip.mp3']).toString()); dur = +j.format.duration; execFileSync('ffmpeg', ['-v', 'error', '-i', '/tmp/clip.mp3', '-f', 'null', '-']); dec = 'ok'; } catch (e) { dec = 'FAIL ' + String(e.message).slice(0, 80); }
  const good = r.status === 200 && /audio|mpeg|octet/.test(r.headers.get('content-type') || '') && buf.length > 2000 && dec === 'ok';
  if (good) ok++;
  const [speaker, ...rest] = key.split('|'); out.push({ speaker, text: rest.join('|'), src, status: r.status, ct: r.headers.get('content-type'), bytes: buf.length, dur, dec, good });
}
fs.writeFileSync('logs14/manifest-check.json', JSON.stringify({ base, total: out.length, ok, clips: out }, null, 1));
const by = {}; for (const c of out) (by[c.speaker] ||= []).push(c.dur);
console.log(base, 'manifest lines', out.length, 'load+decode ok', ok);
for (const [k, v] of Object.entries(by)) console.log(k, v.length, 'avg', (v.reduce((a, b) => a + b, 0) / v.length).toFixed(2), 'max', Math.max(...v).toFixed(2), 'min', Math.min(...v).toFixed(2));
console.log('bad:', out.filter(c => !c.good).map(c => c.src + ' ' + c.status + ' ' + c.dec));
