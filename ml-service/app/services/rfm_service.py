from datetime import date
from decimal import Decimal
import math

import numpy as np
import pandas as pd
from sklearn.metrics import silhouette_samples, davies_bouldin_score, calinski_harabasz_score
from app.schemas.analysis import MAX_AMOUNT, MAX_CUSTOMERS, MAX_VISITS, TransactionRecord

FEATURES = ["Recency", "Frequency", "Monetary"]
FREQUENCY_POLICY = "distinct_customer_wib_date_v1"


def aggregate_rfm(transactions, reference_date):
    if not transactions or len(transactions) > MAX_VISITS:
        raise ValueError(f"Jumlah transaksi harus 1-{MAX_VISITS}.")
    if type(reference_date) is not date:
        raise ValueError("reference_date tidak valid.")
    seen = set()
    customers = {}
    for raw in transactions:
        tx = raw if isinstance(raw, TransactionRecord) else TransactionRecord.model_validate(raw)
        if tx.transaction_id in seen:
            raise ValueError("ID transaksi duplikat. Data header harus unik.")
        seen.add(tx.transaction_id)
        if tx.transaction_date > reference_date:
            raise ValueError("Terdapat transaksi setelah reference_date.")
        row = customers.setdefault(tx.customer_id, {"last": tx.transaction_date, "dates": set(), "money": Decimal(0)})
        row["last"] = max(row["last"], tx.transaction_date)
        row["dates"].add(tx.transaction_date)
        row["money"] += tx.total_amount
        if row["money"] > MAX_AMOUNT:
            raise ValueError("Total monetary pelanggan melebihi kapasitas database.")
        if len(customers) > MAX_CUSTOMERS:
            raise ValueError(f"Jumlah pelanggan melebihi batas {MAX_CUSTOMERS}.")
    return [
        {"customer_id": customer, "last_transaction_date": row["last"],
         "recency": (reference_date - row["last"]).days, "frequency": len(row["dates"]),
         "monetary": float(row["money"])}
        for customer, row in sorted(customers.items())
    ]


class RFMService:
    def __init__(self, model=None):
        self.model_service = model

    def analyze(self, transactions, reference_date):
        rows = aggregate_rfm(transactions, reference_date)
        if self.model_service is None:
            from app.services.model_service import model_service
        else:
            model_service = self.model_service
        features = pd.DataFrame(
            [[r["recency"], r["frequency"], r["monetary"]] for r in rows],
            columns=FEATURES, dtype=float,
        )
        scaled = model_service.scaler.transform(features)
        if not np.isfinite(scaled).all():
            raise ValueError("Hasil preprocessing tidak finite.")
        clusters = model_service.model.predict(scaled)
        n_clusters = len(set(clusters.tolist()))
        samples = [None] * len(rows)
        metrics = {"silhouette_score": None, "davies_bouldin_index": None, "calinski_harabasz_score": None}
        if 2 <= n_clusters < len(rows):
            samples = np.asarray(
    silhouette_samples(scaled, clusters),
    dtype=float
).tolist()
            metrics = {
                "silhouette_score": float(np.mean(samples)),
                "davies_bouldin_index": float(davies_bouldin_score(scaled, clusters)),
                "calinski_harabasz_score": float(calinski_harabasz_score(scaled, clusters)),
            }
            if not all(math.isfinite(v) for v in [*samples, *metrics.values()]):
                raise ValueError("Metrik clustering tidak finite.")
        mapping = model_service.metadata["cluster_mapping"]
        for i, row in enumerate(rows):
            cluster = int(clusters[i])
            segment = mapping[str(cluster)]
            row.update(cluster=cluster, segment_code=segment["code"], segment_name=segment["name"],
                       silhouette_value=samples[i])
        return {
            "reference_date": reference_date, "frequency_policy": FREQUENCY_POLICY, "total_customers": len(rows), "total_transactions": len(transactions),
            "model_version": model_service.metadata["model_version"], "artifact_fingerprint": model_service.fingerprint,
            "preprocessing": "StandardScaler", "k": 4, "metrics": metrics, "results": rows,
        }


rfm_service = RFMService()
