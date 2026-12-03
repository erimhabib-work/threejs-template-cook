// Contract between the scene and scripts/cook-stills.mjs (see docs/cook.md).
//
// The scene calls registerCook() once with a function that draws one frame at a given time.
// The stills script then freezes the live loop and calls window.cook.renderAt() for each shot
// or frame, so every still is repeatable: same camera, same time, same pixels every round.
//
// Keep this contract when you replace the starter scene:
//   1. drive all animation from a time value t (seconds), never from the wall clock directly
//   2. skip your animation loop while isCookFrozen() is true
//   3. call registerCook({ renderer, camera, shots, renderFrame }) after the scene is built
//      (await any loading first: the script waits for window.cook.ready)

export function isCookFrozen() {
  return Boolean(window.cook?.frozen);
}

export function applyShot(camera, shot) {
  camera.position.set(...shot.position);
  camera.lookAt(...shot.target);
  if (shot.fov) camera.fov = shot.fov;
  camera.updateProjectionMatrix();
}

export function registerCook({ renderer, camera, shots, renderFrame }) {
  window.cook = {
    ready: true,
    frozen: false,
    shots,
    // Draws one frame. shot: a key of shots, or null to keep the scene's own camera
    // (film timelines). t: seconds; defaults to the shot's t.
    // warmup: frames rendered first, at the times just before t (spaced 1/fps, not below 0), so
    // effects that build up over frames (TAA, eye adaptation, accumulation, simulations) have
    // the history they would have in playback. 0 draws t cold.
    async renderAt({ shot = null, t, width, height, warmup = 0, fps = 30 } = {}) {
      this.frozen = true;
      const preset = shot ? shots[shot] : null;
      if (shot && !preset) throw new Error(`unknown shot ${shot}`);
      const [w, h] = width && height ? [width, height] : preset?.size ?? [1920, 1080];
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = `${w}px`;
      renderer.domElement.style.height = `${h}px`;
      camera.aspect = w / h;
      if (preset) applyShot(camera, preset);
      camera.updateProjectionMatrix();
      const T = t ?? preset?.t ?? 0;
      for (let i = warmup; i >= 1; i--) await renderFrame(Math.max(0, T - i / fps));
      await renderFrame(T);
      // Let the compositor present the frame before the screenshot.
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    },
  };
}
