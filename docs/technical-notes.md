# Technical notes

Things that are specific to building with three.js in this setup, and easy to get wrong.

## Worth settling with the user before building

These change the technical approach, so clarify them if the request leaves them open.

| Question | Why it matters |
| --- | --- |
| Where and on what machine is it shown, at what resolution? Projected, screen-shared, on the web? | Sets the performance budget and text sizes. Screen sharing drops frames and blurs fine detail |
| Must it run offline, as one file? | Decides whether every asset is inlined into the build |
| Live page, recorded video, or stills? | A live page must hold frame rate on unknown hardware; a video can afford heavier effects |
| Which colours or elements must match exactly (logos, brand colours, UI screens)? | Lighting, shading, tone mapping and post-processing all shift colour on lit surfaces |
| Is there text in the scene, and in which languages? | HTML placed in 3D stays sharp; 3D text meshes need converted fonts. Every glyph must exist in the embedded font |
| Where do models and textures come from? | They must be committed or reachable from the build machine; library models vary in scale, pivots, rigs and compression |
| What is the target frame rate on the target machine? | A machine without a GPU cannot measure it |
| WebGL or WebGPU? | WebGL works everywhere; WebGPU only where an effect needs it |

## Environment

- **No GPU in cloud sandboxes.** WebGL runs in software (SwiftShader or llvmpipe). Screenshots and correctness can be checked there; frame rate and the feel of motion only on real hardware.
- **Headless WebGL** needs `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist` (see `scripts/chrome-path.mjs`).
- **WebGPU** needs `--enable-unsafe-webgpu --enable-features=Vulkan`; without them `requestAdapter()` returns `null` and `WebGPURenderer` silently falls back to WebGL 2.
- **Network.** Cloud sandboxes usually reach only package registries and GitHub. Commit assets, or take them from GitHub at a pinned commit. Some asset sites refuse scripted downloads.
- **Fonts** from npm (`@fontsource/*`) work offline and inline into the build. Their subsets can lack symbols (●, ○, arrows, currency signs): test every glyph you use.

## Single-file build

- `vite.config.js` inlines everything. Import models with `?inline` and load them with `GLTFLoader.parse`, SVGs with `?raw`.
- A build that works on the dev server can still fail from `file://` if anything is fetched at run time. Open `dist/index.html` directly to test.
- `emptyOutDir: false` keeps other files in `dist/` across builds.

## Models

| Trap | Fix |
| --- | --- |
| A GLB fails with an extension error | `loader.setMeshoptDecoder(MeshoptDecoder)` for `EXT_meshopt_compression`, `DRACOLoader` for Draco, `KTX2Loader` for KTX2. Check `extensionsRequired` in the file |
| Models from different packs disagree in scale; props pivot from a corner | Measure with `Box3`, centre by the bounding box, scale against a reference object |
| Skinned characters cost a skeleton per frame | Pose once and bake to a static mesh, or use morph targets for small reactions |
| Unwanted faces, textures or extra materials | Hide sub-meshes by name; models often carry 6 to 8 materials, so replace all of them |

Free CC0 sources with GitHub-reachable copies: Quaternius (animated low-poly people), Kenney (furniture and props), KayKit (characters and props).

## Colour

- Lit surfaces never show their exact hex: light, shading and tone mapping move it. For elements that must match, use `MeshBasicMaterial` with `toneMapped = false`, or calibrate light by sampling a rendered swatch.
- Post-processing and bloom change colour too. Render exact elements after post, or keep them on a separate layer.
- Set `renderer.outputColorSpace = THREE.SRGBColorSpace` and make sure tone mapping happens once.

## HTML in 3D (`CSS3DRenderer`)

| Trap | Fix |
| --- | --- |
| HTML on a small object (a phone screen) goes blank: Chrome stops painting an element whose `matrix3d` is near singular | Render the CSS3D layer in a copy of the world scaled up about 100 times, with the camera moved out by the same factor |
| HTML under perspective looks soft: Chrome rasterises it at 1x its CSS size | Lay it out at 2x to 3x and scale it down in 3D |
| CSS3D HTML is never hidden by 3D objects in front of it | Put the HTML layer under a transparent WebGL canvas and render a plane that writes depth but no colour where the HTML is |

## Motion and checking

- Motion driven by analytic easing curves of a time value can be reproduced frame by frame, so any moment can be screenshotted exactly. Springs and physics that integrate frame by frame cannot.
- Headless screenshots catch broken frames and composition, not jank. Judge motion on the real machine.
- Windows with "animation effects" turned off reports `prefers-reduced-motion`, which can silently stop animations.

## Performance

- Cap the pixel ratio (`Math.min(devicePixelRatio, 2)`).
- Shadow maps are costly: redraw them only while something moves (`shadowMap.autoUpdate = false`, `needsUpdate = true` on change).
- `renderer.info.render.calls` and `.triangles` give draw calls and triangles per frame.
- Offer a way to switch heavy effects off on a slower machine.
