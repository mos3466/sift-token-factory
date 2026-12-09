# SIFT — The Token Factory (Phase 1 scanner + Phase 2 parser)

An animated isometric factory that visualises a compiler scanner. React + TypeScript + SVG/CSS animation + Web Audio.
Phase 2 adds a **Parse** tab (Shift–Reduce trace, `Parsing successful`, parse tree, first syntax error). **Not included:** semantic checker and code generator (Phase 3).

## Run in VS Code
1. Install Node.js 18+. Open this folder in VS Code (`File → Open Folder`).
2. Terminal (`Ctrl+\``): `npm install` then `npm run dev`
3. Open the printed URL (usually http://localhost:5173) and press **Start Factory**.

## DEMO vs LIVE
- **DEMO** (default): `src/demo/demoScanner.ts` is a rough stand-in so the factory has data. Everything is labelled DEMO MODE. It is *not* your compiler.
- **LIVE API**: the frontend sends `POST /api/scan`; Vite proxies `/api` to `http://127.0.0.1:8000`.

### Connect your Python scanner
```
cd server
pip install -r requirements.txt
# implement scan_source() in scanner.py
uvicorn app:app --port 8000 --reload
```
Request: `{ "source": "analysis Grades ..." }`
Response:
```json
{
  "totalTokens": 24,
  "tokens": [{ "type": "KEYWORD", "line": 1, "lexeme": "analysis" }],
  "symbolTable": [{ "name": "students", "firstLine": 1 }],
  "errors": [{ "kind": "UNKNOWN_SYMBOL", "line": 7, "lexeme": "$", "message": "Line 7: unknown symbol \"$\"" }]
}
```
`type` ∈ KEYWORD, IDENTIFIER, NUMBER, TEXT, OPERATOR, DELIMITER. `kind` ∈ UNKNOWN_SYMBOL, UNCLOSED_STRING, MALFORMED_NUMBER, LONG_IDENTIFIER. Optional `col` on tokens/errors keeps same-line order exact. The contract is validated in `src/api/scanApi.ts`.

## Layout
| Path | What |
|---|---|
| `src/App.tsx` | state machine (idle → scanning → starting → running → done), wiring, sound triggers |
| `src/scene/FactoryScene.tsx` | the isometric SVG factory + token animation loop (belt, pushers, bins, QC) |
| `src/scene/iso.tsx` | isometric helpers (IsoBox, Pipe, Gear) |
| `src/components/` | Editor, Tokens table, Symbol table, Quality Control |
| `src/api/scanApi.ts` | **the API integration point** |
| `src/audio/sfx.ts` | synthesized sounds (start only after a click; mute button in header) |
| `src/theme.ts` | category colours and error labels |

## Phase 2 — Parse tab
Run both servers (two terminals):
```
# 1) Python API (scanner + SLR(1) parser)
cd server && pip install -r requirements.txt && uvicorn app:app --port 8000 --reload
# 2) website
npm install && npm run dev        # open http://localhost:5173
```
Open the **Parse** tab, pick an example (T1–T5) or write code, press **Run Parser**.
`POST /api/parse {"source": "..."}` → `{status: ok|syntax_error|lexical_error, message, trace[], tree, treeText, error{line,found,expected[]}}`.
The Parse tab always uses the Python server (even when the Scan tab is in DEMO mode).

Tests: `python tests/parser/run_tests.py` (add `--api` while the server runs). Report: `REPORT.md`. Reference data: `docs/`. Regenerate it with `python tools/gen_report_data.py`.

| Path | What |
|---|---|
| `server/scanner.py` | Phase 1 scanner (`re`, longest match) |
| `server/parser.py` | grammar, FIRST/FOLLOW, LR(0), SLR(1) table, driver |
| `src/components/ParseView.tsx`, `src/api/parseApi.ts`, `src/demo/parseExamples.ts` | Parse tab |

## Deploy (public link)

The Python API and the Vite frontend must both be hosted. A static frontend alone cannot run the Python parser. This repository includes `render.yaml` for the API service.

### 1) Deploy the Python API on Render
1. Push this project to a GitHub repository.
2. In Render, choose **New → Blueprint** and select the repository (Render reads `render.yaml`).
3. Wait for the `sift-parser-api` service to become live. Check `https://YOUR-API.onrender.com/health`; it should return `status: ok`.
4. In the API service environment settings, add `CORS_ORIGINS` with your exact frontend origin, for example `https://your-site.vercel.app` (no trailing slash).

### 2) Deploy the frontend on Vercel
1. Import the same GitHub repository into Vercel. Keep the project root as the repository root.
2. Add the environment variable `VITE_API_BASE_URL` with the API origin from Render, for example `https://sift-parser-api.onrender.com` (no `/api` at the end).
3. Deploy or redeploy after adding the variable.

### 3) Verify
- Open `https://YOUR-API.onrender.com/health` and confirm it returns JSON with `"status":"ok"`.
- Open the deployed frontend and try the **Parse** tab.
- If the browser reports a CORS error, make sure `CORS_ORIGINS` exactly matches the frontend domain, save, and redeploy/restart the API.

**Important:** Render's free web services may sleep after inactivity, so the first request can take a little time while the API wakes up. The local Vite proxy in `vite.config.ts` is only for local development; production uses `VITE_API_BASE_URL`.

### Run locally
Start the API in one terminal: `cd server && pip install -r requirements.txt && uvicorn app:app --host 127.0.0.1 --port 8000 --reload`. Start the frontend in another terminal: `npm install && npm run dev`.
