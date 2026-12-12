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

    def test_budget_never_rounds_cash_up(self):
        summary={"inventory":[{"product":"a","order_units":1,"order_cost":0.01},
                              {"product":"b","order_units":1,"order_cost":0.01}]}
        result=allocate_budget(summary,0.016)
        self.assertLessEqual(result["spent"],result["budget"])
        self.assertEqual(result["spent"],0.01)
        self.assertAlmostEqual(result["remaining"],0.006)
        self.assertEqual([item["affordable"] for item in result["plan"]],[1,0])

    def test_budget_exact_cents_and_free_items(self):
        summary={"inventory":[{"product":"free","order_units":3,"order_cost":0},
                              {"product":"a","order_units":3,"order_cost":0.10},
                              {"product":"b","order_units":2,"order_cost":0.04}]}
        result=allocate_budget(summary,0.09)
        self.assertEqual([item["affordable"] for item in result["plan"]],[3,2,1])
        self.assertEqual(result["spent"],0.09)
        self.assertEqual(result["remaining"],0)

    def test_connections_close_after_get_and_put(self):
        import sqlite3
        with TemporaryDirectory() as tmp, patch.object(main,"DB",Path(tmp)/"test.db"):
            original=sqlite3.connect
            connections=[]
            class TrackedConnection(sqlite3.Connection):
                closed=False
                def close(self):
                    self.closed=True
                    super().close()
            def record_connection(*args,**kwargs):
                con=original(*args,**kwargs,factory=TrackedConnection)
                connections.append(con)
                return con
            with patch.object(main.sqlite3,"connect",record_connection):
                client=TestClient(main.app)
                rows=[dict(date="2026-12-01",product="Rice",units=2,price=100,cost=60,stock=1,order_id="a")]
                self.assertEqual(client.put("/api/dataset",json={"rows":rows}).status_code,200)
                self.assertEqual(client.get("/api/dataset").json()["rows"][0]["product"],"Rice")
            self.assertEqual(len(connections),2)
            self.assertTrue(all(con.closed for con in connections))

    def test_failed_schema_setup_closes_connection(self):
        import sqlite3
        from unittest.mock import Mock
        con=Mock()
        con.execute.side_effect=sqlite3.OperationalError("synthetic schema error")
        with TemporaryDirectory() as tmp, patch.object(main,"DB",Path(tmp)/"test.db"), patch.object(main.sqlite3,"connect",return_value=con):
            with self.assertRaises(sqlite3.OperationalError):
                main.connect()
        con.close.assert_called_once()

    def test_budget_uses_actual_unit_cost_not_rounded_order_cost(self):
        from backend.analytics import summarize
        rows=[dict(date="2026-12-01",product="Tiny unit",units=1,price=1,cost=0.004,stock=0,order_id="x")]
        summary=summarize(rows,lead=1,safety=0)
        self.assertEqual(summary["inventory"][0]["order_units"],1)
        self.assertEqual(summary["inventory"][0]["order_cost"],0)
        self.assertEqual(allocate_budget(summary,0)["plan"][0]["affordable"],0)
        self.assertEqual(allocate_budget(summary,0.004)["plan"][0]["affordable"],0)
        result=allocate_budget(summary,0.01)
        self.assertEqual(result["plan"][0]["affordable"],1)
        self.assertLessEqual(result["spent"],0.01)

    def test_multiple_fractional_cost_items_cannot_overspend(self):
        summary={"inventory":[{"product":str(i),"order_units":1,"unit_cost":0.004,"order_cost":0} for i in range(10)]}
        result=allocate_budget(summary,0.01)
        self.assertEqual(sum(p["affordable"] for p in result["plan"]),2)
        self.assertEqual(result["spent"],0.01)
        self.assertAlmostEqual(sum(p["spend"] for p in result["plan"]), result["spent"])
        self.assertLessEqual(result["spent"],result["budget"])
