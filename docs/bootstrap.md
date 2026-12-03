# Bootstrap: for the agent

Goal: the repository builds and renders on this machine. Done when `npm run doctor` prints **Ready to develop** and you have looked at a screenshot of the starter scene (a blue sphere on a dark ground).

Fix what you can. Ask the user only for what needs their machine or their accounts. End with a short list of each step's result.

## Steps

1. **Install.** `npm install`.
2. **Doctor.** `npm run doctor`. For each FAIL:

   | Fails | Fix |
   | --- | --- |
   | Node 22 or newer | Ask the user to install Node 22 or newer |
   | Dependencies installed | `npm install`; if the registry is unreachable, the network settings are too strict |
   | Chrome found | Desktop: ask the user to install Chrome, or to set `CHROME_PATH` and restart the agent. Cloud: run `which google-chrome chromium` and set `CHROME_PATH` for this session |
   | Headless WebGL2 | Check that the flags in `scripts/chrome-path.mjs` reach Chrome. Software WebGL (SwiftShader or llvmpipe) is expected without a GPU |
   | A skill missing | The `.claude/` folder was not copied; restore it from the template |

   WARN lines are optional: `npm install -g dev-browser`; `pip install --user pillow numpy` (add `--break-system-packages` if pip refuses). Install them if you can, or tell the user what is missing.
3. **Look.** `npm run dev` in the background, then `dev-browser --headless run scripts/visual-check.js`. Read the screenshot and check that the console has no errors. Without `dev-browser`, use the Playwright MCP server if this session lists it.
4. **Build.** `npm run build`, then open `dist/index.html` from `file://` and check that it renders.
5. **Report** what passed, what you fixed, and what the user must do.
