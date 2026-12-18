import hmac
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=False)

from app.schemas.prediction import RFMPredictionRequest, RFMPredictionResponse
from app.schemas.analysis import RFMAnalysisRequest, RFMAnalysisResponse
from app.services.model_service import model_service
from app.services.rfm_service import rfm_service

TOKEN = os.environ.get("ML_INTERNAL_TOKEN", "")
if len(TOKEN.encode()) < 32 or not TOKEN.isascii() or not TOKEN.isalnum():
    raise RuntimeError("ML_INTERNAL_TOKEN wajib diisi dengan secret acak alfanumerik minimal 32 karakter.")

app = FastAPI(title="ORLIN CRM ML Service", version="1.1.0",
              description="Private inference service, frozen RFM K-Means model")


def require_internal_token(x_orlin_ml_token: str | None = Header(default=None)):
    supplied = (x_orlin_ml_token or "").encode()
    if not hmac.compare_digest(supplied, TOKEN.encode()):
        raise HTTPException(status_code=401, detail="Internal authentication required.")


@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    return JSONResponse(status_code=422, content={"detail": "Payload ML tidak valid.", "error_count": len(exc.errors())})


@app.get("/")
def root():
    return {"success": True, "application": "ORLIN CRM ML Service", "message": "ML Service is running"}


@app.get("/health")
def health():
    return {"success": True, "status": "healthy", "model": model_service.metadata["model_name"],
            "model_version": model_service.metadata["model_version"], "k": 4,
            "preprocessing": "StandardScaler", "artifact_fingerprint": model_service.fingerprint}


@app.get("/model-info", dependencies=[Depends(require_internal_token)])
def model_info():
    return model_service.info()


@app.post("/predict", response_model=RFMPredictionResponse, dependencies=[Depends(require_internal_token)])
def predict(payload: RFMPredictionRequest):
    return model_service.predict(payload.recency, payload.frequency, payload.monetary)


@app.post("/analyze-rfm", response_model=RFMAnalysisResponse, dependencies=[Depends(require_internal_token)])
def analyze_rfm(payload: RFMAnalysisRequest):
    try:
        return rfm_service.analyze(payload.transactions, payload.reference_date)
    except ValueError as error:
        # All explicit aggregate validation errors are generic, not full payloads.
        raise HTTPException(status_code=400, detail="Data RFM tidak dapat diproses.") from error
