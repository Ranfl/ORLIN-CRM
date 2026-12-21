from datetime import date
import unittest
import numpy as np
from app.services.rfm_service import aggregate_rfm, RFMService

REF = date(2026, 6, 30)
def tx(i, c, d, money):
    return dict(transaction_id=i, customer_id=c, transaction_date=d, total_amount=money)

class FakeScaler:
    def transform(self, frame):
        assert list(frame.columns) == ["Recency", "Frequency", "Monetary"]
        return frame.to_numpy()
class FakeModel:
    def predict(self, features):
        return np.array([0 if row[1] == 1 else 3 for row in features])
class FakeService:
    scaler = FakeScaler()
    model = FakeModel()
    metadata = {"model_version":"kmeans-v1","cluster_mapping":{"0":{"code":"VVIP","name":"VVIP"},"3":{"code":"LOYAL","name":"LOYAL"}}}
    fingerprint = "fake"

class RfmTests(unittest.TestCase):
    def test_same_date_single_visit_and_decimal(self):
        result=aggregate_rfm([tx(1,1,"2026-06-29","0.10"),tx(2,1,"2026-06-29","0.20")],REF)[0]
        self.assertEqual((result["recency"],result["frequency"],result["monetary"]),(1,1,0.3))
    def test_independent_customers_and_distinct_dates(self):
        rows=aggregate_rfm([tx(1,1,"2026-06-29","1.00"),tx(2,1,"2026-06-29","2.00"),tx(3,1,"2026-06-30","3.00"),tx(4,2,"2026-06-30","4.00")],REF)
        self.assertEqual([(r["customer_id"],r["frequency"],r["monetary"]) for r in rows],[(1,2,6.0),(2,1,4.0)])
    def test_duplicate_and_future_rejected(self):
        row=tx(1,1,"2026-06-29","2.00")
        for rows in [[row,row],[tx(1,1,"2026-07-01","1.00")]]:
            with self.assertRaises(ValueError): aggregate_rfm(rows,REF)
    def test_one_cluster_null_metrics(self):
        result=RFMService(FakeService()).analyze([tx(1,1,"2026-06-29","1.00")],REF)
        self.assertEqual(result["total_transactions"],1)
        self.assertTrue(all(val is None for val in result["metrics"].values()))
        self.assertIsNone(result["results"][0]["silhouette_value"])
    def test_evaluable_metrics(self):
        rows=[tx(1,1,"2026-06-29","1.00"),tx(2,2,"2026-06-30","2.00"),tx(3,3,"2026-06-30","4.00"),tx(4,3,"2026-06-29","2.00")]
        result=RFMService(FakeService()).analyze(rows,REF)
        self.assertEqual(result["total_customers"],3)
        self.assertIsNotNone(result["metrics"]["silhouette_score"])

if __name__=="__main__": unittest.main()
