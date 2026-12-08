"""Read TallyPrime vouchers locally and submit a bounded snapshot. No ledger writes."""
import argparse, datetime, getpass, json, os, urllib.request, xml.etree.ElementTree as ET
from decimal import Decimal
from xml.sax.saxutils import escape

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ValueError("Unexpected HTTP redirect")

OPENER=urllib.request.build_opener(NoRedirect())

def parse_vouchers(raw, start, end):
    if len(raw)>8_000_000 or b'<!DOCTYPE' in raw.upper() or b'<!ENTITY' in raw.upper():
        raise ValueError("Unsafe or oversized XML")
    root=ET.fromstring(raw)
    if root.findtext(".//STATUS")=="0" or root.find(".//LINEERROR") is not None:
        raise ValueError("Tally returned an export error")
    result=[]
    for v in root.iter("VOUCHER"):
        if (v.findtext("ISCANCELLED") or "").lower()=="yes": continue
        date=datetime.datetime.strptime(v.findtext("DATE",""),"%Y%m%d").date().isoformat()
        if not start<=date<=end: continue
        ident=v.findtext("GUID") or v.findtext("MASTERID")
        typ=v.findtext("VOUCHERTYPENAME") or v.attrib.get("VCHTYPE")
        value=v.findtext("AMOUNT")
        if not ident or not typ or value is None: raise ValueError("Voucher missing ID, type or amount; review export mapping")
        amount=Decimal(value.strip())
        if not amount.is_finite(): raise ValueError("Invalid amount")
        result.append({"id":ident,"date":date,"type":typ,"amount":float(amount)})
    if not result: raise ValueError("No vouchers parsed; check company, dates, and XML response")
    if len(result)>1000 or len({r['id'] for r in result})!=len(result): raise ValueError("Use a smaller period or fix duplicate vouchers")
    return result

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--company",required=True)
    parser.add_argument("--from-date",required=True)
    parser.add_argument("--to-date",required=True)
    parser.add_argument("--currency",choices=["INR","USD","EUR","GBP"],required=True)
    parser.add_argument("--port",type=int,default=9000)
    parser.add_argument("--send",action="store_true",help="Submit only after reviewing the local voucher count")
    a=parser.parse_args()
    start=datetime.date.fromisoformat(a.from_date);end=datetime.date.fromisoformat(a.to_date)
    if start>end or (end-start).days>31 or not 1<=a.port<=65535: raise ValueError("Choose a valid range up to 32 days")
    xml=f'''<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>BizPilotVoucherCollection</ID></HEADER><BODY><DESC><STATICVARIABLES><SVCURRENTCOMPANY>{escape(a.company)}</SVCURRENTCOMPANY><SVFROMDATE>{start:%Y%m%d}</SVFROMDATE><SVTODATE>{end:%Y%m%d}</SVTODATE><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="BizPilotVoucherCollection" ISMODIFY="No"><TYPE>Voucher</TYPE><FETCH>Date,GUID,MasterID,VoucherTypeName,Amount,IsCancelled</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>'''
    req=urllib.request.Request(f"http://127.0.0.1:{a.port}",xml.encode(),{"Content-Type":"text/xml; charset=utf-8"})
    with OPENER.open(req,timeout=30) as response: raw=response.read(8_000_001)
    rows=parse_vouchers(raw,start.isoformat(),end.isoformat())
    print(f"Read {len(rows)} vouchers locally; no ledger changes.")
    if not a.send: return
    token=os.environ.get("BIZPILOT_TALLY_TOKEN") or getpass.getpass("Private Tally bridge token: ")
    if input("Type SEND to submit these voucher IDs, dates, types and values: ")!="SEND": return
    payload=json.dumps({"confirm":True,"currency":a.currency,"from":start.isoformat(),"to":end.isoformat(),"records":rows}).encode()
    req=urllib.request.Request("https://bizpilot-ai-rahul.rahul-kumar-5568.chatgpt.site/api/tally/ingest",payload,{"Content-Type":"application/json","Authorization":"Bearer "+token})
    with OPENER.open(req,timeout=30) as response: print(response.read(4096).decode())
if __name__=="__main__": main()
