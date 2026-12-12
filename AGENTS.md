# AGENTS.md — ATELIER / 04

## 1. Project & Deployment Architecture
- **Repository:** `https://github.com/jasondu/atelier-04` (GitHub Pages frontend at `https://jasondu.github.io/atelier-04/`).
- **Stack:**
  - **Frontend (`web/`):** Static HTML/CSS/JS workbench for 60fps spatial interactions, transparent layer compositing, and client-side Swiss-grid Lookbook poster export.
  - **Middleware (`worker/`):** Cloudflare Workers serverless proxy (`wrangler.toml`, `src/index.js`) handling CORS preflight, temporary public image hosting (`/api/upload`), task creation (`/api/atelier/create`), and task polling (`/api/atelier/status`) for `kie.ai` (`nano-banana-3`).
  - **CI/CD (`.github/workflows/deploy.yml`):** Automated pipeline triggered on `push` to `main` and `workflow_dispatch` that deploys the Cloudflare Worker first, injects the deployed Worker URL into `web/config.js`, and deploys `web/` to GitHub Pages.

## 2. Four-Layer Decoupled Spatial Model
- **Layer 0 (`Background`):** Independent studio or location scene (`limestone`, `gallery`, `backstage`) that can switch cleanly without altering character identity or rail layout.
- **Layer 1 (`Model`):** Transparent model layer with bottom-center ground anchor and contact shadow, keeping face, hair, hands, body proportions, and basewear consistent across try-on and pose changes.
- **Layer 2 (`Rail & Hanger`):** Top brushed-steel clothing rail with empty hook slot (`+`) and independent hangers; supports pull-down unhook with spring/damping recovery and smooth upward retraction when entering studio shoot mode.
- **Layer 3 (`Garment`):** Transparent garment items normalized to top-center neck/hanger anchor and standard shoulder scale; supports horizontal browsing, pull-down drag, magnetic snap outline near the model, and silk-scan release feedback.

## 3. End-to-End User Flow
1. **01 · Sketch & Extract to Rail:** Open the frosted workbench (`+ SKETCH`), draw on canvas or upload a reference image with garment spec, and generate a transparent hanging garment into the rail while keeping optimistic placeholder states during 3–6s generation.
2. **02 · Drag & Magnetic Try-On:** Drag a garment downward past threshold to unhook, show the white dashed magnetic outline around the model in range, and run a silk-scan transition on release.
3. **03 · Enter Studio Shoot:** Retract the top clothing rail smoothly upward out of frame, expand the shooting viewport, and show corner viewfinder guides (`STUDIO · 50MM F/2.0`).
4. **04 · Pose & Scene Selection:** Switch model poses (`front`, `turn`, `walk`) and switch background scenes (`limestone`, `gallery`, `backstage`), using pre-decoded images (`img.decode()`) before swapping textures.
5. **05 · Lookbook Poster Export:** Trigger shutter flash and render a 9:16 Swiss-grid editorial poster on a client-side `<canvas>` with `ATELIER / 04` header, issue/scene metadata, vertical side spec text, garment details, and barcode accent, supporting PNG download.

## 4. Security, API Key & Visual Design Rules
- **API Key Handling:** Never hardcode `kie.ai` API keys or secrets in `web/` or commit them to git. Store user-entered keys in browser `localStorage` via the UI `KEY` modal and pass them in the `X-Kie-Api-Key` request header to the Worker (with `env.KIE_API_KEY` fallback on the Worker if configured).
- **Kie.ai Reference Images:** Because `kie.ai` expects publicly reachable HTTPS image URLs rather than raw base64 strings in job inputs, convert user sketches/uploads via `/api/upload` before calling `/api/atelier/create`.
- **Fallback Mode:** When no API key is configured or a request fails, keep the UI usable with local vector/canvas fallbacks and non-blocking status toasts rather than crashing or blocking interaction.
- **Aesthetic Discipline:** Keep a minimalist editorial atelier and Swiss graphic grid aesthetic; avoid generic dashboard card grids, heavy sidebars, or cluttered bottom tab bars. Check `docs/references/` if present for visual layout cues.
- **Minimal Dependencies:** Do not add external build toolchains or extra npm packages unless explicitly requested.

## 5. Verification & Guardrails
- Keep changes scoped to the requested files and inspect `git status` and `git diff` after edits.
- Run syntax checks on JavaScript files (`node --check worker/src/index.js` and `node --check web/app.js`) before finishing a task.
- Ask before running destructive git commands (`reset --hard`, force push) or modifying unrelated repository files.