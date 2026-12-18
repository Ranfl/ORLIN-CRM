import hashlib
import io
import json
import warnings
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler
from sklearn.exceptions import InconsistentVersionWarning

BASE_DIR = Path(__file__).resolve().parents[2]
MODEL_DIR = BASE_DIR / "models"
FEATURES = ["Recency", "Frequency", "Monetary"]
MODEL_VERSION = "kmeans-v1"
SKLEARN_VERSION = "1.6.1"
CLUSTER_CODES = {"0": "VVIP", "1": "AT_RISK", "2": "INACTIVE", "3": "LOYAL"}
ARTIFACT_HASHES = {
    "orlin_kmeans_model.pkl": "74571bf288bde40854c96848e16d15058c0effe867ccc9b47110d570267012f6",
    "orlin_model_metadata.json": "3907eff66d607ce709e3fe847b9b2200e714eca36a527497fc54c4aa31b23203",
    "orlin_rfm_scaler.pkl": "ace53fec21d50a82674775213953e1ccb8d7fdaa987e0984c284256fa9aa33ff",
}
ARTIFACT_FINGERPRINT = hashlib.sha256(
    "".join(f"{name}:{digest}\n" for name, digest in sorted(ARTIFACT_HASHES.items())).encode()
).hexdigest()


class ModelService:
    def __init__(self):
        if sklearn.__version__ != SKLEARN_VERSION:
            raise RuntimeError(
                f"scikit-learn harus {SKLEARN_VERSION}, saat ini {sklearn.__version__}. "
                "Gunakan virtual environment dan requirements yang benar."
            )
        verified = {}
        for name, expected in ARTIFACT_HASHES.items():
            content = (MODEL_DIR / name).read_bytes()
            if hashlib.sha256(content).hexdigest() != expected:
                raise RuntimeError(f"Hash artifact tidak cocok: {name}. Jangan load model yang tidak diverifikasi.")
            verified[name] = content
        self.metadata = json.loads(verified["orlin_model_metadata.json"].decode("utf-8"))
        if (self.metadata.get("model_version") != MODEL_VERSION
                or self.metadata.get("features") != FEATURES
                or self.metadata.get("k") != 4
                or self.metadata.get("preprocessing") != "StandardScaler"
                or {key: val["code"] for key, val in self.metadata["cluster_mapping"].items()} != CLUSTER_CODES):
            raise RuntimeError("Metadata model tidak cocok dengan baseline.")
        # Only retain/use the trusted original artifacts, not a user-uploaded pickle.
        # Loading from the very bytes that were hashed avoids a second disk read.
        with warnings.catch_warnings():
            warnings.simplefilter("error", InconsistentVersionWarning)
            self.scaler = joblib.load(io.BytesIO(verified["orlin_rfm_scaler.pkl"]))
            self.model = joblib.load(io.BytesIO(verified["orlin_kmeans_model.pkl"]))
        if (not isinstance(self.scaler, StandardScaler)
                or not isinstance(self.model, KMeans)
                or list(self.scaler.feature_names_in_) != FEATURES
                or self.scaler.n_features_in_ != 3
                or self.model.n_features_in_ != 3
                or self.model.n_clusters != 4
                or self.model.cluster_centers_.shape != (4, 3)
                or not np.isfinite(self.model.cluster_centers_).all()
                or not np.isfinite(self.scaler.mean_).all()
                or not np.isfinite(self.scaler.scale_).all()
                or np.any(self.scaler.scale_ <= 0)):
            raise RuntimeError("Struktur fitted scaler/model tidak sesuai.")
        self.fingerprint = ARTIFACT_FINGERPRINT

    def predict(self, recency, frequency, monetary):
        frame = pd.DataFrame([[recency, frequency, monetary]], columns=FEATURES, dtype=float)
        cluster = int(self.model.predict(self.scaler.transform(frame))[0])
        mapping = self.metadata["cluster_mapping"][str(cluster)]
        return {"recency": recency, "frequency": frequency, "monetary": monetary,
                "cluster": cluster, "segment_code": mapping["code"], "segment_name": mapping["name"],
                "model_version": MODEL_VERSION, "artifact_fingerprint": self.fingerprint}

    def info(self):
        centers = self.scaler.inverse_transform(self.model.cluster_centers_)
        return {
            "model_version": MODEL_VERSION, "artifact_fingerprint": self.fingerprint,
            "sklearn_version": sklearn.__version__, "features": FEATURES, "k": 4,
            "preprocessing": "StandardScaler", "training_period": {
                "start_date": "2023-07-01", "end_date": "2026-06-30", "reference_date": "2026-06-30"},
            "centroid_type": "frozen_training_centers",
            "centroids": [
                {"cluster": i, "segment_code": self.metadata["cluster_mapping"][str(i)]["code"],
                 "scaled": dict(zip(FEATURES, map(float, self.model.cluster_centers_[i]))),
                 "original_scale": dict(zip(FEATURES, map(float, centers[i])))}
                for i in range(4)
            ],
        }


model_service = ModelService()
