import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from scanner import scan_source
from parser import parse_source

app = FastAPI(title="SIFT Token Factory API", version="1.0.0")

# Set CORS_ORIGINS on the hosting provider to your deployed frontend origin(s),
# comma-separated. Example: https://your-sift-site.vercel.app
_origins = [origin.strip().rstrip("/") for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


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
