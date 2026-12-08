import unittest
from tempfile import TemporaryDirectory
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from backend import main
from backend.analytics import forecast, allocate_budget

def test_full_workflow(tmp_path):
    client=TestClient(main.app)
    rows=[dict(date="2026-12-01",product="Rice",units=2,price=100,cost=60,stock=1,order_id="a"),
          dict(date="2026-12-01",product="Oil",units=1,price=100,cost=50,stock=2,order_id="a")]
    assert client.get("/").status_code==200
    assert client.put("/api/dataset",json={"rows":rows}).json()["rows_saved"]==2
    assert len(client.get("/api/dataset").json()["rows"])==2
    result=client.get("/api/analytics").json()
    assert result["revenue_30d"]==300 and result["gross_profit_30d"]==130
    assert client.get("/api/budget?amount=100").json()["spent"]<=100
    assert client.post("/api/assistant",json={"question":"profit"}).status_code==400
    def fake(question, metrics):
        assert metrics["gross_profit_30d"]==130
        assert "order_id" not in str(metrics)
        return "Gross profit: INR 130"
    with patch.object(main,"ask_gemini",fake):
        result=client.post("/api/assistant",json={"question":"profit","share_aggregates":True})
    assert result.json()["provider"]=="Gemini"
    assert "130" in result.json()["answer"]
    invalid=dict(rows[0],units=-1)
    assert client.put("/api/dataset",json={"rows":[invalid]}).status_code==422
    assert len(client.get("/api/dataset").json()["rows"])==2

def test_forecast():
    assert forecast([1,2,3,4],2)==[5,6]

def test_budget():
    summary={"inventory":[{"product":"a","order_units":10,"order_cost":80},{"product":"b","order_units":5,"order_cost":50}]}
    result=allocate_budget(summary,45)
    assert result["spent"]==40 and result["remaining"]==5

class APITests(unittest.TestCase):
    def test_workflow(self):
        with TemporaryDirectory() as tmp, patch.object(main,"DB",Path(tmp)/"test.db"), patch.dict("os.environ",{"GEMINI_API_KEY":"test-only"}):
            test_full_workflow(Path(tmp))
    def test_trend(self):
        test_forecast()
    def test_cash_budget(self):
        test_budget()
