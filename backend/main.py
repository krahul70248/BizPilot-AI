"""Local single-business API, SQLite persistence and frontend hosting."""
import os
import sqlite3
from contextlib import closing
from datetime import date
from pathlib import Path
from typing import Annotated
from fastapi import FastAPI, HTTPException, Query
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, ConfigDict
from dotenv import load_dotenv
from .analytics import summarize, allocate_budget
from .gemini import ask_gemini

load_dotenv()
ROOT=Path(__file__).resolve().parents[1]
DB=Path(os.getenv("BIZPILOT_DB", str(ROOT/"data"/"bizpilot.db")))
app=FastAPI(title="BizPilot API",version="2.0.0")

class Transaction(BaseModel):
    model_config=ConfigDict(allow_inf_nan=False, str_strip_whitespace=True)
    date: date
    product: str=Field(min_length=1,max_length=120)
    units: float=Field(ge=0,le=1e7)
    price: float=Field(ge=0,le=1e7)
    cost: float=Field(ge=0,le=1e7)
    stock: float=Field(ge=0,le=1e7)
    order_id: str=Field(min_length=1,max_length=120)

class Dataset(BaseModel):
    rows: list[Transaction]=Field(min_length=1,max_length=50000)

class Question(BaseModel):
    question: str=Field(min_length=1,max_length=1000)
    share_aggregates: bool=False
    lead: int=Field(default=7,ge=1,le=30)
    safety: int=Field(default=3,ge=0,le=30)

def connect():
    DB.parent.mkdir(parents=True,exist_ok=True)
    con=sqlite3.connect(DB)
    try:
        con.execute("CREATE TABLE IF NOT EXISTS transactions (date TEXT, product TEXT, units REAL, price REAL, cost REAL, stock REAL, order_id TEXT)")
        con.row_factory=sqlite3.Row
        return con
    except BaseException:
        con.close()
        raise

def get_rows():
    with closing(connect()) as con:
        return [dict(r) for r in con.execute("SELECT * FROM transactions ORDER BY rowid")]

def metrics(lead=7,safety=3):
    try:
        return summarize(get_rows(),lead,safety)
    except ValueError as error:
        raise HTTPException(400,str(error)) from error

@app.get("/api/health")
def health():
    return {"status":"ok","gemini_configured":bool(os.getenv("GEMINI_API_KEY","").strip())}

@app.get("/api/dataset")
def dataset():
    return {"rows":get_rows()}

@app.put("/api/dataset")
def save_dataset(body: Dataset):
    rows=[r.model_dump(mode="json") for r in body.rows]
    if len({r['product'] for r in rows})>300:
        raise HTTPException(400,"Maximum 300 distinct products")
    basket_sizes={}
    for r in rows:
        basket_sizes.setdefault((r['date'],r['order_id']),set()).add(r['product'])
    if any(len(s)>50 for s in basket_sizes.values()):
        raise HTTPException(400,"Maximum 50 distinct products per basket")
    try:
        summarize(rows)
    except ValueError as error:
        raise HTTPException(400,str(error)) from error
    with closing(connect()) as con, con:
        con.execute("DELETE FROM transactions")
        con.executemany("INSERT INTO transactions VALUES (?,?,?,?,?,?,?)",
                        [tuple(r[k] for k in ("date","product","units","price","cost","stock","order_id")) for r in rows])
    return {"rows_saved":len(rows)}

@app.get("/api/analytics")
def analytics(lead: Annotated[int,Query(ge=1,le=30)]=7,safety: Annotated[int,Query(ge=0,le=30)]=3):
    return metrics(lead,safety)

@app.get("/api/budget")
def budget(amount: Annotated[float,Query(ge=0,le=1e9)],lead: Annotated[int,Query(ge=1,le=30)]=7,safety: Annotated[int,Query(ge=0,le=30)]=3):
    return allocate_budget(metrics(lead,safety),amount)

@app.post("/api/assistant")
def assistant(body: Question):
    if not body.share_aggregates:
        raise HTTPException(400,"Consent to sending aggregate metrics to Gemini is required")
    if not health()["gemini_configured"]:
        raise HTTPException(503,"Gemini key not configured; use the offline assistant")
    context=metrics(body.lead,body.safety)
    try:
        return {"answer":ask_gemini(body.question,context),"provider":"Gemini"}
    except Exception:
        raise HTTPException(502,"Gemini request failed. Check key/model/quota or use offline assistant.")

app.mount("/",StaticFiles(directory=ROOT/"frontend",html=True),name="frontend")
