# Guidelines

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

# MatchFitCV — Agent Notes

Chrome Extension (Manifest V3) that scrapes job pages and generates tailored CVs via LLM + Typst-to-PDF compilation.

## Build & Dev

- **Package manager**: `package-lock.json` is canonical; `bun.lock` also exists but prefer npm.
- **Dev**: `npm run dev` starts Vite dev server.
- **Build**: `npm run build` runs `tsc -b && vite build`. Type-check must pass first.
- **Watch**: `npm run watch` runs `tsc -b --watch` and `vite build --watch` in parallel.
- **Lint**: `npm run lint` runs `biome check`.
- **Tests**: Playwright at `tests/`. Two projects:
  - `npm run test:unit` (30 tests, pure functions, no browser)
  - `npm run test:e2e` (20 tests, builds extension + loads into Chromium)
  - `npm test` runs all 50 tests.

## Architecture

Built with `vite-plugin-web-extension`. Entrypoints defined in `manifest.json`:

| Entry | Path | Role |
|---|---|---|
| Background (service worker) | `src/background/service-worker.ts` | Orchestrates LLM calls, state machine, and PDF compilation |
| Content script | `src/content/content-script.ts` | Injected into all pages; scrapes job descriptions and injects floating buttons inside a Shadow DOM |
| Popup | `src/popup/` | React app showing generation status spinner / questions / errors |
| Options page | `src/options/` | React app for profile, API settings, site selectors, templates, GitHub import, backup/restore |
| Offscreen document | `src/offscreen/` | Hidden page that creates a sandbox iframe for WASM Typst compilation; resolves fonts |
| Sandbox (WASM) | `src/sandbox/` | CSP-isolated iframe that runs `typst-ts-web-compiler` WASM (MV3 service workers + offscreen cannot run WASM directly) |

Shared code lives in `src/shared/` (types, storage, API, prompts, templates, constants, GitHub helpers). **Never import from popup/options into background or content scripts** — the shared folder is the only safe cross-boundary dependency.

## Key Conventions

- **TypeScript strictness**: `verbatimModuleSyntax: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `erasableSyntaxOnly: true`. Use `import type { ... }` for type-only imports; unused variables will fail the build.
- **Imports**: `allowImportingTsExtensions: true` — import with `.ts` extension (e.g., `../shared/types.ts`).
- **Tailwind v4**: configured via `@tailwindcss/vite` plugin. Stylesheet is `src/index.css` with a single line `@import "tailwindcss";`. No `tailwind.config.js`.
- **WASM**: `@myriaddreamin/typst-ts-web-compiler` excluded from Vite's `optimizeDeps`. `vite-plugin-wasm` plugin handles WASM loading.
- **Vite build**: `modulePreload: false` (unnecessary for extension context). `vite-plugin-web-extension` configured with 4 additional HTML inputs: popup, options, offscreen, sandbox.
- **zod validation**: LLM's `requestMissingInformation` tool uses a zod schema (`z.object`). Also validates `EXTRACT_JOB` description length (>100 chars).
- **`crypto.randomUUID()`** used for all ID generation throughout.
- **`readonly`** on all interface properties — immutability-by-convention.
- **Profile picture injection**: After LLM generation, `__PROFILE_PICTURE__` placeholder is replaced by injecting `@preview/based:0.2.0` package code to decode base64 image. LLM never sees the raw image.
- **Font system**: Templates specify `FontSource[]` (google or bundled). Offscreen document resolves fonts at compile time — Google Fonts via `google-fonts.json` + fetch, bundled from `public/fonts/`.
- **`src/popup/components/`** is empty (created but unused). `src/content/styles.css` is vestigial (6 lines, styling is inline).
- **`injectProfilePicture`** extracted to `src/shared/profile-picture.ts` as a pure function (no chrome API deps) for testability.
- **`pdfjs-dist`** used in integration tests to render compiled PDFs and verify text content.

## Runtime Flow

1. Content script detects a job page via configurable site selectors (`chrome.storage.local` key `matchfit_selectors`) and injects a **Generate CV** button.
2. On click, it sends `EXTRACT_JOB` message to the service worker with URL, title, and description.
3. Service worker fetches the user's global profile and settings (`matchfit_profile`, `matchfit_settings`), builds a prompt, and calls the LLM via Vercel AI SDK `generateText()` (OpenAI-compatible provider) with a `requestMissingInformation` tool (zod schema).
4. LLM returns either:
   - Tool call with `questions` → content script shows a question modal; answers sent back via `ANSWER_QUESTIONS`, LLM called again with answers injected into prompt.
   - Typst source inside ` ```typ ` fence (or raw Typst heuristics `#show`/`#import`) → worker sets state to `compiling`, replaces `__PROFILE_PICTURE__` placeholder with base64 image via `@preview/based:0.2.0`.
5. Service worker opens an **offscreen document** (`src/offscreen/index.html`) or reuses an existing one. Sends a `COMPILE` message with Typst source and font sources.
6. Offscreen document resolves fonts (Google Fonts via `google-fonts.json` fetch / bundled `public/fonts/`), then forwards Typst source + font buffers to a hidden **sandbox iframe** (`src/sandbox/index.html`).
7. Sandbox iframe runs `$typst.pdf()` using the WASM compiler, returns base64 PDF via `postMessage` to offscreen, which relays back to the service worker.
8. Service worker converts base64 to a data URL and triggers download via `chrome.downloads.download()`.

## Storage Keys

| Key | Purpose |
|---|---|
| `matchfit_profile` | Global user profile (JSON) with personal, experience, projects, education, skills, scraped data |
| `matchfit_settings` | API URL, key, model, selected template, GitHub token |
| `matchfit_generations` | Per-tab generation state machine (idle → analyzing → waiting-for-answers → generating → compiling → done/error) |
| `matchfit_selectors` | Array of site selectors for job scraping (auto-merged with defaults on read) |
| `matchfit_custom_templates` | User-defined Typst templates (uploaded as `.typ` files) |

## Gotchas

- **WASM isolation chain**: Service Worker → Offscreen Document → Sandbox iframe. This triple-hop is mandatory: MV3 service workers cannot load WASM, and the offscreen document's CSP doesn't allow `'wasm-unsafe-eval'` — only the sandbox page gets the relaxed CSP.
- **Offscreen document is mandatory**: The service worker creates an offscreen document (reason: `WORKERS`) to host the sandbox iframe and resolve fonts. A new one is created per compilation and closed after.
- **Button injection uses Shadow DOM**: The content script attaches buttons to a shadow root under `#matchfit-cv-host` to avoid style leakage.
- **LinkedIn import**: On `linkedin.com/in/*` pages, the content script injects an **Import to MatchFitCV** button that scrapes the profile and sends `LINKEDIN_IMPORT` to the background.
- **No preview command works as a real extension**: `npm run preview` only previews the Vite build output; to test, load `dist/` as an unpacked extension in Chrome.
- **LLM response parsing**: The API layer expects either a fenced ` ```typ ` code block or raw Typst heuristics (`#show`, `#import`). The `requestMissingInformation` tool (zod-validated) is the only mechanism for question fallback — JSON-based fallback parsing is no longer used.
- **Font artifacts**: `google-fonts.json` (46K lines, ~7MB) is copied to `public/` for runtime access. `public/fonts/` has 17 bundled font files (Source Sans 3 + Font Awesome 7). WASM binary `typst_ts_web_compiler_bg.wasm` is also in `public/`.
- **Profile picture**: Stored as base64 data URL (<500KB enforced in options UI). The LLM never sees the image — only the `__PROFILE_PICTURE__` placeholder. Replacement happens in the background worker after LLM generation.
