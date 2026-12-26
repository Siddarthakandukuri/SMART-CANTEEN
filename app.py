from flask import Flask, render_template, request, jsonify
from pathlib import Path
import json, csv
import numpy as np
from datetime import datetime

BASE=Path(__file__).resolve().parent
DATA=BASE/"data"; DATA.mkdir(exist_ok=True)
STORE=DATA/"store.json"; SALES=DATA/"historical_sales.csv"
app=Flask(__name__)
DEFAULT=[{"id":1,"name":"Samosa","price":15,"stock":80,"unit":"pieces"},
{"id":2,"name":"Veg Fried Rice","price":50,"stock":35,"unit":"plates"},
{"id":3,"name":"Masala Dosa","price":30,"stock":45,"unit":"plates"},
{"id":4,"name":"Sandwich","price":35,"stock":30,"unit":"pieces"}]
KEYS={"Samosa":"samosa","Veg Fried Rice":"fried_rice","Masala Dosa":"dosa","Sandwich":"sandwich"}

def store_read():
    if not STORE.exists(): store_write({"items":DEFAULT,"sales":[]})
    try: return json.loads(STORE.read_text())
    except Exception: return {"items":DEFAULT,"sales":[]}
def store_write(x): STORE.write_text(json.dumps(x,indent=2))
def training(key):
    cols={k:[] for k in ["students","rainy","event",*KEYS.values()]}
    with SALES.open(newline="",encoding="utf-8") as f:
        for r in csv.DictReader(f):
            for k in cols: cols[k].append(float(r[k]))
    X=np.column_stack([np.ones(len(cols["students"])),np.array(cols["students"])/100,
                       cols["rainy"],cols["event"]])
    y=np.array(cols[key])
    beta=np.linalg.lstsq(X,y,rcond=None)[0]
    fit=X@beta; denom=np.sum((y-y.mean())**2)
    r2=1-np.sum((y-fit)**2)/denom if denom else 0
    return beta,X,y,max(0,min(1,float(r2)))
@app.route("/")
def home(): return render_template("index.html")
@app.route("/api/dashboard")
def dashboard():
    s=store_read(); sales=s["sales"]
    return jsonify(items=s["items"],sales=sales[-8:][::-1],
        revenue=round(sum(float(x["quantity"])*float(x["price"]) for x in sales),2),
        sold=sum(int(x["quantity"]) for x in sales),
        low_stock=sum(int(x["stock"])<20 for x in s["items"]))
@app.route("/api/predict",methods=["POST"])
def predict():
    p=request.get_json(force=True)
    try:
        students=int(p.get("students",0)); rainy=int(p.get("rainy",0)); event=int(p.get("event",0))
        if not 0<=students<=100000: raise ValueError("Student count must be 0–100000.")
        if rainy not in (0,1) or event not in (0,1): raise ValueError("Weather and event must be 0 or 1.")
    except (TypeError,ValueError) as e: return jsonify(error=str(e)),400
    out=[]
    for item in store_read()["items"]:
        key=KEYS.get(item["name"])
        if not key: continue
        beta,X,y,r2=training(key)
        raw=float(np.array([1,students/100,rainy,event])@beta)
        qty=max(0,int(round(raw))); stock=int(item["stock"])
        out.append({"name":item["name"],"predicted":qty,"stock":stock,
          "to_prepare":max(0,qty-stock),"surplus":max(0,stock-qty),
          "price":item["price"],"estimated_revenue":round(qty*item["price"],2),
          "equation":f"y = {beta[0]:.2f} + ({beta[1]:.2f} × students/100) + ({beta[2]:.2f} × rainy) + ({beta[3]:.2f} × event)",
          "coefficients":[round(float(v),4) for v in beta],"r2":round(r2,3)})
    return jsonify(inputs=p,predictions=out,method="Least-squares multiple linear regression: minimize ||Xβ − Y||².")
@app.route("/api/sales",methods=["POST"])
def sale():
    p=request.get_json(force=True)
    try: iid=int(p["item_id"]); qty=int(p["quantity"]); assert qty>0
    except Exception: return jsonify(error="Choose an item and enter a positive quantity."),400
    s=store_read(); item=next((i for i in s["items"] if i["id"]==iid),None)
    if not item: return jsonify(error="Food item not found."),404
    if qty>item["stock"]: return jsonify(error=f"Only {item['stock']} {item['unit']} in stock."),400
    item["stock"]-=qty
    s["sales"].append({"date":datetime.now().strftime("%Y-%m-%d %H:%M"),"item":item["name"],"quantity":qty,"price":item["price"],"item_id":iid})
    store_write(s); return jsonify(message="Sale recorded; inventory updated.",item=item)
@app.route("/api/stock",methods=["POST"])
def stock():
    p=request.get_json(force=True)
    try: iid=int(p["item_id"]); add=int(p["added"]); assert add>=0
    except Exception: return jsonify(error="Enter a non-negative stock quantity."),400
    s=store_read(); item=next((i for i in s["items"] if i["id"]==iid),None)
    if not item: return jsonify(error="Food item not found."),404
    item["stock"]+=add; store_write(s); return jsonify(message="Inventory updated.",item=item)
if __name__=="__main__": app.run(debug=True,host="127.0.0.1",port=5000)
