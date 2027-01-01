import { formatMoney } from "./api";
import type {
  AuthUser,
  Bill,
  DashboardData,
  Debt,
  DebtPaymentHistoryItem,
  Emi,
  HomeAllowance,
  SavingsGoal,
} from "./types";

function esc(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function csvCell(value: unknown): string {
  const s = String(value ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

function makeInvoiceRef(prefix: string): string {
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}`;
  return `${prefix}-${stamp}`;
}

function printHtmlDocument(html: string): void {
  if (typeof document === "undefined") return;
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 500);
  };

  iframe.contentWindow.onafterprint = cleanup;
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
  }, 150);
}

function wrapInvoiceHtml(title: string, bodyContent: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #18181b;
      background: #ffffff;
      margin: 0;
      padding: 28px;
      font-size: 12px;
      line-height: 1.45;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0E33F3;
      padding-bottom: 16px;
      margin-bottom: 20px;
    }
    .brand {
      font-size: 18px;
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #09090b;
    }
    .sub {
      color: #52525b;
      font-size: 11px;
      margin-top: 2px;
    }
    .meta {
      text-align: right;
      font-size: 11px;
      color: #3f3f46;
    }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      background: #eff6ff;
      color: #1e40af;
      border: 1px solid #0E33F3;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 20px;
    }
    .kpi {
      border: 1px solid #e4e4e7;
      border-radius: 8px;
      padding: 10px 12px;
      background: #fafafa;
    }
    .kpi-label {
      font-size: 10px;
      text-transform: uppercase;
      color: #71717a;
      font-weight: 600;
    }
    .kpi-value {
      font-size: 15px;
      font-weight: 700;
      color: #09090b;
      margin-top: 4px;
    }
    h2 {
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #09090b;
      border-left: 3px solid #0E33F3;
      padding-left: 8px;
      margin: 18px 0 8px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
    }
    th, td {
      border: 1px solid #e4e4e7;
      padding: 7px 9px;
      text-align: left;
      vertical-align: top;
    }
    th {
      background: #f4f4f5;
      font-size: 10px;
      text-transform: uppercase;
      color: #52525b;
      font-weight: 700;
    }
    .num {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .empty {
      color: #71717a;
      font-style: italic;
      padding: 8px 0;
    }
    .exp-summary {
      border: 1px solid #e4e4e7;
      border-radius: 8px;
      padding: 12px 14px;
      background: #fafafa;
      margin-bottom: 12px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .exp-total-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      padding-bottom: 10px;
      margin-bottom: 10px;
      border-bottom: 1px solid #e4e4e7;
    }
    .exp-total-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      color: #52525b;
      letter-spacing: 0.03em;
    }
    .exp-total-value {
      font-size: 16px;
      font-weight: 800;
      color: #09090b;
      font-variant-numeric: tabular-nums;
    }
    .exp-bar-list {
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .exp-bar-item {
      display: grid;
      grid-template-columns: 120px 1fr 110px;
      align-items: center;
      gap: 10px;
      font-size: 11px;
    }
    .exp-bar-cat {
      font-weight: 600;
      color: #27272a;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .exp-bar-track {
      width: 100%;
      height: 12px;
      background: #e4e4e7;
      border-radius: 999px;
      overflow: hidden;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .exp-bar-fill {
      height: 100%;
      background: #0E33F3;
      border-radius: 999px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .exp-bar-val {
      text-align: right;
      font-variant-numeric: tabular-nums;
      color: #3f3f46;
      white-space: nowrap;
    }
    .footer {
      margin-top: 24px;
      padding-top: 12px;
      border-top: 1px solid #e4e4e7;
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: #71717a;
    }
    @media print {
      body { padding: 12px; }
    }
  </style>
</head>
<body>
  ${bodyContent}
</body>
</html>`;
}

export function downloadItemInvoicePdf(params: {
  invoiceType: string;
  itemTitle: string;
  statusLabel: string;
  amountLabel: string;
  amountValue: string;
  rows: Array<{ label: string; value: string }>;
  user: AuthUser;
  vaultName?: string;
}): void {
  const ref = makeInvoiceRef("INV");
  const generatedAt = new Date().toLocaleString();

  const rowsHtml = params.rows
    .map(
      (r) =>
        `<tr><th style="width:36%">${esc(r.label)}</th><td>${esc(r.value || "—")}</td></tr>`,
    )
    .join("");

  const html = wrapInvoiceHtml(
    `${params.invoiceType} - ${params.itemTitle}`,
    `
    <div class="header">
      <div>
        <div class="brand">AURUM VAULT · TARGET INVOICE</div>
        <div class="sub">${esc(params.vaultName || "Personal Vault")} · ${esc(params.invoiceType)}</div>
      </div>
      <div class="meta">
        <div><strong>Ref:</strong> ${esc(ref)}</div>
        <div><strong>Date:</strong> ${esc(generatedAt)}</div>
        <div style="margin-top:4px"><span class="badge">${esc(params.statusLabel)}</span></div>
      </div>
    </div>

    <div class="grid" style="grid-template-columns: repeat(2, 1fr);">
      <div class="kpi">
        <div class="kpi-label">Account Holder</div>
        <div class="kpi-value" style="font-size:13px">${esc(params.user.name)}</div>
        <div class="sub">${esc(params.user.email)}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">${esc(params.amountLabel)}</div>
        <div class="kpi-value">${esc(params.amountValue)}</div>
        <div class="sub">Item: ${esc(params.itemTitle)}</div>
      </div>
    </div>

    <h2>Complete Target Details</h2>
    <table>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="footer">
      <span>Generated from Aurum Vault Personal Finance</span>
      <span>Reference ID: ${esc(ref)}</span>
    </div>
  `,
  );

  printHtmlDocument(html);
}

export function downloadDebtInvoice(
  debt: Debt,
  sym: string,
  user: AuthUser,
  vaultName?: string,
) {
  const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
  const pct = Math.min(
    100,
    Math.round((debt.paidAmount / Math.max(1, debt.totalAmount)) * 100),
  );
  const ref = makeInvoiceRef("DEBT");
  const generatedAt = new Date().toLocaleString();
  const payments = [...(debt.paymentHistory ?? [])].reverse();

  const paymentRowsHtml =
    payments.length > 0
      ? payments
          .map(
            (p) => `
      <tr>
        <td>${esc(p.date)}</td>
        <td style="font-family:monospace">${esc(p.receiptRef)}</td>
        <td style="font-family:monospace">${esc(p.transactionId || "—")}</td>
        <td>${esc(p.paymentApp || p.paymentMethod || "MANUAL")}</td>
        <td class="num">${esc(formatMoney(p.amount, sym))}</td>
        <td class="num">${esc(formatMoney(p.remainingAfter, sym))}</td>
      </tr>`,
          )
          .join("")
      : `<tr><td colspan="6" class="empty">No individual installments recorded yet.</td></tr>`;

  const html = wrapInvoiceHtml(
    `Debt Statement - ${debt.personOrEntity}`,
    `
    <div class="header">
      <div>
        <div class="brand">AURUM VAULT · DEBT STATEMENT &amp; BILL</div>
        <div class="sub">${esc(vaultName || "Personal Vault")} · ${
          debt.direction === "OWED" ? "Debt Repayment Ledger" : "Receivable Ledger"
        }</div>
      </div>
      <div class="meta">
        <div><strong>Bill Ref:</strong> ${esc(ref)}</div>
        <div><strong>Generated:</strong> ${esc(generatedAt)}</div>
        <div style="margin-top:4px"><span class="badge">${esc(
          debt.status === "SETTLED" ? "SETTLED IN FULL" : "ACTIVE",
        )}</span></div>
      </div>
    </div>

    <div class="grid">
      <div class="kpi">
        <div class="kpi-label">Total Principal</div>
        <div class="kpi-value">${esc(formatMoney(debt.totalAmount, sym))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Paid To Date</div>
        <div class="kpi-value">${esc(formatMoney(debt.paidAmount, sym))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Remaining Balance</div>
        <div class="kpi-value">${esc(formatMoney(remaining, sym))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Completion</div>
        <div class="kpi-value">${pct}%</div>
      </div>
    </div>

    <h2>Account &amp; Counterparty Details</h2>
    <table>
      <tbody>
        <tr><th style="width:28%">Account Holder</th><td>${esc(user.name)} (${esc(user.email)})</td></tr>
        <tr><th>Counterparty</th><td>${esc(debt.personOrEntity)}</td></tr>
        <tr><th>WhatsApp Number</th><td>${esc(debt.whatsappNumber || "Not added")}</td></tr>
        <tr><th>Direction</th><td>${debt.direction === "OWED" ? "Debt You Owe" : "Money Owed To You"}</td></tr>
        <tr><th>Target Due Date</th><td>${esc(debt.dueDate || "Flexible / Not set")}</td></tr>
        <tr><th>Notes</th><td>${esc(debt.note || "None")}</td></tr>
      </tbody>
    </table>

    <h2>Payment Installment Ledger</h2>
    <table>
      <thead>
        <tr>
          <th>Date</th>
          <th>Receipt Ref</th>
          <th>Transaction ID / UTR</th>
          <th>Mode</th>
          <th class="num">Paid</th>
          <th class="num">Balance Left</th>
        </tr>
      </thead>
      <tbody>${paymentRowsHtml}</tbody>
    </table>

    <div class="footer">
      <span>Generated from Aurum Vault Personal Finance</span>
      <span>Bill Reference: ${esc(ref)}</span>
    </div>
  `,
  );

  printHtmlDocument(html);
}

export function downloadDebtPaymentReceiptPdf(
  debt: Debt,
  payment: DebtPaymentHistoryItem,
  sym: string,
  user: AuthUser,
  vaultName?: string,
) {
  const pct = Math.min(
    100,
    Math.round((payment.paidTotalAfter / Math.max(1, debt.totalAmount)) * 100),
  );
  const previousPaid = Math.max(0, payment.paidTotalAfter - payment.amount);
  const modeDisplay = payment.paymentApp || payment.paymentMethod || "Manual Payment";
  const payments = [...(debt.paymentHistory ?? [])].reverse().slice(0, 6);

  const ledgerRowsHtml =
    payments.length > 0
      ? payments
          .map(
            (p) => `
      <tr>
        <td>${esc(p.date)}</td>
        <td style="font-family:monospace">${esc(p.receiptRef)}</td>
        <td style="font-family:monospace">${esc(p.transactionId || "—")}</td>
        <td>${esc(p.paymentApp || p.paymentMethod || "MANUAL")}</td>
        <td class="num">${esc(formatMoney(p.amount, sym))}</td>
        <td class="num">${esc(formatMoney(p.remainingAfter, sym))}</td>
      </tr>`,
          )
          .join("")
      : "";

  const proofBlock =
    payment.proofImageDataUrl &&
    payment.proofImageDataUrl.startsWith("data:image/")
      ? `
      <h2>Attached Payment Proof</h2>
      <div style="border:1px solid #e4e4e7;border-radius:8px;padding:12px;background:#fafafa;text-align:center;">
        <img src="${esc(payment.proofImageDataUrl)}" alt="Payment Proof" style="max-width:260px;max-height:280px;border-radius:6px;" />
      </div>`
      : "";

  const html = wrapInvoiceHtml(
    `Payment Receipt - ${payment.receiptRef}`,
    `
    <div class="header">
      <div>
        <div class="brand">AURUM VAULT · PAYMENT RECEIPT BILL</div>
        <div class="sub">${esc(vaultName || "Personal Vault")} · ${
          debt.direction === "OWED" ? "Debt Repayment" : "Receivable"
        }</div>
      </div>
      <div class="meta">
        <div><strong>Ref:</strong> ${esc(payment.receiptRef)}</div>
        <div><strong>Date:</strong> ${esc(payment.date)}</div>
        <div style="margin-top:4px"><span class="badge">${esc(
          payment.remainingAfter <= 0 ? "SETTLED IN FULL" : "ACTIVE",
        )}</span></div>
      </div>
    </div>

    <div class="grid">
      <div class="kpi">
        <div class="kpi-label">Total Principal</div>
        <div class="kpi-value">${esc(formatMoney(debt.totalAmount, sym))}</div>
      </div>
      <div class="kpi" style="border-color:#0E33F3;background:#eff6ff;">
        <div class="kpi-label">Paid Now</div>
        <div class="kpi-value">${esc(formatMoney(payment.amount, sym))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Remaining</div>
        <div class="kpi-value">${esc(formatMoney(payment.remainingAfter, sym))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Completion</div>
        <div class="kpi-value">${pct}% (${esc(formatMoney(payment.paidTotalAfter, sym))})</div>
      </div>
    </div>

    <h2>Account &amp; Transaction Details</h2>
    <table>
      <tbody>
        <tr><th style="width:32%">${debt.direction === "OWED" ? "Paid By" : "Received By"}</th><td>${esc(user.name)} (${esc(vaultName || "Personal Vault")})</td></tr>
        <tr><th>${debt.direction === "OWED" ? "Counterparty (Paid To)" : "Counterparty"}</th><td>${esc(debt.personOrEntity)}</td></tr>
        ${debt.whatsappNumber ? `<tr><th>WhatsApp Number</th><td>${esc(debt.whatsappNumber)}</td></tr>` : ""}
        ${payment.transactionId ? `<tr><th>Transaction ID / UTR</th><td style="font-family:monospace;font-weight:700">${esc(payment.transactionId)}</td></tr>` : ""}
        <tr><th>Payment Mode</th><td>${esc(modeDisplay)}</td></tr>
        <tr><th>Previously Paid</th><td class="num">${esc(formatMoney(previousPaid, sym))}</td></tr>
        <tr><th>Current Payment Paid</th><td class="num"><strong>${esc(formatMoney(payment.amount, sym))}</strong></td></tr>
        ${debt.dueDate ? `<tr><th>Target Due Date</th><td>${esc(debt.dueDate)}</td></tr>` : ""}
        ${debt.note ? `<tr><th>Notes</th><td>${esc(debt.note)}</td></tr>` : ""}
      </tbody>
    </table>

    ${
      ledgerRowsHtml
        ? `
      <h2>Payment Installment Ledger</h2>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Receipt Ref</th>
            <th>Txn ID / UTR</th>
            <th>Mode</th>
            <th class="num">Paid</th>
            <th class="num">Balance</th>
          </tr>
        </thead>
        <tbody>${ledgerRowsHtml}</tbody>
      </table>`
        : ""
    }

    ${proofBlock}

    <div class="footer">
      <span>Generated from Aurum Vault Personal Finance</span>
      <span>Bill Reference: ${esc(payment.receiptRef)}</span>
    </div>
  `,
  );

  printHtmlDocument(html);
}

export function downloadGoalInvoice(
  goal: SavingsGoal,
  sym: string,
  user: AuthUser,
  vaultName?: string,
) {
  const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
  const completed = goal.savedAmount >= goal.targetAmount;
  const pct = Math.min(
    100,
    Math.round((goal.savedAmount / Math.max(1, goal.targetAmount)) * 100),
  );
  downloadItemInvoicePdf({
    invoiceType: "Savings Target Invoice",
    itemTitle: goal.title,
    statusLabel: completed ? "TARGET COMPLETED" : "IN PROGRESS",
    amountLabel: "Saved Progress",
    amountValue: `${formatMoney(goal.savedAmount, sym)} / ${formatMoney(goal.targetAmount, sym)}`,
    user,
    vaultName,
    rows: [
      { label: "Savings Goal", value: goal.title },
      { label: "Target Amount", value: formatMoney(goal.targetAmount, sym) },
      { label: "Total Saved", value: formatMoney(goal.savedAmount, sym) },
      { label: "Remaining to Target", value: formatMoney(remaining, sym) },
      { label: "Progress", value: `${pct}%` },
      { label: "Priority", value: goal.priority },
      { label: "Target Date", value: goal.targetDate || "Not set" },
      { label: "Notes", value: goal.note || "None" },
    ],
  });
}

export function downloadEmiInvoice(
  emi: Emi,
  sym: string,
  user: AuthUser,
  vaultName?: string,
) {
  const completed = emi.remainingMonths === 0 || emi.paidCurrentMonth;
  downloadItemInvoicePdf({
    invoiceType: "EMI Payment Invoice",
    itemTitle: emi.title,
    statusLabel:
      emi.remainingMonths === 0
        ? "LOAN COMPLETED"
        : emi.paidCurrentMonth
          ? "PAID THIS MONTH"
          : "PENDING",
    amountLabel: "Monthly EMI Amount",
    amountValue: formatMoney(emi.monthlyAmount, sym),
    user,
    vaultName,
    rows: [
      { label: "EMI Title", value: emi.title },
      { label: "Lender / Bank", value: emi.lender || "Not specified" },
      { label: "Monthly Installment", value: formatMoney(emi.monthlyAmount, sym) },
      {
        label: "Tenure Progress",
        value: `${Math.max(0, emi.totalMonths - emi.remainingMonths)} of ${emi.totalMonths} months completed (${emi.remainingMonths} left)`,
      },
      { label: "Due Day", value: `Day ${emi.dueDay} of month` },
      { label: "Status", value: completed ? "Paid / Settled" : "Pending" },
    ],
  });
}

export function downloadBillInvoice(
  bill: Bill,
  sym: string,
  user: AuthUser,
  vaultName?: string,
) {
  downloadItemInvoicePdf({
    invoiceType: "Bill Payment Receipt",
    itemTitle: bill.title,
    statusLabel: bill.paidCurrentMonth ? "PAID" : "PENDING",
    amountLabel: "Bill Amount",
    amountValue: formatMoney(bill.amount, sym),
    user,
    vaultName,
    rows: [
      { label: "Bill Title", value: bill.title },
      { label: "Category", value: bill.category },
      { label: "Amount", value: formatMoney(bill.amount, sym) },
      { label: "Due Day", value: bill.dueDay > 0 ? `Day ${bill.dueDay}` : "Flexible" },
      { label: "Autopay", value: bill.autopay ? "Enabled" : "Manual" },
      { label: "Status", value: bill.paidCurrentMonth ? "Paid" : "Pending" },
    ],
  });
}

export function downloadAllowanceInvoice(
  item: HomeAllowance,
  activeMonth: string,
  sym: string,
  user: AuthUser,
  vaultName?: string,
) {
  downloadItemInvoicePdf({
    invoiceType: "Home Allowance Receipt",
    itemTitle: item.recipient,
    statusLabel: item.sentThisMonth ? "SENT" : "PENDING",
    amountLabel: "Allowance Amount",
    amountValue: formatMoney(item.amount, sym),
    user,
    vaultName,
    rows: [
      { label: "Recipient / Purpose", value: item.recipient },
      { label: "Amount", value: formatMoney(item.amount, sym) },
      { label: "Active Month", value: activeMonth },
      { label: "Schedule Frequency", value: item.frequency },
      { label: "Interval", value: `Every ${item.intervalMonths || 1} month(s)` },
      { label: "Start Month", value: item.month },
      { label: "Status", value: item.sentThisMonth ? "Sent" : "Pending" },
      { label: "Notes", value: item.note || "None" },
    ],
  });
}

export function downloadFullInvoicePdf(
  data: DashboardData,
  user: AuthUser,
  filterDate?: string,
): void {
  const { profile, summary, emis, bills, debts, homeAllowances, expenses, savingsGoals } =
    data;
  const sym = profile.currencySymbol;
  const periodLabel = filterDate || data.month;
  const ref = makeInvoiceRef("FULL");
  const generatedAt = new Date().toLocaleString();

  const goalsRows = savingsGoals.length
    ? `<table><thead><tr><th>Goal</th><th>Priority</th><th>Target Date</th><th>Status</th><th class="num">Saved</th><th class="num">Target</th><th class="num">Remaining</th></tr></thead><tbody>${savingsGoals
        .map((g) => {
          const done = g.savedAmount >= g.targetAmount;
          return `<tr><td>${esc(g.title)}${g.note ? `<div class="sub">${esc(g.note)}</div>` : ""}</td><td>${esc(g.priority)}</td><td>${esc(g.targetDate || "—")}</td><td>${done ? "COMPLETED" : "IN PROGRESS"}</td><td class="num">${esc(formatMoney(g.savedAmount, sym))}</td><td class="num">${esc(formatMoney(g.targetAmount, sym))}</td><td class="num">${esc(formatMoney(Math.max(0, g.targetAmount - g.savedAmount), sym))}</td></tr>`;
        })
        .join("")}</tbody></table>`
    : `<p class="empty">No savings goals recorded.</p>`;

  const debtRows = debts.length
    ? `<table><thead><tr><th>Person / Entity</th><th>Type</th><th>Due Date</th><th>Status</th><th class="num">Paid</th><th class="num">Total</th><th class="num">Remaining</th></tr></thead><tbody>${debts
        .map((d) => {
          const rem = Math.max(0, d.totalAmount - d.paidAmount);
          return `<tr><td>${esc(d.personOrEntity)}${d.note ? `<div class="sub">${esc(d.note)}</div>` : ""}</td><td>${d.direction === "OWED" ? "I Owe" : "Owed To Me"}</td><td>${esc(d.dueDate || "—")}</td><td>${d.status === "SETTLED" ? "COMPLETED / SETTLED" : "ACTIVE"}</td><td class="num">${esc(formatMoney(d.paidAmount, sym))}</td><td class="num">${esc(formatMoney(d.totalAmount, sym))}</td><td class="num">${esc(formatMoney(rem, sym))}</td></tr>`;
        })
        .join("")}</tbody></table>`
    : `<p class="empty">No debts recorded.</p>`;

  const emiRows = emis.length
    ? `<table><thead><tr><th>EMI Title</th><th>Lender</th><th>Due Day</th><th>Tenure Left</th><th>Status</th><th class="num">Monthly EMI</th></tr></thead><tbody>${emis
        .map(
          (e) =>
            `<tr><td>${esc(e.title)}</td><td>${esc(e.lender || "—")}</td><td>Day ${e.dueDay}</td><td>${e.remainingMonths}/${e.totalMonths} mo</td><td>${e.paidCurrentMonth ? "PAID" : "PENDING"}</td><td class="num">${esc(formatMoney(e.monthlyAmount, sym))}</td></tr>`,
        )
        .join("")}</tbody></table>`
    : `<p class="empty">No EMIs recorded.</p>`;

  const billRows = bills.length
    ? `<table><thead><tr><th>Bill</th><th>Category</th><th>Due Day</th><th>Autopay</th><th>Status</th><th class="num">Amount</th></tr></thead><tbody>${bills
        .map(
          (b) =>
            `<tr><td>${esc(b.title)}</td><td>${esc(b.category)}</td><td>${b.dueDay > 0 ? `Day ${b.dueDay}` : "Flexible"}</td><td>${b.autopay ? "Yes" : "No"}</td><td>${b.paidCurrentMonth ? "PAID" : "PENDING"}</td><td class="num">${esc(formatMoney(b.amount, sym))}</td></tr>`,
        )
        .join("")}</tbody></table>`
    : `<p class="empty">No bills recorded.</p>`;

  const allowanceRows = homeAllowances.length
    ? `<table><thead><tr><th>Recipient / Purpose</th><th>Schedule</th><th>Start Month</th><th>Status</th><th class="num">Amount</th></tr></thead><tbody>${homeAllowances
        .map(
          (h) =>
            `<tr><td>${esc(h.recipient)}${h.note ? `<div class="sub">${esc(h.note)}</div>` : ""}</td><td>${esc(h.frequency)} (Every ${h.intervalMonths || 1} mo)</td><td>${esc(h.month)}</td><td>${h.sentThisMonth ? "SENT" : "PENDING"}</td><td class="num">${esc(formatMoney(h.amount, sym))}</td></tr>`,
        )
        .join("")}</tbody></table>`
    : `<p class="empty">No home allowances scheduled for ${esc(data.month)}.</p>`;

  const totalExpenses = expenses.reduce((sum, ex) => sum + (ex.amount || 0), 0);
  const categoryTotals = new Map<string, number>();
  for (const ex of expenses) {
    const cat = (ex.category || "Other").trim() || "Other";
    categoryTotals.set(cat, (categoryTotals.get(cat) ?? 0) + (ex.amount || 0));
  }
  const sortedCategories = Array.from(categoryTotals.entries()).sort(
    (a, b) => b[1] - a[1],
  );
  const barColors = [
    "#0E33F3",
    "#2563EB",
    "#0EA5E9",
    "#6366F1",
    "#10B981",
    "#F59E0B",
    "#EC4899",
    "#64748B",
  ];
  const expenseSectionHtml = expenses.length
    ? `<div class="exp-summary">
        <div class="exp-total-row">
          <div>
            <div class="exp-total-label">Total Personal Expenses</div>
            <div class="sub">${expenses.length} ${expenses.length === 1 ? "entry" : "entries"} · ${sortedCategories.length} ${sortedCategories.length === 1 ? "category" : "categories"}</div>
          </div>
          <div class="exp-total-value">${esc(formatMoney(totalExpenses, sym))}</div>
        </div>
        <div class="exp-bar-list">
          ${sortedCategories
            .map(([category, amount], idx) => {
              const pct =
                totalExpenses > 0
                  ? Math.round((amount / totalExpenses) * 100)
                  : 0;
              const widthPct = totalExpenses > 0 ? Math.max(2, (amount / totalExpenses) * 100) : 0;
              const color = barColors[idx % barColors.length];
              return `<div class="exp-bar-item">
                <div class="exp-bar-cat">${esc(category)}</div>
                <div class="exp-bar-track"><div class="exp-bar-fill" style="width:${widthPct.toFixed(1)}%;background:${color};"></div></div>
                <div class="exp-bar-val"><strong>${esc(formatMoney(amount, sym))}</strong> (${pct}%)</div>
              </div>`;
            })
            .join("")}
        </div>
      </div>`
    : `<div class="exp-summary">
        <div class="exp-total-row" style="border-bottom:none;padding-bottom:0;margin-bottom:0;">
          <div>
            <div class="exp-total-label">Total Personal Expenses</div>
            <div class="sub">No personal expenses recorded for ${esc(periodLabel)}.</div>
          </div>
          <div class="exp-total-value">${esc(formatMoney(0, sym))}</div>
        </div>
      </div>`;

  const html = wrapInvoiceHtml(
    `Full Statement - ${periodLabel}`,
    `
    <div class="header">
      <div>
        <div class="brand">AURUM VAULT · COMPLETE STATEMENT & INVOICE</div>
        <div class="sub">${esc(profile.ownerName)} · ${esc(user.name)} (${esc(user.email)})</div>
      </div>
      <div class="meta">
        <div><strong>Period:</strong> ${esc(periodLabel)}</div>
        <div><strong>Invoice Ref:</strong> ${esc(ref)}</div>
        <div><strong>Generated:</strong> ${esc(generatedAt)}</div>
      </div>
    </div>

    <div class="grid">
      <div class="kpi"><div class="kpi-label">Current Salary</div><div class="kpi-value">${esc(formatMoney(summary.currentSalary, sym))}</div></div>
      <div class="kpi"><div class="kpi-label">Bank Balance</div><div class="kpi-value">${esc(formatMoney(summary.currentBankBalance, sym))}</div></div>
      <div class="kpi"><div class="kpi-label">Total Outflow</div><div class="kpi-value">${esc(formatMoney(summary.totalOutflow, sym))}</div></div>
      <div class="kpi"><div class="kpi-label">Projected Savings</div><div class="kpi-value">${esc(formatMoney(summary.projectedMonthlySavings, sym))} (${summary.savingsRatePercent}%)</div></div>
    </div>

    <h2>Savings Goals (Completed & Active)</h2>
    ${goalsRows}

    <h2>Debt Tracking (Settled & Active)</h2>
    ${debtRows}

    <h2>Current EMIs</h2>
    ${emiRows}

    <h2>Current Bills</h2>
    ${billRows}

    <h2>Home Allowance (Family Support)</h2>
    ${allowanceRows}

    <h2>Personal Expenses (${esc(periodLabel)})</h2>
    ${expenseSectionHtml}

    <div class="footer">
      <span>Aurum Vault Complete Financial Statement · All Amounts in ${esc(profile.currency)}</span>
      <span>Ref: ${esc(ref)}</span>
    </div>
  `,
  );

  printHtmlDocument(html);
}

export function downloadFullStatementCsv(data: DashboardData, user: AuthUser): void {
  const { profile, summary, emis, bills, debts, homeAllowances, expenses, savingsGoals } =
    data;
  const rows: string[][] = [
    ["AURUM VAULT COMPLETE STATEMENT"],
    ["Account Holder", user.name, "Email", user.email, "Vault", profile.ownerName],
    ["Statement Month", data.month, "Currency", profile.currency, "Generated", new Date().toISOString()],
    [],
    ["SUMMARY"],
    ["Metric", "Value"],
    ["Current Salary", String(summary.currentSalary)],
    ["Current Bank Balance", String(summary.currentBankBalance)],
    ["Monthly Savings Target", String(summary.monthlySavingsTarget)],
    ["Total Monthly EMIs", String(summary.totalMonthlyEmi)],
    ["Total Monthly Bills", String(summary.totalMonthlyBills)],
    ["Total Home Allowance", String(summary.totalHomeAllowance)],
    ["Total Month Expenses", String(summary.totalMonthExpenses)],
    ["Total Outflow", String(summary.totalOutflow)],
    ["Projected Monthly Savings", String(summary.projectedMonthlySavings)],
    ["Total Debt Owed", String(summary.totalDebtOwed)],
    ["Total Debt Lent", String(summary.totalDebtLent)],
    ["Total Goal Saved", String(summary.totalGoalSaved)],
    ["Total Goal Target", String(summary.totalGoalTarget)],
    [],
    ["SAVINGS GOALS"],
    ["Title", "Priority", "Saved Amount", "Target Amount", "Remaining", "Status", "Target Date", "Note"],
    ...savingsGoals.map((g) => [
      g.title,
      g.priority,
      String(g.savedAmount),
      String(g.targetAmount),
      String(Math.max(0, g.targetAmount - g.savedAmount)),
      g.savedAmount >= g.targetAmount ? "COMPLETED" : "IN_PROGRESS",
      g.targetDate || "",
      g.note || "",
    ]),
    [],
    ["DEBT TRACKING"],
    ["Entity", "Direction", "Total Amount", "Paid Amount", "Remaining", "Status", "Due Date", "Note"],
    ...debts.map((d) => [
      d.personOrEntity,
      d.direction,
      String(d.totalAmount),
      String(d.paidAmount),
      String(Math.max(0, d.totalAmount - d.paidAmount)),
      d.status,
      d.dueDate || "",
      d.note || "",
    ]),
    [],
    ["CURRENT EMIS"],
    ["Title", "Lender", "Monthly Amount", "Remaining Months", "Total Months", "Due Day", "Paid Current Month"],
    ...emis.map((e) => [
      e.title,
      e.lender || "",
      String(e.monthlyAmount),
      String(e.remainingMonths),
      String(e.totalMonths),
      String(e.dueDay),
      e.paidCurrentMonth ? "PAID" : "PENDING",
    ]),
    [],
    ["CURRENT BILLS"],
    ["Title", "Category", "Amount", "Due Day", "Autopay", "Status"],
    ...bills.map((b) => [
      b.title,
      b.category,
      String(b.amount),
      String(b.dueDay),
      b.autopay ? "YES" : "NO",
      b.paidCurrentMonth ? "PAID" : "PENDING",
    ]),
    [],
    ["HOME ALLOWANCES"],
    ["Recipient", "Amount", "Frequency", "Interval Months", "Start Month", "Status", "Note"],
    ...homeAllowances.map((h) => [
      h.recipient,
      String(h.amount),
      h.frequency,
      String(h.intervalMonths || 1),
      h.month,
      h.sentThisMonth ? "SENT" : "PENDING",
      h.note || "",
    ]),
    [],
    ["PERSONAL EXPENSES"],
    ["Date", "Title", "Category", "Amount", "Payment Method", "Note"],
    ...expenses.map((ex) => [
      ex.date,
      ex.title,
      ex.category,
      String(ex.amount),
      ex.paymentMethod,
      ex.note || "",
    ]),
  ];

  const csvContent = rows.map((r) => r.map(csvCell).join(",")).join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `aurum-vault-statement-${data.month}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadVaultBackupJson(
  data: DashboardData,
  user: AuthUser,
): void {
  const backup = {
    exportedAt: new Date().toISOString(),
    app: "Aurum Vault",
    user: { id: user.id, name: user.name, email: user.email },
    month: data.month,
    data,
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `aurum-vault-backup-${data.month}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
