// Visual check for the three.js scene. Start `npm run dev` first, then:
//   dev-browser --headless run scripts/visual-check.js
// Prints the screenshot path, the WebGL renderer string and every console message.
const page = await browser.getPage("three");
const consoleLines = [];
page.on("console", (m) => consoleLines.push(`${m.type()}: ${m.text()}`));
page.on("pageerror", (e) => consoleLines.push(`uncaught: ${e.message}`));
await page.goto("http://localhost:5173/", { waitUntil: "load" });
await page.waitForSelector("#scene");
await new Promise((r) => setTimeout(r, 1500));
const webgl = await page.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return null;
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  return {
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    version: gl.getParameter(gl.VERSION),
  };
});
const webgpu = await page.evaluate(async () => {
  const adapter = navigator.gpu ? await navigator.gpu.requestAdapter() : null;
  return adapter ? `${adapter.info.vendor} ${adapter.info.architecture}`.trim() : null;
});
const shot = await page.shot({ name: "three-check.png" });
page.removeAllListeners("console");
page.removeAllListeners("pageerror");
({
  screenshot: shot.path,
  webgl,
  webgpu,
  errors: consoleLines.filter((l) => /^(error|uncaught)/.test(l)),
  console: consoleLines,
});
