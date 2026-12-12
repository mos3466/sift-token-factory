from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from scanner import scan_source
from parser import parse_source
from phase3_pipeline import analyze

app = FastAPI(title="SIFT Token Factory API", version="1.0.0")
FRONTEND_DIST = Path(__file__).resolve().parent.parent / "dist"


@app.get("/health")
def health():
    return {"status": "ok", "service": "sift-parser-api"}


class ScanRequest(BaseModel):
    source: str


@app.post("/api/scan")
def scan(req: ScanRequest):
    try:
        return scan_source(req.source)
    except NotImplementedError as e:
        raise HTTPException(status_code=501, detail=str(e))


@app.post("/api/parse")
def parse(req: ScanRequest):
    """Phase 2: scanner -> SLR(1) parser. Returns trace, tree or the first syntax error."""
    return parse_source(req.source)


@app.post("/api/phase3")
def phase3(req: ScanRequest):
    """Run scanner, SLR(1) parser, semantic analysis, and Python generation in order."""
    return analyze(req.source)


if (FRONTEND_DIST / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")


@app.get("/{full_path:path}", include_in_schema=False)
def frontend(full_path: str):
    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not Found")
    index = FRONTEND_DIST / "index.html"
    if not index.is_file():
        raise HTTPException(status_code=404, detail="Frontend production build not found")
    return FileResponse(index)
