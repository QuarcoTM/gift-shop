# Isolated order lifecycle test

The schema fixture is a **structure-only** snapshot of the deployed Gift database on 2026-12-06. It includes the selected business functions, constraints, indexes, views and triggers, but no production records, credentials, RLS policy grants or external integrations. Auth is represented by a minimal local fixture. This is a business-logic integration test, not a penetration test or a live checkout test.

The GitHub workflow starts a disposable PostgreSQL 17 service. It never uses the production Supabase URL or credentials. All purchases, orders, stock adjustments and mail events exist only in that service. No emails, courier requests or payments are sent. The test snapshot must be refreshed when business SQL changes; passing it does not prove deployment parity after future changes.

Scenario: buy 17 boxes for €16 and 10 items for €20, assemble a box plus two items, sell two sets at €20 each with a 10% promo, quote €3 shipping, deliver, cancel another order, restore an inspected return, record refund, and reconcile stock and financial views. Also rejects invalid price, insufficient shared stock, excess promo use, invalid transitions and repeat operations.
