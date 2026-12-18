from pydantic import BaseModel, ConfigDict, Field


class RFMPredictionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    recency: int = Field(strict=True, ge=0, le=3652058)
    frequency: int = Field(strict=True, ge=1, le=50000)
    monetary: float = Field(ge=0, le=9999999999999.99, allow_inf_nan=False)


class RFMPredictionResponse(BaseModel):
    recency: int
    frequency: int
    monetary: float
    cluster: int
    segment_code: str
    segment_name: str
    model_version: str
    artifact_fingerprint: str
