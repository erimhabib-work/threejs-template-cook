# Cook in this template

The `cook` skill (`.claude/skills/cook/`, vendored unchanged) runs the Cook Loop: one intake, then long autonomous rounds of build, stills, zero-context critics and fixes against a numeric bar. The skill is written for any stack. This file says how its steps run in this repository. Where the two differ, this file wins for the mechanics and the skill wins for the process.

## When to use it

| Request | Flow |
| --- | --- |
| `/cook`, "let it cook", "match the references 99%", reference images with a long time budget | Cook Loop, with this file |
| A quick piece, an experiment, no references and no bar | The normal flow in `CLAUDE.md`. Cook is not needed |

## Where things live

| Path | Holds | In git |
| --- | --- | --- |
| `reference/` | The user's original reference files, as they dropped them | Yes |
| `cook/refs/` | Copies named R01, R02 (images) and V01 (videos), made at intake | No, rebuilt from `reference/` |
| `cook/BRIEF.md`, `cook/SHOTS.md`, `cook/ROUNDS.md`, `cook/MOTION.md` | Run state and the ledger | Yes, so another session can resume |
| `src/shots.js` | One camera preset per shot (position, target, fov, time, size). The code twin of `cook/SHOTS.md` | Yes |
| `src/cook-harness.js` | The contract the still renderer uses | Yes |
| `cook/stills/rNN/`, `cook/compare/rNN/`, `cook/frames/`, `cook-archive/` | Round renders, side-by-sides, measurements, video frames | No, regenerable |

## Intake: one message, including the technical questions

`docs/technical-notes.md` lists questions to settle before building. Under cook there is no "later": put the open ones into the single intake message, numbered after cook's own questions, each with a default.

| Question | Default in this template |
| --- | --- |
| Live page, video, or stills? | Cook's default: approved stills, then a video. A live demo ships as `dist/index.html` |
| Must the live page run offline as one file? | Yes (`npm run build`) |
| WebGL or WebGPU? | WebGL. WebGPU only where an effect needs it |
| Colours or elements that must match exactly (logos, brand colours)? | None |
| Text in the scene, in which languages? | No text (cook's film rule) |
| Target frame rate on which machine? | 60 fps on the user's machine; not measurable in the cloud |

Write the answers into `cook/BRIEF.md` with cook's own fields.

## The harness is already built

Cook's step 6 says to build a harness before round 1. In this template it exists. Round 1 only fills `src/shots.js`.

It is the starting point, not the limit. When the project needs more (several canvases, a page where the canvas is one part, WebXR, a second renderer), extend `src/cook-harness.js` and `scripts/cook-stills.mjs`. Do not write a second harness next to them.

The scene keeps three rules (the starter scene in `src/main.js` shows them):

1. All motion is a function of a time value `t` in seconds, never of the wall clock.
2. The animation loop does nothing while `isCookFrozen()` is true.
3. After loading, the scene calls `registerCook({ renderer, camera, shots: SHOTS, renderFrame })`.

Offline quality (sub-frame accumulation for motion blur, soft shadows, depth of field, anti-aliasing) goes inside `renderFrame(t)`, behind a quality flag, so the stills and the final frames get it and the live preview stays cheap.

| Command | Result |
| --- | --- |
| `npm run dev` (in the background) | The page the harness renders from |
| `npm run cook:stills -- --round N` | `cook/stills/rNN/S01.png` per shot; with references in `cook/refs/`, also `cook/compare/rNN/all.jpg` (reference left, render right) and `cook/compare/rNN/measure.txt` |
| `npm run cook:stills -- --round N --shots S02,S05` | Only those shots |
| `npm run cook:stills -- --frames 0-1799 --fps 30 --out cook/frames --size 1920x1080` | Video frames of the scene's own timeline; existing frames are skipped, so a stopped render resumes. Prints seconds per frame |
| add `--warmup N` | Render N frames at the times before `t` (spaced 1/`--fps`, default 30) before capturing. Use it when the image depends on earlier frames: TAA, eye adaptation, accumulation, simulations. A shot's own `warmup` in `src/shots.js` wins. In frame mode it applies to the first frame of each run of new frames |
| add `--webgpu` | Chrome with WebGPU flags (needs a real GPU) |

`measure.txt` starts with cook's colour check for each shot (saturation and median luma delta, frame and worst tile; negative saturation means greyer than the reference), followed by the full per-region numbers from `threejs-visual-validation/scripts/measure.py`. These count as measured in the ledger.

## Cook's steps, mapped to this repository

| Cook step | In this repository |
| --- | --- |
| 1. Intake | As above. Copy `reference/` into `cook/refs/` with R/V names |
| 2. Target | Read each reference with `threejs-reference-reading`. Solve each shot's camera with `threejs-camera-direction` and write it to `src/shots.js`; `cook/SHOTS.md` holds the notes, `src/shots.js` the numbers. Video references: cook's ffmpeg frame extraction |
| 3. Bar | Unchanged |
| 4. Rules | Cook's rules apply. Zero external assets by default; the Models section of `technical-notes.md` applies only if the brief allows assets. `antialgorithm` only for choices the references leave open (own-style briefs, off-frame areas, no references); never against a reference |
| 5. Time | Unchanged. Read the clock with `date` at every round boundary |
| 6. Loop: focus and fix | Route the weakest dimension through `threejs-skill-router` and load only the skills it names. Independent parts go to parallel subagents, each with its files and done condition |
| 6. Loop: render, compare, measure | `npm run cook:stills -- --round N`. For gaps the colour check cannot explain, use `threejs-visual-validation` (layer isolation, `--regions`, `--glow`, `--stripes`) |
| 6. Loop: critics | Subagents that get only `cook/compare/rNN/all.jpg` (or crops of it) and cook's rubric prompt. No code, no brief, no own score. `design-council` is not a critic here: it judges design, not similarity to a reference |
| 6. Loop: log | `cook/ROUNDS.md`, then a local commit per round. Push only if the brief allows it |
| 7. Gate | Send `all.jpg` and the progress note to the user after every round and keep working |
| 8. Ship | Live: `npm run build`, open `dist/index.html` from `file://`, check it renders. Video: the frames command above, then the ffmpeg encode and `ffprobe` check in cook's `references/ship.md` |

## Environment limits to state honestly

`cook:stills` prints the renderer it ran on. On a local machine with a GPU, its timings are measured and WebGPU works with `--webgpu`; the limits below apply only when it reports a software renderer.

- The cloud machine has no GPU. Stills render in software WebGL: correct images, wrong speed. Frame time and the feel of motion are "not measured" there; seconds per frame for offline renders are measured, but on software.
- WebGPU does not run in the cloud sandbox. A WebGPU piece is checked on the user's machine.
- A long unattended run needs the Auto permission mode (see `README.md`); otherwise it stops at the first command outside `.claude/settings.json`.
