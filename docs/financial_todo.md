# Financial Module — Task List

Last updated: 2026-01-15

## Summary

This document captures the implementation plan for the Financial module (must-have + recommended features). Each task includes a short description, acceptance criteria, and notes about dependencies.

---

## Must-have (Essential)

1. Add GRN Integration (Posted GRNs)

   - Description: Surface POSTED GRNs in Finance with list/detail view and summary totals.
   - Acceptance: Table showing GRN no, date, supplier, warehouse, status, grand_total; filters by date range/supplier/warehouse; totals for selected period.
   - Dependencies: `v_grn_summary` view, `purchase_grn` table, UI `app/admin/financial/page.tsx`.

2. Summary totals (period & unpaid vs paid)

   - Description: Add summary cards (Total GRNs, Total value, Unpaid GRN invoices, Paid).
   - Acceptance: Values recalc for chosen date range.

3. Accounts Payable (AP) / Supplier Invoices

   - Description: Create invoice records, link them to GRNs or manual invoices.
   - Acceptance: Can create/open/edit invoice, attach one or many GRNs, status transitions Open→Partially Paid→Paid, due date field.
   - DB: `supplier_invoices` table, `supplier_invoice_lines`.

4. Payments (Record payments)

   - Description: Record payments with method (bank/cash/transfer), reference & date and allocate to invoice(s).
   - Acceptance: Payment reduces invoice outstanding; partial allocation supported.
   - DB: `payments`, `payment_allocations`.

5. Ledger Posting & Audit trail

   - Description: On posted actions (post GRN, invoice post, payment) create journal entries and audit logs.
   - Acceptance: `financial_journal` table with entries, `audit_logs` for traceability. Provide immutability and user metadata.

6. P&L & Basic Financial Reporting

   - Description: Implement P&L by period (re-use `rpt_pnl` / create view if needed); include COGS and revenue breakdown by warehouse.
   - Acceptance: Reports show total revenue, COGS, gross profit for date ranges.

7. VAT / Tax reporting basics

   - Description: Track VAT amounts for invoices and GRNs; provide VAT input/output summaries.
   - Acceptance: VAT report for the period with totals for input vs output and exportable CSV.

8. Export (CSV / PDF)

   - Description: Allow CSV export for reports and invoice lists; PDF for invoices.
   - Acceptance: Export buttons present and produce correct files.

9. Security & Permissions (RLS / role checks)
   - Description: Add RLS/permission checks so only authorized roles (finance/manager/admin) can access/modify.
   - Acceptance: Non-authorized roles cannot call sensitive RPCs or view finance pages.

---

## Recommended (Optional — higher value)

10. Invoice aging & AP aging dashboard (30/60/90+ days)
11. Bank Reconciliation (upload bank statements, auto-match) 🔁
12. Multi-currency support + FX gains/losses
13. Payment terms & automated reminders (email)
14. Period closing / lock period with versioning
15. Cashflow forecast (open invoices + schedule of payments)
16. Approval workflow (invoice/expense approvals)
17. Integrations: QuickBooks / Xero export connectors
18. Attachments (PDF invoices, receipts) & comments per invoice

---

## Implementation Notes & Milestones

- Milestone 1 (Quick wins): GRN list + summary, AP table scaffold, payments entity, basic exports, role-based access
- Milestone 2: Invoice workflows, payment allocations, ledger posting + audit logs, P&L report
- Milestone 3: VAT reporting, export templates (PDF), tests, and CI
- Milestone 4: Recommended features (aging, reconciliation, multi-currency, integrations)

## Suggested DB Models (minimal)

- supplier_invoices (id, invoice_no, supplier_id, grn_ids[], status, due_date, total_amount, created_by, created_at)
- supplier_invoice_lines (id, invoice_id, product_id, qty, unit_price, amount)
- payments (id, payment_date, amount, method, reference, bank_account_id, created_by)
- payment_allocations (id, payment_id, invoice_id, amount)
- financial_journal (id, entry_no, entry_date, type, debit_account, credit_account, amount, source_id, metadata)
- audit_logs (id, entity, entity_id, action, user_id, metadata, created_at)

## Acceptance Testing

- Unit tests for RPCs and posting flows
- Integration tests ensuring posting GRN → creates ledger entries → updates inventory_balance
- E2E test for invoice creation → payment allocation → report numbers

---

## Next steps

1. Confirm priorities and pick first sprint items (I can start with adding GRN to Finance page).
2. I can create basic UI pages (list + detail), DB tables and migrations for invoices and payments, then wiring RPCs for posting.

---

If you want, I can now start implementing Milestone 1 (create `app/admin/financial/page.tsx` GRN section + scaffolding for invoices and payments), run builds, and push changes. Tell me to start and I'll begin coding.
