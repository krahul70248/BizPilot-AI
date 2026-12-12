"""Forecasts and decision metrics derived from recorded transactions."""
from collections import defaultdict, Counter
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_EVEN
from itertools import combinations
from math import ceil
from statistics import mean


def forecast(values, horizon):
    """OLS trend plus average weekday residual; no future data used."""
    n = len(values)
    x_mean = (n - 1) / 2
    y_mean = mean(values)
    denominator = sum((i - x_mean) ** 2 for i in range(n))
    slope = sum((i - x_mean) * (v - y_mean) for i, v in enumerate(values)) / denominator if denominator else 0
    def trend(i):
        return max(0, y_mean + slope * (i - x_mean))
    residuals = [values[i] - trend(i) for i in range(n)]
    seasonal = [mean(residuals[d::7]) if len(residuals[d::7]) >= 2 else 0 for d in range(7)]
    return [max(0, trend(n+i) + seasonal[(n+i)%7]) for i in range(horizon)]


def summarize(rows, lead=7, safety=3):
    if not rows:
        raise ValueError("Upload transactions first")
    start, end = min(r['date'] for r in rows), max(r['date'] for r in rows)
    first, last = date.fromisoformat(start), date.fromisoformat(end)
    span = (last-first).days+1
    if span > 730:
        raise ValueError("Maximum dataset date range is 730 days")
    daily = [0.] * span
    product = {}
    baskets = defaultdict(set)
    revenue = profit = 0.
    for r in rows:
        i = (date.fromisoformat(r['date'])-first).days
        sales = r['units']*r['price']
        gross = r['units']*(r['price']-r['cost'])
        daily[i] += sales
        if i >= span-30:
            revenue += sales
            profit += gross
        p = product.setdefault(r['product'], {'series':[0.]*span,'gross_profit':0.,'date':''})
        p['series'][i] += r['units']
        p['gross_profit'] += gross
        if r['date'] >= p['date']:
            p.update(date=r['date'], stock=r['stock'], cost=r['cost'])
        baskets[(r['date'],r['order_id'])].add(r['product'])
    items=[]
    for name,p in product.items():
        demand=sum(forecast(p['series'][-56:],lead+safety))
        rate=demand/(lead+safety)
        cover=p['stock']/rate if rate else None
        qty=max(0,ceil(demand-p['stock']))
        items.append(dict(product=name, stock=p['stock'], daily_demand=round(rate,2),
                          days_left=round(cover,2) if cover is not None else None,
                          order_units=qty, unit_cost=p['cost'],
                          order_cost=float((Decimal(qty)*Decimal(str(p['cost']))).quantize(Decimal('0.01'),rounding=ROUND_HALF_EVEN)),
                          gross_profit=round(p['gross_profit'],2)))
    counts=Counter()
    pairs=Counter()
    for basket in baskets.values():
        counts.update(basket)
        pairs.update(combinations(sorted(basket),2))
    associations=[dict(products=list(pair),orders=count,support=round(count/len(baskets),4),
                       lift=round(count*len(baskets)/(counts[pair[0]]*counts[pair[1]]),3))
                  for pair,count in pairs.items()]
    hist=daily[-56:]
    holdout=min(7,len(hist)//3)
    error=mean(abs(a-b) for a,b in zip(hist[-holdout:],forecast(hist[:-holdout],holdout))) if holdout else None
    return dict(as_of=end, revenue_30d=round(revenue,2), gross_profit_30d=round(profit,2),
                gross_margin_pct=round(100*profit/revenue,2) if revenue else 0,
                forecast_14d=round(sum(forecast(hist,14)),2),
                holdout_mae=round(error,2) if error is not None else None,
                lead_days=lead,safety_days=safety,
                inventory=sorted(items,key=lambda p:p['days_left'] if p['days_left'] is not None else float('inf')),
                bundles=sorted(associations,key=lambda p:(p['lift'],p['orders']),reverse=True)[:20])


def allocate_budget(summary, budget):
    """Prioritize earliest estimated stockouts, without exceeding budget."""
    # Allocate only whole paise. Rounding the remaining budget after each
    # purchase can create cash that was never available.
    total = Decimal(str(budget))
    budget_cents = int(total * 100)
    spent_cents = 0
    exact_remaining_cents = Decimal(budget_cents)
    plan=[]
    for item in summary['inventory']:
        required=item['order_units']
        if not required:
            continue
        order_cents = (Decimal(str(item['unit_cost'])) * 100 * required
                       if 'unit_cost' in item else Decimal(str(item['order_cost'])) * 100)
        qty = min(required, int(exact_remaining_cents * required // order_cents)) if order_cents else required
        exact_remaining_cents -= Decimal(qty) * order_cents / required
        # Round the accumulated amount, not each fractional line independently.
        # This also reconciles the displayed line amounts with the total.
        rounded_total = int((budget_cents - exact_remaining_cents).to_integral_value(rounding=ROUND_HALF_EVEN))
        spend_cents = rounded_total - spent_cents
        spent_cents = rounded_total
        plan.append(dict(product=item['product'],recommended=required,affordable=qty,spend=spend_cents/100))
    spent = Decimal(spent_cents) / 100
    return dict(budget=budget,spent=float(spent),remaining=float(total-spent),plan=plan)
