from datetime import date
from decimal import Decimal
from typing import Annotated
from pydantic import BaseModel, ConfigDict, Field

MAX_ID = 9_007_199_254_740_991
MAX_AMOUNT = Decimal("9999999999999.99")
MAX_VISITS = 50_000
MAX_CUSTOMERS = 5_000

PositiveId = Annotated[int, Field(strict=True, ge=1, le=MAX_ID)]
Money = Annotated[Decimal, Field(ge=0, le=MAX_AMOUNT, max_digits=15, decimal_places=2)]


class TransactionRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")
    transaction_id: PositiveId
    customer_id: PositiveId
    transaction_date: date
    total_amount: Money


class RFMAnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reference_date: date
    transactions: list[TransactionRecord] = Field(min_length=1, max_length=MAX_VISITS)


class CustomerRFMResult(BaseModel):
    customer_id: PositiveId
    last_transaction_date: date
    recency: int = Field(ge=0)
    frequency: int = Field(ge=1)
    monetary: float = Field(ge=0, allow_inf_nan=False)
    cluster: int = Field(ge=0, le=3)
    segment_code: str
    segment_name: str
    silhouette_value: float | None = Field(default=None, ge=-1, le=1, allow_inf_nan=False)


class ModelMetrics(BaseModel):
    silhouette_score: float | None = Field(default=None, ge=-1, le=1, allow_inf_nan=False)
    davies_bouldin_index: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    calinski_harabasz_score: float | None = Field(default=None, ge=0, allow_inf_nan=False)


class RFMAnalysisResponse(BaseModel):
    reference_date: date
    frequency_policy: str
    total_customers: int
    total_transactions: int
    model_version: str
    artifact_fingerprint: str
    preprocessing: str
    k: int
    metrics: ModelMetrics
    results: list[CustomerRFMResult]
