// One cook round's evidence in one command (see docs/cook.md). Start `npm run dev` first, then:
//   npm run cook:stills -- --round 3
// For each shot in src/shots.js it renders cook/stills/r03/S01.png at the shot's size and time,
// then, when the reference exists in cook/refs/, writes the side-by-side cook/compare/r03/all.jpg
// (cook's side-by-side.mjs, needs ffmpeg) and per-region colour numbers in cook/compare/r03/measure.txt
// (threejs-visual-validation measure.py, needs Python with Pillow and NumPy).
//
// Options:
//   --round N           required; the round number
//   --shots S01,S03     only these shots (default: all)
//   --url URL           default http://localhost:5173/
//   --webgpu            launch Chrome with WebGPU flags instead of software WebGL
//   --warmup N          render N frames before each still (default 0) so temporal effects
//                       (TAA, eye adaptation, accumulation) settle; a shot's own warmup wins
//   --frames A-B --fps F --out DIR [--size 1920x1080]   render a frame range of the scene's own timeline
//                       (no shot preset) as DIR/00000.png ...; existing frames are skipped;
//                       --warmup applies to the first frame rendered, later frames follow on
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { findChrome, CHROME_ARGS } from './chrome-path.mjs';
import { SHOTS } from '../src/shots.js';

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const flag = (name) => args.includes(`--${name}`);
const die = (msg) => { console.error(`cook-stills: ${msg}`); process.exit(1); };

const url = opt('url') ?? 'http://localhost:5173/';
const warmupArg = Number(opt('warmup') ?? 0);
const fps = Number(opt('fps') ?? 30);
if (!(warmupArg >= 0) || !(fps > 0)) die('--warmup must be 0 or more and --fps above 0');
const framesArg = opt('frames');
const round = opt('round');
if (!framesArg && !/^\d+$/.test(round ?? '')) die('give --round N (or --frames A-B --fps F --out DIR)');

const chrome = findChrome();
if (!chrome) die('Chrome not found; set CHROME_PATH');
const chromeArgs = flag('webgpu') ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan'] : CHROME_ARGS;

const browser = await chromium.launch({ executablePath: chrome, args: chromeArgs, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(`uncaught: ${e.message}`));

try {
  await page.goto(url, { waitUntil: 'load' });
} catch {
  await browser.close();
  die(`cannot open ${url}; is npm run dev running?`);
}
try {
  await page.waitForFunction(() => window.cook?.ready === true, null, { timeout: 60_000 });
} catch {
  await browser.close();
  die('the scene never called registerCook() (src/cook-harness.js); see docs/cook.md');
}

// Software WebGL (cloud, no GPU) renders correct images at the wrong speed: label timings accordingly.
const gpu = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return 'none';
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
});
const software = /swiftshader|llvmpipe|software|lavapipe/i.test(gpu);
const timing = software ? 'software renderer, not the target speed' : 'measured on this GPU';
console.log(`renderer: ${gpu}${software ? ' (software: frame times are not measured)' : ''}`);

async function shoot({ shot = null, t, width, height, warmup = 0 }, file) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.evaluate((o) => window.cook.renderAt(o), { shot, t, width, height, warmup, fps });
  await page.locator('canvas').first().screenshot({ path: file });
}

const pad = (n, w) => String(n).padStart(w, '0');
const fmt = (v) => (v >= 0 ? '+' : '') + Number(v).toFixed(3);

if (framesArg) {
  const m = /^(\d+)-(\d+)$/.exec(framesArg);
  const out = opt('out');
  if (!m || !out) die('--frames A-B needs --out DIR (and --fps F, default 30)');
  const [width, height] = (opt('size') ?? '1920x1080').split('x').map(Number);
  mkdirSync(out, { recursive: true });
  const t0 = Date.now();
  let done = 0;
  let warm = false;
  for (let f = Number(m[1]); f <= Number(m[2]); f++) {
    const file = join(out, `${pad(f, 5)}.png`);
    if (existsSync(file)) { warm = false; continue; }
    await shoot({ t: f / fps, width, height, warmup: warm ? 0 : warmupArg }, file);
    warm = true;
    done++;
  }
  console.log(`${done} frame(s) to ${out}, ${done ? ((Date.now() - t0) / 1000 / done).toFixed(2) : 0} s per frame (${timing})`);
} else {
  const rr = `r${pad(round, 2)}`;
  const stillsDir = join('cook', 'stills', rr);
  const compareDir = join('cook', 'compare', rr);
  mkdirSync(stillsDir, { recursive: true });
  const wanted = opt('shots')?.split(',') ?? Object.keys(SHOTS);
  const pairs = [];
  for (const id of wanted) {
    const shot = SHOTS[id];
    if (!shot) die(`unknown shot ${id}`);
    const [width, height] = shot.size ?? [1920, 1080];
    const file = join(stillsDir, `${id}.png`);
    const t0 = Date.now();
    await shoot({ shot: id, width, height, warmup: shot.warmup ?? warmupArg }, file);
    console.log(`${file}  ${width}x${height}  ${((Date.now() - t0) / 1000).toFixed(2)} s`);
    const ref = ['png', 'jpg', 'jpeg', 'webp'].map((e) => join('cook', 'refs', `${shot.ref}.${e}`)).find(existsSync);
    if (ref) pairs.push({ id, ref, file, aspect: `${width}:${height}` });
    else console.log(`  no reference cook/refs/${shot.ref}.* for ${id}; no comparison`);
  }

  if (pairs.length) {
    mkdirSync(compareDir, { recursive: true });
    const sbs = spawnSync('node', [
      '.claude/skills/cook/scripts/side-by-side.mjs', '--out', join(compareDir, 'all.jpg'),
      '--aspect', pairs[0].aspect, ...pairs.flatMap((p) => [p.ref, p.file]),
    ], { encoding: 'utf8' });
    console.log(sbs.status === 0 ? `${join(compareDir, 'all.jpg')}` : `side-by-side failed: ${(sbs.stderr || sbs.error?.message || '').trim()}`);

    const py = ['python3', 'python'].find((p) => spawnSync(p, ['--version']).status === 0);
    if (py) {
      const lines = [];
      for (const p of pairs) {
        const r = spawnSync(py, ['.claude/skills/threejs-visual-validation/scripts/measure.py', p.ref, p.file, '--grid', '4x3'], { encoding: 'utf8' });
        let summary = `measure.py failed: ${r.stderr.trim()}`;
        if (r.status === 0) {
          // Cook's colour check in one line: negative saturation delta = render greyer than the reference.
          const m = JSON.parse(r.stdout);
          const tiles = Object.entries(m).filter(([k]) => k.startsWith('tile_'));
          const worst = (key) => tiles.reduce((a, b) => (Math.abs(b[1].delta[key]) > Math.abs(a[1].delta[key]) ? b : a));
          const ws = worst('sat');
          const lum = (v) => v.delta.pct.p50;
          const wl = tiles.reduce((a, b) => (Math.abs(lum(b[1])) > Math.abs(lum(a[1])) ? b : a));
          summary = `saturation delta ${fmt(m.frame.delta.sat)} (worst ${ws[0]} ${fmt(ws[1].delta.sat)}), ` +
            `median luma delta ${fmt(m.frame.delta.pct.p50)} (worst ${wl[0]} ${fmt(lum(wl[1]))})`;
        }
        console.log(`  ${p.id}: ${summary}`);
        lines.push(`## ${p.id} (${p.ref} vs ${p.file})`, summary, '', r.stdout.trim(), '');
      }
      writeFileSync(join(compareDir, 'measure.txt'), lines.join('\n'));
      console.log(`${join(compareDir, 'measure.txt')}  (measured colour per region)`);
    } else {
      console.log('Python not found: colour per region not measured');
    }
  }
}

if (errors.length) console.log(`\nconsole errors:\n${errors.join('\n')}`);
await browser.close();
process.exit(errors.length ? 2 : 0);
