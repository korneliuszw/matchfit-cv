# MatchFitCV

A Chrome extension (Manifest V3) that scrapes job descriptions from job boards and generates tailored, print-ready CVs/Resumes in PDF format using AI + [Typst](https://typst.app/) compilation.

---

## How It Works

### The User Flow

1. **Build your profile** — Open the extension's Options page and fill in your personal info, work experience, projects, education, skills, and languages. You can also import your LinkedIn profile or GitHub repos.

2. **Browse job listings** — Visit any supported job board (LinkedIn Jobs, Indeed, Greenhouse, Lever, Wellfound, JustJoinIT, Pracuj.pl, eRecruiter). MatchFitCV automatically detects job pages and injects a **Generate CV** button.

3. **Click Generate** — The extension sends the job description along with your profile to an LLM (OpenAI-compatible), which writes a tailored CV as Typst source code based on the selected template.

4. **If questions arise** — The LLM may ask for missing essential info (email, phone, experience, education). A modal appears on the job page for you to answer.

5. **Compile to PDF** — Typst source is compiled to PDF using WASM-based `typst-ts-web-compiler` running in a sandboxed iframe. The PDF is automatically downloaded.

### The Technical Flow

```
Job Page                Service Worker              Offscreen Document          Sandbox Iframe
(Content Script)        (Background)                (Hidden Page)               (CSP-isolated)
     |                       |                            |                          |
     |-- EXTRACT_JOB ------->|                            |                          |
     |                       |-- load profile + settings  |                          |
     |                       |-- build prompt, call LLM   |                          |
     |                       |                            |                          |
     |<-- SHOW_QUESTIONS ----|  (if LLM needs info)       |                          |
     |-- ANSWER_QUESTIONS -->|                            |                          |
     |                       |-- re-call LLM with answers |                          |
     |                       |-- inject profile picture   |                          |
     |                       |                            |                          |
     |                       |-- COMPILE (runtime) ------>|                          |
     |                       |                            |-- resolve fonts          |
     |                       |                            |-- postMessage ---------->|
     |                       |                            |                          |-- $typst.pdf()
     |                       |                            |                          |-- WASM compilation
     |                       |                            |<-- { pdfBase64 } --------|
     |                       |<-- { pdfBase64 } ----------|                          |
     |                       |-- chrome.downloads.download()                          |
```

**The triple-hop isolation chain** is required by MV3 restrictions:
- **Service Worker** cannot load WASM directly.
- **Offscreen Document** has a CSP that doesn't allow `wasm-unsafe-eval`.
- **Sandbox Iframe** (listed in manifest's `"sandbox"` pages) gets a relaxed CSP, enabling WASM compilation.

---

## Setup

### Prerequisites

- Node.js >= 20
- npm
- Chrome (or any Chromium-based browser)

### Install

```bash
npm install
```

### Build

```bash
npm run build
```

This runs TypeScript type checking (`tsc -b`) then Vite build. Output goes to `dist/`.

### Load into Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `dist/` directory

### Configure

1. Click the extension icon in the toolbar and then the gear icon, or right-click the icon and select **Options**.
2. In the Options page, fill in your profile across the tabs (Profile, Experience, Projects, Education, Skills, Preferences).
3. Go to the **Settings** tab and configure:
   - **API URL** — Your OpenAI-compatible endpoint (default: `https://api.openai.com/v1`)
   - **API Key** — Your API key
   - **Model** — Model name (default: `gpt-4o`)

4. Visit a supported job board — the **Generate CV** button will appear.

---

## Development

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Vite dev server with HMR |
| `npm run build` | Type-check and build to `dist/` |
| `npm run watch` | Watch mode: rebuilds on changes |
| `npm run lint` | Run Biome checks |
| `npm run lint:fix` | Auto-format with Biome |
| `npm test` | Run all Playwright tests |
| `npm run test:unit` | Run unit tests only |
| `npm run test:e2e` | Build extension + run E2E tests |

### Project Structure

```
src/
├── background/          # Service worker (state machine, LLM orchestration)
│   └── service-worker.ts
├── content/             # Content script (button injection, job scraping, question modal)
│   └── content-script.ts
├── offscreen/           # Offscreen document (font resolution, sandbox bridge)
│   ├── index.html
│   ├── offscreen.ts
│   └── fonts.ts
├── sandbox/             # CSP-isolated iframe for WASM Typst compilation
│   ├── index.html
│   └── sandbox.ts
├── popup/               # React popup (status display: spinner, error, done)
│   └── App.tsx
├── options/             # React options page (full profile management, settings)
│   ├── App.tsx
│   └── components/      # 11 form components
└── shared/              # Cross-boundary shared code
    ├── types.ts         # All TypeScript interfaces (immutable by convention)
    ├── storage.ts       # Typed wrapper around chrome.storage.local
    ├── api.ts           # LLM integration (Vercel AI SDK + OpenAI)
    ├── prompts.ts       # Prompt builder for CV generation
    ├── templates.ts     # Built-in Typst templates
    ├── constants.ts     # Defaults: profile, settings, site selectors
    ├── github.ts        # GitHub API helpers (README import)
    └── profile-picture.ts  # Base64 image injection into Typst source
```

### Storage Keys

All data stored in `chrome.storage.local`:

| Key | Type | Purpose |
|---|---|---|
| `matchfit_profile` | `GlobalProfile` | Full user profile |
| `matchfit_settings` | `ExtensionSettings` | API config, template selection, GitHub token |
| `matchfit_generations` | `Record<number, GenerationState>` | Per-tab generation state machine |
| `matchfit_selectors` | `SiteSelector[]` | Site-specific job scraping CSS selectors |
| `matchfit_custom_templates` | `Template[]` | User-uploaded Typst templates |

### Key Conventions

- **Strict TypeScript**: `verbatimModuleSyntax`, `noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly`. Use `import type` for type-only imports. Import with `.ts` extension.
- **Immutability**: All interface properties use `readonly`.
- **No cross-boundary imports**: Only `src/shared/` can be imported across extension boundaries (background ↔ popup ↔ options).
- **Tailwind v4**: Single `@import "tailwindcss"` in `src/index.css`. No config file.
- **ID generation**: `crypto.randomUUID()` throughout.
- **Profile picture**: Stripped before sending to LLM. The `__PROFILE_PICTURE__` placeholder in generated Typst is swapped post-generation via `@preview/based:0.2.0`.

### Supported Job Boards

| Site | Scraping Method |
|---|---|
| LinkedIn Jobs | CSS selector `.jobs-description__content` |
| Indeed | CSS selector `#jobDescriptionText` |
| Greenhouse | CSS selector `.content` |
| Lever | CSS selector `.section.page-centered` |
| Wellfound | Class-contains `description` |
| JustJoinIT | `application/ld+json` JSON-LD |
| Pracuj.pl | `application/ld+json` JSON-LD |
| eRecruiter (SKK) | CSS selector `#offCont` |

All sites fall back to `document.body.innerText` if the primary selector yields nothing.

### Testing

Uses Playwright with two projects:

- **Unit tests** (`tests/shared/*.spec.ts`): Pure function tests for API parsing, prompt building, template resolution, and profile picture injection. No browser required.
- **Extension tests** (top-level `*.spec.ts`): Build the full extension, load it into a Chromium instance, and test content script behavior, popup states, options page, and end-to-end flows (including PDF text verification via `pdfjs-dist`).

```bash
npm run test:unit    # 30 unit tests
npm run test:e2e     # 20 E2E tests (builds extension first)
npm test             # all 50 tests
```

---

## Architecture Decisions

- **Shadow DOM** for button injection prevents style leakage from/to the host page.
- **WASM compilation via sandbox** — MV3 service workers cannot run WASM, and the offscreen document's CSP doesn't allow `wasm-unsafe-eval`. Hence the triple-hop chain.
- **One compilation at a time** — compilations are serialized to avoid resource contention.
- **Offscreen document lifecycle** — created per-compilation (reason: `WORKERS`), closed after completion.
- **LLM tool calling** — A single `requestMissingInformation` tool (zod-validated) allows the LLM to request essential missing data. The system prompt strongly discourages unnecessary tool use.
- **LLM response parsing** — Extracts Typst from ` ```typ ` fences, or detects raw Typst via `#show`/`#import` heuristics. Throws if neither found.

---

## License

MIT
