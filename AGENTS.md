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

- **Package manager**: both `bun.lock` and `package-lock.json` exist; use whichever is available.
- **Dev**: `npm run dev` starts Vite dev server.
- **Build**: `npm run build` runs `tsc -b && vite build`. Type-check must pass first.
- **Watch**: `npm run watch` runs `tsc -b --watch` and `vite build --watch` in parallel.
- **Lint**: `npm run lint` runs `eslint .`.
- **No tests** — there is no test runner, test files, or test scripts.

## Architecture

Built with `vite-plugin-web-extension`. Entrypoints defined in `manifest.json`:

| Entry | Path | Role |
|---|---|---|
| Background (service worker) | `src/background/service-worker.ts` | Orchestrates LLM calls, state machine, and PDF compilation |
| Content script | `src/content/content-script.ts` | Injected into all pages; scrapes job descriptions and injects floating buttons inside a Shadow DOM |
| Popup | `src/popup/` | React app showing generation status spinner / questions / errors |
| Options page | `src/options/` | React app for global profile, API settings, site selectors, and templates |
| Offscreen document | `src/offscreen/` | Hidden page that runs Typst WASM compiler (MV3 service workers cannot run WASM) |

Shared code lives in `src/shared/` (types, storage helpers, API calls, prompts, templates). **Never import from popup/options into background or content scripts** — the shared folder is the only safe cross-boundary dependency.

## Key Conventions

- **TypeScript strictness**: `verbatimModuleSyntax: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `erasableSyntaxOnly: true`. Use `import type { ... }` for type-only imports; unused variables will fail the build.
- **Imports**: `allowImportingTsExtensions: true` is enabled — import with `.ts` extension (e.g., `../shared/types.ts`).
- **Tailwind v4**: configured via `@tailwindcss/vite` plugin. Stylesheet is `src/index.css` with a single line `@import "tailwindcss";`. There is no `tailwind.config.js`.
- **WASM**: `@myriaddreamin/typst-ts-web-compiler` is explicitly excluded from Vite’s `optimizeDeps`.

## Runtime Flow

1. Content script detects a job page via configurable site selectors (`chrome.storage.local` key `matchfit_selectors`) and injects a **Generate CV** button.
2. On click, it sends `EXTRACT_JOB` message to the service worker with URL, title, and description.
3. Service worker fetches the user’s global profile and settings (`matchfit_profile`, `matchfit_settings`), builds a prompt, and calls the LLM via `ai` SDK (OpenAI-compatible).
4. LLM returns either:
   - `questions` JSON → popup shows a questionnaire; answers are sent back via `ANSWER_QUESTIONS` message.
   - Typst source inside ` ```typ ` fence → worker sets state to `compiling`.
5. Service worker opens an **offscreen document** (`src/offscreen/index.html`), sends it a `COMPILE` message with the Typst source.
6. Offscreen document compiles to PDF using `$typst.pdf()` and returns a blob URL; worker fetches the blob and triggers a download via `chrome.downloads`.

## Storage Keys

| Key | Purpose |
|---|---|
| `matchfit_profile` | Global user profile (JSON) |
| `matchfit_settings` | API URL, key, model, selected template |
| `matchfit_generation` | Current generation state machine |
| `matchfit_selectors` | Array of site selectors for job scraping |
| `matchfit_custom_templates` | User-defined Typst templates |

## Gotchas

- **Offscreen document is mandatory for WASM**: The service worker cannot load `typst-ts-web-compiler` WASM directly; it must create an offscreen document and message it.
- **Button injection uses Shadow DOM**: The content script attaches buttons to a shadow root under `#matchfit-cv-host` to avoid style leakage.
- **LinkedIn import**: On `linkedin.com/in/*` pages, the content script injects an **Import to MatchFitCV** button that scrapes the profile and sends `LINKEDIN_IMPORT` to the background.
- **No preview command works as a real extension**: `npm run preview` only previews the Vite build output; to test the extension, load `dist/` as an unpacked extension in Chrome.
- **LLM response parsing**: The API layer expects either a fenced ` ```typ ` code block or a JSON object with a `questions` array. Raw Typst heuristics (`#show`, `#import`) are accepted as a fallback.
