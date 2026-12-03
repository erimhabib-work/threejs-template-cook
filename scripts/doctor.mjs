// npm run doctor: confirms this machine can build and render a three.js scene. Fixes nothing.
// REQUIRED failures exit 1. OPTIONAL ones only limit some skills or tools.
import { existsSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { findChrome, CHROME_ARGS } from './chrome-path.mjs';

const rows = [];
const add = (level, name, ok, detail) => rows.push({ level, name, ok, detail });
const run = (cmd) => { try { return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return null; } };

const major = Number(process.versions.node.split('.')[0]);
add('REQUIRED', 'Node 22 or newer', major >= 22, process.versions.node);

const threePkg = 'node_modules/three/package.json';
add('REQUIRED', 'Dependencies installed', existsSync(threePkg),
  existsSync(threePkg) ? `three ${JSON.parse(readFileSync(threePkg, 'utf8')).version}` : 'run npm install');

const chrome = findChrome();
add('REQUIRED', 'Chrome found', !!chrome, chrome ?? 'install Chrome or set CHROME_PATH');

let webgl = null;
if (chrome && existsSync('node_modules/playwright-core')) {
  try {
    const { chromium } = await import('playwright-core');
    const b = await chromium.launch({ executablePath: chrome, args: CHROME_ARGS, headless: true });
    const p = await b.newPage();
    webgl = await p.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return null;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    await b.close();
  } catch (e) { webgl = null; }
}
add('REQUIRED', 'Headless WebGL2', !!webgl, webgl ?? 'Chrome could not create a WebGL2 context');

const skills = ['threejs-skill-router', 'threejs-visual-validation', 'cook', 'design-council', 'antialgorithm', 'dev-browser'];
for (const s of skills) add('REQUIRED', `Skill ${s}`, existsSync(`.claude/skills/${s}/SKILL.md`), `.claude/skills/${s}`);

add('OPTIONAL', 'dev-browser CLI', !!run('dev-browser --version'), 'npm install -g dev-browser (used by scripts/visual-check.js)');
const py = run('python3 --version') ?? run('python --version') ?? run('py --version');
add('OPTIONAL', 'Python 3', !!py, py ?? 'needed by antialgorithm scripts and threejs-visual-validation measure.py');
const pil = run('python3 -c "import PIL, numpy; print(PIL.__version__)"') ?? run('python -c "import PIL, numpy; print(PIL.__version__)"');
add('OPTIONAL', 'Pillow and numpy', !!pil, pil ?? 'pip install --user pillow numpy');
add('OPTIONAL', 'ffmpeg', !!run('ffmpeg -version'), 'needed by cook: side-by-side images, video frames and encoding');
add('OPTIONAL', 'npm registry reachable', !!run('npm view three version'), 'network access to registry.npmjs.org');
add('OPTIONAL', 'Git remote', !!run('git remote get-url origin'), 'push target for the build');

const w = Math.max(...rows.map((r) => r.name.length));
for (const r of rows) console.log(`${r.ok ? 'OK  ' : r.level === 'REQUIRED' ? 'FAIL' : 'WARN'}  ${r.name.padEnd(w)}  ${r.detail ?? ''}`);
const failed = rows.filter((r) => !r.ok && r.level === 'REQUIRED');
console.log(failed.length ? `\n${failed.length} required item(s) failed. See docs/bootstrap.md.` : '\nReady to develop.');
process.exit(failed.length ? 1 : 0);
