import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';
import 'package:share_plus/share_plus.dart';
import '../models/vault_models.dart';
import '../services/api_service.dart';

class InvoiceService {
  InvoiceService._();

  static final PdfColor _gold = PdfColor.fromHex('#0E33F3');
  static final PdfColor _dark = PdfColor.fromHex('#0F1B26');
  static final PdfColor _muted = PdfColor.fromHex('#52525B');
  static final PdfColor _border = PdfColor.fromHex('#E4E4E7');
  static final PdfColor _bgSoft = PdfColor.fromHex('#FAFAFA');

  static String _makeRef(String prefix) {
    final now = DateTime.now();
    final stamp =
        '${now.year}${now.month.toString().padLeft(2, '0')}${now.day.toString().padLeft(2, '0')}-${now.hour.toString().padLeft(2, '0')}${now.minute.toString().padLeft(2, '0')}';
    return '$prefix-$stamp';
  }

  static String _csvCell(Object? value) {
    final s = (value ?? '').toString();
    if (s.contains(',') || s.contains('"') || s.contains('\n')) {
      return '"${s.replaceAll('"', '""')}"';
    }
    return s;
  }

  static Future<void> _printPdf(
    String filename,
    Future<Uint8List> Function(PdfPageFormat format) builder,
  ) async {
    await Printing.layoutPdf(name: filename, onLayout: builder);
  }

  static pw.Widget _header(
    String subtitle,
    String refCode,
    AuthUser user,
    String? vaultName,
  ) {
    return pw.Container(
      padding: const pw.EdgeInsets.only(bottom: 12),
      margin: const pw.EdgeInsets.only(bottom: 14),
      decoration: pw.BoxDecoration(
        border: pw.Border(bottom: pw.BorderSide(color: _gold, width: 2)),
      ),
      child: pw.Row(
        mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
        crossAxisAlignment: pw.CrossAxisAlignment.start,
        children: [
          pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              pw.Text(
                'AURUM VAULT',
                style: pw.TextStyle(
                  fontSize: 18,
                  fontWeight: pw.FontWeight.bold,
                  color: _dark,
                ),
              ),
              pw.SizedBox(height: 2),
              pw.Text(subtitle,
                  style: pw.TextStyle(fontSize: 10, color: _muted)),
            ],
          ),
          pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.end,
            children: [
              pw.Text(
                'Ref: $refCode',
                style: pw.TextStyle(
                    fontSize: 10, fontWeight: pw.FontWeight.bold, color: _dark),
              ),
              pw.Text(
                'Account: ${vaultName?.isNotEmpty == true ? vaultName : user.name}',
                style: pw.TextStyle(fontSize: 9, color: _muted),
              ),
              pw.Text(user.email,
                  style: pw.TextStyle(fontSize: 9, color: _muted)),
              pw.Text(
                'Generated: ${DateTime.now().toIso8601String().slice(0, 10)}',
                style: pw.TextStyle(fontSize: 9, color: _muted),
              ),
            ],
          ),
        ],
      ),
    );
  }

  static pw.Widget _kpiBox(String label, String value) {
    return pw.Expanded(
      child: pw.Container(
        padding: const pw.EdgeInsets.all(8),
        decoration: pw.BoxDecoration(
          color: _bgSoft,
          border: pw.Border.all(color: _border),
          borderRadius: pw.BorderRadius.circular(6),
        ),
        child: pw.Column(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            pw.Text(
              label.toUpperCase(),
              style: pw.TextStyle(
                  fontSize: 8, color: _muted, fontWeight: pw.FontWeight.bold),
            ),
            pw.SizedBox(height: 3),
            pw.Text(
              value,
              style: pw.TextStyle(
                  fontSize: 12, color: _dark, fontWeight: pw.FontWeight.bold),
            ),
          ],
        ),
      ),
    );
  }

  static pw.Widget _sectionTitle(String title) {
    return pw.Padding(
      padding: const pw.EdgeInsets.only(top: 12, bottom: 6),
      child: pw.Text(
        title.toUpperCase(),
        style: pw.TextStyle(
            fontSize: 10, fontWeight: pw.FontWeight.bold, color: _dark),
      ),
    );
  }

  static pw.Widget _table(List<String> headers, List<List<String>> rows) {
    if (rows.isEmpty) {
      return pw.Text('No records.',
          style: pw.TextStyle(fontSize: 9, color: _muted));
    }
    return pw.TableHelper.fromTextArray(
      headers: headers,
      data: rows,
      headerStyle: pw.TextStyle(
          fontSize: 8.5, fontWeight: pw.FontWeight.bold, color: _muted),
      headerDecoration: pw.BoxDecoration(color: _bgSoft),
      cellStyle: pw.TextStyle(fontSize: 8.5, color: _dark),
      border: pw.TableBorder.all(color: _border, width: 0.6),
      cellPadding: const pw.EdgeInsets.symmetric(horizontal: 6, vertical: 5),
    );
  }

  static Future<void> downloadFullInvoicePdf(
      DashboardData data, AuthUser user) async {
    final sym = data.profile.currencySymbol;
    final refCode = _makeRef('VAULT-${data.month}');

    await _printPdf('aurum-vault-${data.month}-statement.pdf', (format) async {
      final doc = pw.Document();
      doc.addPage(
        pw.MultiPage(
          pageFormat: format,
          margin: const pw.EdgeInsets.all(24),
          build: (context) => [
            _header(
              'Monthly Financial Statement & Target Invoice (${data.month})',
              refCode,
              user,
              data.profile.ownerName,
            ),
            pw.Row(
              children: [
                _kpiBox('Salary', formatMoney(data.summary.currentSalary, sym)),
                pw.SizedBox(width: 8),
                _kpiBox('Bank Balance',
                    formatMoney(data.summary.currentBankBalance, sym)),
                pw.SizedBox(width: 8),
                _kpiBox('Total Outflow',
                    formatMoney(data.summary.totalOutflow, sym)),
                pw.SizedBox(width: 8),
                _kpiBox('Projected Savings',
                    formatMoney(data.summary.projectedMonthlySavings, sym)),
              ],
            ),
            _sectionTitle('Savings Goals (Completed & Active)'),
            _table(
              ['Goal', 'Priority', 'Saved', 'Target', 'Progress', 'Status'],
              data.savingsGoals.map((g) {
                final pct =
                    ((g.savedAmount / (g.targetAmount > 0 ? g.targetAmount : 1)) *
                            100)
                        .clamp(0, 100)
                        .round();
                final done = g.savedAmount >= g.targetAmount;
                return [
                  g.title,
                  g.priority,
                  formatMoney(g.savedAmount, sym),
                  formatMoney(g.targetAmount, sym),
                  '$pct%',
                  done ? 'COMPLETED' : 'ACTIVE',
                ];
              }).toList(),
            ),
            _sectionTitle('Debts & Receivables'),
            _table(
              ['Entity', 'Direction', 'Paid', 'Total', 'Remaining', 'Status'],
              data.debts.map((d) {
                final rem =
                    (d.totalAmount - d.paidAmount).clamp(0.0, double.infinity);
                return [
                  d.personOrEntity,
                  d.direction == 'OWED' ? 'I Owe' : 'Owed to Me',
                  formatMoney(d.paidAmount, sym),
                  formatMoney(d.totalAmount, sym),
                  formatMoney(rem, sym),
                  d.status == 'SETTLED' ? 'COMPLETED' : 'ACTIVE',
                ];
              }).toList(),
            ),
            _sectionTitle('EMIs & Monthly Bills'),
            _table(
              ['Type', 'Title', 'Schedule', 'Amount', 'Status'],
              [
                ...data.emis.map((e) => [
                      'EMI',
                      e.title,
                      'Due Day ${e.dueDay} (${e.remainingMonths}/${e.totalMonths} mo)',
                      formatMoney(e.monthlyAmount, sym),
                      e.paidCurrentMonth ? 'PAID' : 'PENDING',
                    ]),
                ...data.bills.map((b) => [
                      'BILL',
                      b.title,
                      b.dueDay > 0 ? 'Day ${b.dueDay}' : 'Flexible',
                      formatMoney(b.amount, sym),
                      b.paidCurrentMonth ? 'PAID' : 'PENDING',
                    ]),
              ],
            ),
            _sectionTitle('Home Allowance (Family Support)'),
            _table(
              ['Recipient', 'Frequency', 'Amount', 'Status'],
              data.homeAllowances
                  .map((h) => [
                        h.recipient,
                        h.frequency,
                        formatMoney(h.amount, sym),
                        h.sentThisMonth ? 'SENT' : 'PENDING',
                      ])
                  .toList(),
            ),
            _sectionTitle('Personal Expenses (${data.month})'),
            _table(
              ['Date', 'Title', 'Category', 'Mode', 'Amount'],
              data.expenses
                  .map((e) => [
                        e.date,
                        e.title,
                        e.category,
                        e.paymentMethod,
                        formatMoney(e.amount, sym),
                      ])
                  .toList(),
            ),
          ],
        ),
      );
      return doc.save();
    });
  }

  static Future<void> downloadFullStatementCsv(
      DashboardData data, AuthUser user) async {
    final sym = data.profile.currencySymbol;
    final rows = <List<Object?>>[
      ['AURUM VAULT FINANCIAL STATEMENT', data.month, user.name, user.email],
      [],
      ['SUMMARY', 'Amount ($sym)'],
      ['Current Salary', data.summary.currentSalary],
      ['Current Bank Balance', data.summary.currentBankBalance],
      ['Total Monthly EMI', data.summary.totalMonthlyEmi],
      ['Total Monthly Bills', data.summary.totalMonthlyBills],
      ['Total Home Allowance', data.summary.totalHomeAllowance],
      ['Total Month Expenses', data.summary.totalMonthExpenses],
      ['Total Month Earnings', data.summary.totalMonthEarnings],
      ['Total Outflow', data.summary.totalOutflow],
      ['Projected Monthly Savings', data.summary.projectedMonthlySavings],
      [],
      ['SAVINGS GOALS', 'Priority', 'Saved', 'Target', 'Target Date', 'Status'],
      ...data.savingsGoals.map((g) => [
            g.title,
            g.priority,
            g.savedAmount,
            g.targetAmount,
            g.targetDate,
            g.savedAmount >= g.targetAmount ? 'COMPLETED' : 'ACTIVE',
          ]),
      [],
      ['DEBTS', 'Direction', 'Paid', 'Total', 'Due Date', 'Status'],
      ...data.debts.map((d) => [
            d.personOrEntity,
            d.direction,
            d.paidAmount,
            d.totalAmount,
            d.dueDate,
            d.status == 'SETTLED' ? 'COMPLETED' : 'ACTIVE',
          ]),
      [],
      ['EMIS', 'Lender', 'Monthly Amount', 'Due Day', 'Remaining Months', 'Paid'],
      ...data.emis.map((e) => [
            e.title,
            e.lender,
            e.monthlyAmount,
            e.dueDay,
            e.remainingMonths,
            e.paidCurrentMonth ? 'YES' : 'NO',
          ]),
      [],
      ['BILLS', 'Category', 'Amount', 'Due Day', 'Autopay', 'Paid'],
      ...data.bills.map((b) => [
            b.title,
            b.category,
            b.amount,
            b.dueDay > 0 ? b.dueDay : 'Flexible',
            b.autopay ? 'YES' : 'NO',
            b.paidCurrentMonth ? 'YES' : 'NO',
          ]),
      [],
      ['EXPENSES', 'Category', 'Date', 'Payment Method', 'Amount', 'Note'],
      ...data.expenses.map((e) => [
            e.title,
            e.category,
            e.date,
            e.paymentMethod,
            e.amount,
            e.note,
          ]),
    ];

    final csv = rows.map((r) => r.map(_csvCell).join(',')).join('\n');

    if (kIsWeb) {
      await Share.share(
        csv,
        subject: 'Aurum Vault Statement ${data.month}',
      );
      return;
    }

    final dir = await getTemporaryDirectory();
    final file = File('${dir.path}/aurum-vault-${data.month}-statement.csv');
    await file.writeAsString(csv);
    await Share.shareXFiles(
      [XFile(file.path, mimeType: 'text/csv')],
      subject: 'Aurum Vault Statement ${data.month}',
    );
  }

  static Future<void> downloadVaultBackupJson(
    DashboardData data,
    AuthUser user,
  ) async {
    final payload = {
      'exportedAt': DateTime.now().toIso8601String(),
      'app': 'Aurum Vault',
      'user': user.toJson(),
      'month': data.month,
      'summary': {
        'currentSalary': data.summary.currentSalary,
        'currentBankBalance': data.summary.currentBankBalance,
        'monthlySavingsTarget': data.summary.monthlySavingsTarget,
        'totalMonthlyEmi': data.summary.totalMonthlyEmi,
        'totalMonthlyBills': data.summary.totalMonthlyBills,
        'totalHomeAllowance': data.summary.totalHomeAllowance,
        'totalMonthExpenses': data.summary.totalMonthExpenses,
        'totalMonthEarnings': data.summary.totalMonthEarnings,
        'totalOutflow': data.summary.totalOutflow,
        'projectedMonthlySavings': data.summary.projectedMonthlySavings,
      },
      'savingsGoals': data.savingsGoals
          .map((g) => {
                'title': g.title,
                'targetAmount': g.targetAmount,
                'savedAmount': g.savedAmount,
                'targetDate': g.targetDate,
                'priority': g.priority,
                'note': g.note,
              })
          .toList(),
      'debts': data.debts
          .map((d) => {
                'personOrEntity': d.personOrEntity,
                'direction': d.direction,
                'totalAmount': d.totalAmount,
                'paidAmount': d.paidAmount,
                'dueDate': d.dueDate,
                'status': d.status,
                'note': d.note,
              })
          .toList(),
      'emis': data.emis
          .map((e) => {
                'title': e.title,
                'lender': e.lender,
                'monthlyAmount': e.monthlyAmount,
                'totalMonths': e.totalMonths,
                'remainingMonths': e.remainingMonths,
                'dueDay': e.dueDay,
                'paidCurrentMonth': e.paidCurrentMonth,
              })
          .toList(),
      'bills': data.bills
          .map((b) => {
                'title': b.title,
                'category': b.category,
                'amount': b.amount,
                'dueDay': b.dueDay,
                'autopay': b.autopay,
                'paidCurrentMonth': b.paidCurrentMonth,
              })
          .toList(),
      'expenses': data.expenses
          .map((ex) => {
                'title': ex.title,
                'category': ex.category,
                'amount': ex.amount,
                'date': ex.date,
                'paymentMethod': ex.paymentMethod,
                'note': ex.note,
              })
          .toList(),
      'earnings': data.earnings
          .map((ea) => {
                'title': ea.title,
                'category': ea.category,
                'amount': ea.amount,
                'date': ea.date,
                'paymentMethod': ea.paymentMethod,
                'note': ea.note,
              })
          .toList(),
    };

    final jsonText = const JsonEncoder.withIndent('  ').convert(payload);

    if (kIsWeb) {
      await Share.share(
        jsonText,
        subject: 'Aurum Vault Backup ${data.month}',
      );
      return;
    }

    final dir = await getTemporaryDirectory();
    final file = File('${dir.path}/aurum-vault-backup-${data.month}.json');
    await file.writeAsString(jsonText);
    await Share.shareXFiles(
      [XFile(file.path, mimeType: 'application/json')],
      subject: 'Aurum Vault Backup ${data.month}',
    );
  }

  static Future<void> downloadGoalInvoice(
    SavingsGoal goal,
    String symbol,
    AuthUser user, [
    String? vaultName,
  ]) async {
    final pct = ((goal.savedAmount / (goal.targetAmount > 0 ? goal.targetAmount : 1)) * 100)
        .clamp(0, 100)
        .round();
    final rem = (goal.targetAmount - goal.savedAmount).clamp(0.0, double.infinity);
    final done = goal.savedAmount >= goal.targetAmount;
    await _printPdf('goal-${goal.title}.pdf', (format) async {
      final doc = pw.Document();
      doc.addPage(
        pw.Page(
          pageFormat: format,
          margin: const pw.EdgeInsets.all(24),
          build: (_) => pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              _header('Savings Goal Target Invoice', _makeRef('GOAL'), user, vaultName),
              pw.Row(children: [
                _kpiBox('Goal', goal.title),
                pw.SizedBox(width: 8),
                _kpiBox('Saved', formatMoney(goal.savedAmount, symbol)),
                pw.SizedBox(width: 8),
                _kpiBox('Target', formatMoney(goal.targetAmount, symbol)),
                pw.SizedBox(width: 8),
                _kpiBox('Status', done ? 'COMPLETED' : 'ACTIVE'),
              ]),
              _sectionTitle('Goal Breakdown'),
              _table(['Field', 'Detail'], [
                ['Priority', goal.priority],
                ['Completion', '$pct%'],
                ['Remaining', formatMoney(rem, symbol)],
                ['Target Date', goal.targetDate.isEmpty ? 'Flexible' : goal.targetDate],
                ['Notes', goal.note.isEmpty ? '-' : goal.note],
              ]),
            ],
          ),
        ),
      );
      return doc.save();
    });
  }

  static Uint8List? _decodeDataUrlBytes(String dataUrl) {
    if (!dataUrl.startsWith('data:image/')) return null;
    try {
      final comma = dataUrl.indexOf(',');
      if (comma <= 0) return null;
      return base64Decode(dataUrl.substring(comma + 1));
    } catch (_) {
      return null;
    }
  }

  static Future<void> downloadDebtInvoice(
    Debt debt,
    String symbol,
    AuthUser user, [
    String? vaultName,
  ]) async {
    final rem = (debt.totalAmount - debt.paidAmount).clamp(0.0, double.infinity);
    final pct = ((debt.paidAmount / (debt.totalAmount > 0 ? debt.totalAmount : 1)) * 100)
        .clamp(0, 100)
        .round();
    final payments = debt.paymentHistory.reversed.toList();

    await _printPdf('debt-${debt.personOrEntity}.pdf', (format) async {
      final doc = pw.Document();
      doc.addPage(
        pw.MultiPage(
          pageFormat: format,
          margin: const pw.EdgeInsets.all(24),
          build: (_) => [
            _header('Debt Statement & Bill', _makeRef('DEBT'), user, vaultName),
            pw.Row(children: [
              _kpiBox('Total Principal', formatMoney(debt.totalAmount, symbol)),
              pw.SizedBox(width: 8),
              _kpiBox('Paid To Date', formatMoney(debt.paidAmount, symbol)),
              pw.SizedBox(width: 8),
              _kpiBox('Remaining Balance', formatMoney(rem, symbol)),
              pw.SizedBox(width: 8),
              _kpiBox('Completion', '$pct%'),
            ]),
            _sectionTitle('Account & Counterparty Details'),
            _table(['Field', 'Detail'], [
              ['Counterparty', debt.personOrEntity],
              [
                'WhatsApp Number',
                debt.whatsappNumber.isEmpty ? 'Not added' : debt.whatsappNumber
              ],
              [
                'Direction',
                debt.direction == 'OWED' ? 'Debt You Owe' : 'Money Owed To You'
              ],
              ['Status', debt.status == 'SETTLED' ? 'SETTLED IN FULL' : 'ACTIVE'],
              ['Due Date', debt.dueDate.isEmpty ? 'Flexible' : debt.dueDate],
              ['Notes', debt.note.isEmpty ? '-' : debt.note],
            ]),
            _sectionTitle('Payment Installment Ledger'),
            _table(
              ['Date', 'Receipt Ref', 'Txn ID / UTR', 'Mode', 'Paid', 'Balance'],
              payments
                  .map((p) => [
                        p.date,
                        p.receiptRef,
                        p.transactionId.isEmpty ? '-' : p.transactionId,
                        p.paymentApp.isNotEmpty
                            ? p.paymentApp
                            : (p.paymentMethod.isNotEmpty
                                ? p.paymentMethod
                                : 'MANUAL'),
                        formatMoney(p.amount, symbol),
                        formatMoney(p.remainingAfter, symbol),
                      ])
                  .toList(),
            ),
          ],
        ),
      );
      return doc.save();
    });
  }

  static Future<void> downloadDebtPaymentReceiptPdf(
    Debt debt,
    DebtPaymentHistoryItem payment,
    String symbol,
    AuthUser user, [
    String? vaultName,
  ]) async {
    final pct = ((payment.paidTotalAfter /
                (debt.totalAmount > 0 ? debt.totalAmount : 1)) *
            100)
        .clamp(0, 100)
        .round();
    final previousPaid =
        (payment.paidTotalAfter - payment.amount).clamp(0.0, double.infinity);
    final modeDisplay = payment.paymentApp.isNotEmpty
        ? payment.paymentApp
        : (payment.paymentMethod.isNotEmpty
            ? payment.paymentMethod
            : 'Manual Payment');
    final recentPayments = debt.paymentHistory.reversed.take(6).toList();
    final proofBytes = _decodeDataUrlBytes(payment.proofImageDataUrl);

    await _printPdf('payment-receipt-${payment.receiptRef}.pdf', (format) async {
      final doc = pw.Document();
      doc.addPage(
        pw.MultiPage(
          pageFormat: format,
          margin: const pw.EdgeInsets.all(24),
          build: (_) => [
            _header(
              'Payment Receipt Bill · ${debt.direction == 'OWED' ? 'Debt Repayment' : 'Receivable'}',
              payment.receiptRef,
              user,
              vaultName,
            ),
            pw.Row(children: [
              _kpiBox('Total Principal', formatMoney(debt.totalAmount, symbol)),
              pw.SizedBox(width: 8),
              _kpiBox('Paid Now', formatMoney(payment.amount, symbol)),
              pw.SizedBox(width: 8),
              _kpiBox('Remaining', formatMoney(payment.remainingAfter, symbol)),
              pw.SizedBox(width: 8),
              _kpiBox('Completion',
                  '$pct% (${formatMoney(payment.paidTotalAfter, symbol)})'),
            ]),
            _sectionTitle('Account & Transaction Details'),
            _table(['Field', 'Detail'], [
              [
                debt.direction == 'OWED' ? 'Paid By' : 'Received By',
                '${user.name} (${vaultName?.isNotEmpty == true ? vaultName : 'Personal Vault'})',
              ],
              [
                debt.direction == 'OWED'
                    ? 'Counterparty (Paid To)'
                    : 'Counterparty',
                debt.personOrEntity,
              ],
              if (debt.whatsappNumber.isNotEmpty)
                ['WhatsApp Number', debt.whatsappNumber],
              if (payment.transactionId.isNotEmpty)
                ['Transaction ID / UTR', payment.transactionId],
              ['Payment Mode', modeDisplay],
              ['Payment Date', payment.date],
              ['Previously Paid', formatMoney(previousPaid, symbol)],
              ['Current Payment Paid', formatMoney(payment.amount, symbol)],
              if (debt.dueDate.isNotEmpty) ['Target Due Date', debt.dueDate],
              if (debt.note.isNotEmpty) ['Notes', debt.note],
            ]),
            if (recentPayments.isNotEmpty) ...[
              _sectionTitle('Payment Installment Ledger'),
              _table(
                ['Date', 'Receipt Ref', 'Txn ID / UTR', 'Mode', 'Paid', 'Balance'],
                recentPayments
                    .map((p) => [
                          p.date,
                          p.receiptRef,
                          p.transactionId.isEmpty ? '-' : p.transactionId,
                          p.paymentApp.isNotEmpty
                              ? p.paymentApp
                              : (p.paymentMethod.isNotEmpty
                                  ? p.paymentMethod
                                  : 'MANUAL'),
                          formatMoney(p.amount, symbol),
                          formatMoney(p.remainingAfter, symbol),
                        ])
                    .toList(),
              ),
            ],
            if (proofBytes != null) ...[
              _sectionTitle('Attached Payment Proof'),
              pw.Container(
                padding: const pw.EdgeInsets.all(10),
                decoration: pw.BoxDecoration(
                  color: _bgSoft,
                  border: pw.Border.all(color: _border),
                  borderRadius: pw.BorderRadius.circular(6),
                ),
                alignment: pw.Alignment.center,
                child: pw.Image(
                  pw.MemoryImage(proofBytes),
                  height: 220,
                  fit: pw.BoxFit.contain,
                ),
              ),
            ],
          ],
        ),
      );
      return doc.save();
    });
  }

  static Future<void> downloadEmiInvoice(
    Emi emi,
    String symbol,
    AuthUser user, [
    String? vaultName,
  ]) async {
    await _printPdf('emi-${emi.title}.pdf', (format) async {
      final doc = pw.Document();
      doc.addPage(
        pw.Page(
          pageFormat: format,
          margin: const pw.EdgeInsets.all(24),
          build: (_) => pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              _header('EMI Commitment Invoice', _makeRef('EMI'), user, vaultName),
              pw.Row(children: [
                _kpiBox('EMI', emi.title),
                pw.SizedBox(width: 8),
                _kpiBox('Monthly', formatMoney(emi.monthlyAmount, symbol)),
                pw.SizedBox(width: 8),
                _kpiBox('Months Left', '${emi.remainingMonths} / ${emi.totalMonths}'),
                pw.SizedBox(width: 8),
                _kpiBox('Status', emi.paidCurrentMonth ? 'PAID' : 'PENDING'),
              ]),
              _sectionTitle('EMI Details'),
              _table(['Field', 'Detail'], [
                ['Lender', emi.lender.isEmpty ? '-' : emi.lender],
                ['Due Day', 'Day ${emi.dueDay}'],
                ['Interest Rate', '${emi.interestRateAnnual}% p.a.'],
                ['Original Principal', formatMoney(emi.principalAmount, symbol)],
              ]),
            ],
          ),
        ),
      );
      return doc.save();
    });
  }

  static Future<void> downloadBillInvoice(
    Bill bill,
    String symbol,
    AuthUser user, [
    String? vaultName,
  ]) async {
    await _printPdf('bill-${bill.title}.pdf', (format) async {
      final doc = pw.Document();
      doc.addPage(
        pw.Page(
          pageFormat: format,
          margin: const pw.EdgeInsets.all(24),
          build: (_) => pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              _header('Monthly Bill Receipt', _makeRef('BILL'), user, vaultName),
              pw.Row(children: [
                _kpiBox('Bill', bill.title),
                pw.SizedBox(width: 8),
                _kpiBox('Category', bill.category),
                pw.SizedBox(width: 8),
                _kpiBox('Amount', formatMoney(bill.amount, symbol)),
                pw.SizedBox(width: 8),
                _kpiBox('Status', bill.paidCurrentMonth ? 'PAID' : 'PENDING'),
              ]),
              _sectionTitle('Bill Details'),
              _table(['Field', 'Detail'], [
                ['Schedule', bill.dueDay > 0 ? 'Day ${bill.dueDay}' : 'Flexible'],
                ['Autopay', bill.autopay ? 'Enabled' : 'Manual'],
              ]),
            ],
          ),
        ),
      );
      return doc.save();
    });
  }

  static Future<void> downloadAllowanceInvoice(
    HomeAllowance item,
    String activeMonth,
    String symbol,
    AuthUser user, [
    String? vaultName,
  ]) async {
    await _printPdf('home-allowance-${item.recipient}.pdf', (format) async {
      final doc = pw.Document();
      doc.addPage(
        pw.Page(
          pageFormat: format,
          margin: const pw.EdgeInsets.all(24),
          build: (_) => pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              _header('Home Allowance Receipt ($activeMonth)', _makeRef('HOME'),
                  user, vaultName),
              pw.Row(children: [
                _kpiBox('Recipient', item.recipient),
                pw.SizedBox(width: 8),
                _kpiBox('Amount', formatMoney(item.amount, symbol)),
                pw.SizedBox(width: 8),
                _kpiBox('Frequency', item.frequency),
                pw.SizedBox(width: 8),
                _kpiBox('Status', item.sentThisMonth ? 'SENT' : 'PENDING'),
              ]),
              _sectionTitle('Schedule Details'),
              _table(['Field', 'Detail'], [
                ['Start Month', item.month],
                ['Notes', item.note.isEmpty ? '-' : item.note],
              ]),
            ],
          ),
        ),
      );
      return doc.save();
    });
  }
}

extension on String {
  String slice(int start, int end) {
    if (length <= start) return '';
    return substring(start, end > length ? length : end);
  }
}
