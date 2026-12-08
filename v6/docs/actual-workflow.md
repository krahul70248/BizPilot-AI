# Actual business workflow

1. Select the appropriate business workspace. Do not load the optional sample for actual operations.
2. In Inventory, record a physical count, supplier receipt or adjustment, with evidence and an alert threshold.
3. In Sales, record an actual order with its date, products, quantities, unit sale prices and unit costs. Mark service lines as services. Stock-tracked sales decrement recorded inventory atomically.
4. Sales Analytics reports recorded sales and gross profit (sales minus recorded cost of goods) over the last 30 calendar days. Days without records are gaps, not assumed zero sales. Gross profit is not net profit.
5. Purchase Together uses actual products sharing a recorded order ID, not unrelated transactions.
6. Alerts reflect measured low-stock thresholds and recorded overdue invoices. The app refreshes visible analytics every 15 seconds, and after successful writes. This is not a direct POS feed or background push notification.
7. AI action ideas use available recorded financial evidence; verify any suggestion before acting.

No accounting, payment-provider or POS connector is implied by this workflow. Actual external provider activation, independent security review and real customer validation remain pending.

## Reporting and integrity (16.0)
Select 7, 30 or 90 days, then Revenue or Gross profit. Select a recorded bar to inspect the day; the transaction history explains the totals (up to 100 lines shown). Imported dataset replacements cannot remove or change orders recorded through the actual order form. Stock movements carry a retry identifier to prevent duplicate submission.
