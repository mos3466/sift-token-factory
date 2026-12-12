# SIFT — The Token Factory (Phases 1–3)

An animated isometric factory that visualises a compiler scanner. React + TypeScript + SVG/CSS animation + Web Audio.
Phase 2 adds a **Parse** tab (Shift–Reduce trace, `Parsing successful`, parse tree, first syntax error). Phase 3 adds semantic analysis, a scoped symbol table, type checking, and Python code generation in the **Phase 3** tab.

## Run in VS Code
1. Install Node.js 18+. Open this folder in VS Code (`File → Open Folder`).
2. Terminal (`Ctrl+\``): `npm install` then `npm run dev`
3. Open the printed URL (usually http://localhost:5173) and press **Start Factory**.

## DEMO vs LIVE
- **DEMO** (default): `src/demo/demoScanner.ts` is a rough stand-in so the factory has data. Everything is labelled DEMO MODE. It is *not* your compiler.
- **LIVE API**: the frontend sends `POST /api/scan` to the same origin. During local development Vite proxies `/api` to `http://127.0.0.1:8000`.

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
For local development, run both servers (two terminals):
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

## Phase 3 — Semantic analysis and code generation

The **Phase 3** tab sends the current Sift program to `POST /api/phase3`. The server runs the existing scanner and parser first; only syntactically valid programs proceed to semantic analysis. The UI shows declared tables, columns, and variables, semantic diagnostics, and generated Python. Python is generated only when semantic checking succeeds.

The pipeline modules are `server/symbol_table.py`, `server/type_checker.py`, `server/code_generator.py`, and `server/phase3_pipeline.py`. They consume the existing parser tree format; `server/scanner.py` and `server/parser.py` remain unchanged. The generator handles LOAD, LET, assignment, KEEP, SORT, SHOW, PLOT, IF/OTHERWISE, arithmetic, comparisons, and the aggregate functions used by the examples (`count`, `mean`, `sum`, `max`).

Run the Phase 3 tests with `python tests/parser/test_phase3.py`. Generated programs require pandas and matplotlib when executed; those are not server dependencies because the application displays generated code rather than running it.

## Deploy as one Render Docker service

The Dockerfile builds the Vite production frontend, installs the Python dependencies, and runs both through one FastAPI service. FastAPI serves the built frontend and the scanner/parser API from the same origin, so production requires no `VITE_API_BASE_URL`, `CORS_ORIGINS`, or second hosting provider. Render provides HTTPS for the public service URL; camera access in browsers is permitted only in a secure context (HTTPS or localhost).

1. Push the repository, including `Dockerfile` and `render.yaml`, to GitHub.
2. In Render, select **New → Blueprint**, choose the repository, and apply the `sift-token-factory` web service defined in `render.yaml`.
3. If creating the service manually instead, choose **New → Web Service → Docker**, select the repository root as the root directory, and use the repository's `Dockerfile`. Do not enter separate build or start commands.
4. No environment variables or disk are required. Render provides `PORT`; the container listens on `0.0.0.0`.
5. After deploy, verify `https://YOUR-SERVICE.onrender.com/health` returns `{"status":"ok","service":"sift-parser-api"}`, then open the same HTTPS origin and try **LIVE API** on Scan and **Run Parser** on Parse.

The service also keeps `/health` available for Render health checks. Free Render services may sleep after inactivity, so the first request can be delayed while the service wakes.

### Run locally
Start the API in one terminal: `cd server && pip install -r requirements.txt && uvicorn app:app --host 127.0.0.1 --port 8000 --reload`. Start the frontend in another terminal: `npm install && npm run dev`.
