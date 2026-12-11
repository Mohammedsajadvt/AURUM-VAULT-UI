import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../services/invoice_service.dart';
import '../../theme/aurum_theme.dart';
import '../../widgets/aurum_widgets.dart';
import '../../widgets/modals/manage_categories_modal.dart';

class CommitmentsSection extends StatefulWidget {
  final List<Emi> emis;
  final List<Bill> bills;
  final List<CategoryItem> Function() getCategories;
  final String currencySymbol;
  final AuthUser user;
  final String? vaultName;
  final String activeMonth;
  final int salaryDay;
  final bool salaryIsFlexible;
  final bool salaryCreditedThisMonth;
  final double currentSalary;
  final DebtManagerSummary? debtManager;
  final Future<bool> Function(Map<String, dynamic> payload) onAddEmi;
  final Future<bool> Function(String id, Map<String, dynamic> payload) onUpdateEmi;
  final Future<bool> Function(String id, bool adjustBalance) onToggleEmi;
  final Future<bool> Function(String id) onDeleteEmi;
  final Future<bool> Function(Map<String, dynamic> payload) onAddBill;
  final Future<bool> Function(String id, Map<String, dynamic> payload) onUpdateBill;
  final Future<bool> Function(String id, bool adjustBalance) onToggleBill;
  final Future<bool> Function(String id) onDeleteBill;
  final Future<bool> Function(Map<String, dynamic> payload) onCreateCategory;
  final Future<bool> Function(String id, Map<String, dynamic> payload) onUpdateCategory;
  final Future<bool> Function(String id) onDeleteCategory;

  const CommitmentsSection({
    super.key,
    required this.emis,
    required this.bills,
    required this.getCategories,
    required this.currencySymbol,
    required this.user,
    this.vaultName,
    this.activeMonth = '',
    this.salaryDay = 5,
    this.salaryIsFlexible = true,
    this.salaryCreditedThisMonth = false,
    this.currentSalary = 0,
    this.debtManager,
    required this.onAddEmi,
    required this.onUpdateEmi,
    required this.onToggleEmi,
    required this.onDeleteEmi,
    required this.onAddBill,
    required this.onUpdateBill,
    required this.onToggleBill,
    required this.onDeleteBill,
    required this.onCreateCategory,
    required this.onUpdateCategory,
    required this.onDeleteCategory,
  });

  @override
  State<CommitmentsSection> createState() => _CommitmentsSectionState();
}

class _CommitmentsSectionState extends State<CommitmentsSection> {
  bool _adjustBalance = true;
  bool _showCalendar = false;
  final Set<String> _expandedHistory = {};

  ({int months, int totalInterest}) _simulatePayoff(
    double principal,
    double monthlyPayment,
    double annualRate,
  ) {
    if (principal <= 0 || monthlyPayment <= 0) {
      return (months: 0, totalInterest: 0);
    }
    final r = annualRate / 1200;
    if (r <= 0) {
      return (months: (principal / monthlyPayment).ceil(), totalInterest: 0);
    }
    var balance = principal;
    var totalInterest = 0.0;
    var months = 0;
    while (balance > 0.5 && months < 360) {
      final interest = balance * r;
      if (monthlyPayment <= interest) {
        return (months: 360, totalInterest: totalInterest.round());
      }
      balance -= math.min(balance, monthlyPayment - interest);
      totalInterest += interest;
      months += 1;
    }
    return (months: months, totalInterest: totalInterest.round());
  }

  void _openEmiModal([Emi? existing]) {
    final titleCtrl = TextEditingController(text: existing?.title ?? '');
    final lenderCtrl = TextEditingController(text: existing?.lender ?? '');
    final amtCtrl = TextEditingController(
        text: existing != null ? existing.monthlyAmount.toStringAsFixed(0) : '');
    final totalCtrl = TextEditingController(
        text: existing != null ? existing.totalMonths.toString() : '');
    final leftCtrl = TextEditingController(
        text: existing != null ? existing.remainingMonths.toString() : '');
    final dueCtrl = TextEditingController(
        text: existing != null ? existing.dueDay.toString() : '');
    final rateCtrl = TextEditingController(
        text: existing != null && existing.interestRateAnnual > 0
            ? existing.interestRateAnnual.toString()
            : '');
    final principalCtrl = TextEditingController(
        text: existing != null && existing.principalAmount > 0
            ? existing.principalAmount.toStringAsFixed(0)
            : '');
    var saving = false;

    showAurumSheet(
      context: context,
      title: existing != null ? 'Edit Monthly EMI' : 'Add Monthly EMI',
      subtitle: 'Track bike, car, phone, or personal loan EMIs.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: titleCtrl,
                    decoration: const InputDecoration(
                        labelText: 'EMI Title', hintText: 'Bike EMI'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    controller: lenderCtrl,
                    decoration: const InputDecoration(
                        labelText: 'Bank / Lender', hintText: 'HDFC'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  flex: 2,
                  child: TextField(
                    controller: amtCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(
                        labelText: 'Monthly (${widget.currencySymbol})',
                        hintText: '5000'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextField(
                    controller: totalCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Total Mo', hintText: '12'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextField(
                    controller: leftCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Left Mo', hintText: '12'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: dueCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Due Day (1-31)', hintText: '5'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextField(
                    controller: rateCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: const InputDecoration(
                        labelText: 'Rate % p.a.', hintText: '10.5'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextField(
                    controller: principalCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(
                        labelText: 'Principal (${widget.currencySymbol})',
                        hintText: '150000'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      final amt = double.tryParse(amtCtrl.text.trim());
                      if (titleCtrl.text.trim().isEmpty || amt == null) return;
                      setModalState(() => saving = true);
                      final totalMo = int.tryParse(totalCtrl.text.trim()) ?? 12;
                      final leftMo = leftCtrl.text.trim().isNotEmpty
                          ? (int.tryParse(leftCtrl.text.trim()) ?? totalMo)
                          : totalMo;
                      final payload = {
                        'title': titleCtrl.text.trim(),
                        'lender': lenderCtrl.text.trim(),
                        'monthlyAmount': amt,
                        'totalMonths': totalMo,
                        'remainingMonths': leftMo,
                        'dueDay': int.tryParse(dueCtrl.text.trim()) ?? 5,
                        'interestRateAnnual':
                            double.tryParse(rateCtrl.text.trim()) ?? 0,
                        'principalAmount':
                            double.tryParse(principalCtrl.text.trim()) ?? 0,
                      };
                      final ok = existing != null
                          ? await widget.onUpdateEmi(existing.id, payload)
                          : await widget.onAddEmi(payload);
                      if (ok && ctx.mounted) Navigator.of(ctx).pop();
                      if (ctx.mounted) setModalState(() => saving = false);
                    },
              style: ElevatedButton.styleFrom(
                backgroundColor: AurumColors.gold,
                foregroundColor: AurumColors.obsidian,
                padding: const EdgeInsets.symmetric(vertical: 14),
              ),
              child: Text(
                saving
                    ? 'Saving...'
                    : existing != null
                        ? 'Update EMI'
                        : 'Save EMI',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _openBillModal([Bill? existing]) {
    final billCats = widget
        .getCategories()
        .where((c) => c.type == 'BILL')
        .toList();
    final titleCtrl = TextEditingController(text: existing?.title ?? '');
    final amtCtrl = TextEditingController(
        text: existing != null ? existing.amount.toStringAsFixed(0) : '');
    final dueCtrl = TextEditingController(
        text: existing != null && existing.dueDay > 0
            ? existing.dueDay.toString()
            : '');
    var selectedCat = existing?.category ??
        (billCats.isNotEmpty ? billCats.first.name : 'Utility');
    var autopay = existing?.autopay ?? false;
    var saving = false;

    showAurumSheet(
      context: context,
      title: existing != null ? 'Edit Monthly Bill' : 'Add Monthly Bill',
      subtitle: 'Track electricity, Wi-Fi, rent, mobile recharge & subscriptions.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: titleCtrl,
              decoration: const InputDecoration(
                  labelText: 'Bill Title', hintText: 'Electricity / Wi-Fi'),
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              value: billCats.any((c) => c.name == selectedCat)
                  ? selectedCat
                  : (billCats.isNotEmpty ? billCats.first.name : null),
              dropdownColor: AurumColors.elevated,
              decoration: const InputDecoration(labelText: 'Category'),
              items: (billCats.isNotEmpty
                      ? billCats.map((c) => c.name).toList()
                      : [selectedCat])
                  .map((name) =>
                      DropdownMenuItem(value: name, child: Text(name)))
                  .toList(),
              onChanged: (v) {
                if (v != null) setModalState(() => selectedCat = v);
              },
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: amtCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(
                        labelText: 'Amount (${widget.currencySymbol})',
                        hintText: '1000'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    controller: dueCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Due Day (optional)', hintText: 'Flexible'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            CheckboxListTile(
              value: autopay,
              onChanged: (v) => setModalState(() => autopay = v ?? false),
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              title: const Text('Autopay enabled', style: TextStyle(fontSize: 12)),
            ),
            const SizedBox(height: 10),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      final amt = double.tryParse(amtCtrl.text.trim());
                      if (titleCtrl.text.trim().isEmpty || amt == null) return;
                      setModalState(() => saving = true);
                      final dueDay = dueCtrl.text.trim().isNotEmpty
                          ? (int.tryParse(dueCtrl.text.trim()) ?? 0).clamp(0, 31)
                          : 0;
                      final payload = {
                        'title': titleCtrl.text.trim(),
                        'category': selectedCat,
                        'amount': amt,
                        'dueDay': dueDay,
                        'autopay': autopay,
                      };
                      final ok = existing != null
                          ? await widget.onUpdateBill(existing.id, payload)
                          : await widget.onAddBill(payload);
                      if (ok && ctx.mounted) Navigator.of(ctx).pop();
                      if (ctx.mounted) setModalState(() => saving = false);
                    },
              style: ElevatedButton.styleFrom(
                backgroundColor: AurumColors.gold,
                foregroundColor: AurumColors.obsidian,
                padding: const EdgeInsets.symmetric(vertical: 14),
              ),
              child: Text(
                saving
                    ? 'Saving...'
                    : existing != null
                        ? 'Update Bill'
                        : 'Save Bill',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _openSimulator(LoanAnalytics loan) {
    final extraCtrl = TextEditingController(
      text: (loan.earlyRepaymentScenarios.length > 1
              ? loan.earlyRepaymentScenarios[1].extraMonthly
              : 2000)
          .toStringAsFixed(0),
    );

    showAurumSheet(
      context: context,
      title: 'Foreclosure & Prepayment — ${loan.title}',
      subtitle: 'Compare early repayment scenarios and full foreclosure cost.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final base = _simulatePayoff(
            loan.estimatedPrincipalLeft,
            loan.monthlyAmount,
            loan.interestRateAnnual,
          );
          final customExtra =
              (double.tryParse(extraCtrl.text.trim()) ?? 0).clamp(0.0, double.infinity);
          final customSim = _simulatePayoff(
            loan.estimatedPrincipalLeft,
            loan.monthlyAmount + customExtra,
            loan.interestRateAnnual,
          );
          final monthsSaved = math.max(0, base.months - customSim.months);
          final interestSaved =
              math.max(0, base.totalInterest - customSim.totalInterest);

          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AurumColors.obsidian,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AurumColors.borderSubtle),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Foreclosure Principal',
                              style: TextStyle(
                                  fontSize: 11,
                                  color: AurumColors.textSecondary)),
                          const SizedBox(height: 4),
                          Text(
                            formatMoney(
                                loan.estimatedPrincipalLeft, widget.currencySymbol),
                            style: const TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w800,
                                color: AurumColors.gold),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AurumColors.obsidian,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AurumColors.borderSubtle),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Est. Remaining Interest',
                              style: TextStyle(
                                  fontSize: 11,
                                  color: AurumColors.textSecondary)),
                          const SizedBox(height: 4),
                          Text(
                            formatMoney(
                                loan.estimatedInterestLeft, widget.currencySymbol),
                            style: const TextStyle(
                                fontSize: 16, fontWeight: FontWeight.w800),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              TextField(
                controller: extraCtrl,
                onChanged: (_) => setModalState(() {}),
                keyboardType: TextInputType.number,
                decoration: InputDecoration(
                  labelText:
                      'Extra Monthly Payment (${widget.currencySymbol})',
                ),
              ),
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AurumColors.goldMuted,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AurumColors.borderGold),
                ),
                child: Text(
                  'Paying ${formatMoney(loan.monthlyAmount + customExtra, widget.currencySymbol)}/mo clears the loan in ${customSim.months} months (saves $monthsSaved months & ${formatMoney(interestSaved.toDouble(), widget.currencySymbol)} interest).',
                  style: const TextStyle(
                      fontSize: 12, color: AurumColors.goldSoft),
                ),
              ),
              const SizedBox(height: 14),
              const Text('Preset Scenarios',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              ...loan.earlyRepaymentScenarios.map((sc) => Container(
                    margin: const EdgeInsets.only(bottom: 6),
                    padding: const EdgeInsets.symmetric(
                        horizontal: 12, vertical: 10),
                    decoration: BoxDecoration(
                      color: AurumColors.obsidian,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: AurumColors.borderSubtle),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(sc.label,
                            style: const TextStyle(fontSize: 12)),
                        Text(
                          '${sc.newMonthsToPayoff} mo · ${sc.completionMonth}${sc.monthsSaved > 0 ? ' (-${sc.monthsSaved} mo)' : ''}',
                          style: const TextStyle(
                              fontSize: 11, color: AurumColors.textSecondary),
                        ),
                      ],
                    ),
                  )),
            ],
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final sym = widget.currencySymbol;
    final totalEmi = widget.emis.fold<double>(0, (s, e) => s + e.monthlyAmount);
    final totalBills = widget.bills.fold<double>(0, (s, b) => s + b.amount);
    final loanById = {
      for (final l in (widget.debtManager?.loans ?? <LoanAnalytics>[])) l.id: l,
    };

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Monthly Fixed Commitments',
                      style: TextStyle(
                          fontSize: 12, color: AurumColors.textSecondary)),
                  Text(
                    formatMoney(totalEmi + totalBills, sym),
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: AurumColors.gold,
                      fontFeatures: [FontFeature.tabularFigures()],
                    ),
                  ),
                ],
              ),
              if (widget.debtManager != null &&
                  widget.debtManager!.totalLoanOutstanding > 0) ...[
                const SizedBox(height: 4),
                Text(
                  'Loan Principal Left: ${formatMoney(widget.debtManager!.totalLoanOutstanding, sym)} (DTI ${widget.debtManager!.debtToIncomePercent}%)',
                  style: const TextStyle(
                      fontSize: 11, color: AurumColors.textSecondary),
                ),
              ],
              const SizedBox(height: 8),
              Row(
                children: [
                  ChoiceChip(
                    label: const Text('List View', style: TextStyle(fontSize: 12)),
                    selected: !_showCalendar,
                    selectedColor: AurumColors.gold,
                    backgroundColor: AurumColors.obsidian,
                    labelStyle: TextStyle(
                      color: !_showCalendar
                          ? AurumColors.obsidian
                          : AurumColors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                    onSelected: (_) => setState(() => _showCalendar = false),
                  ),
                  const SizedBox(width: 8),
                  ChoiceChip(
                    label: const Text('Calendar View',
                        style: TextStyle(fontSize: 12)),
                    selected: _showCalendar,
                    selectedColor: AurumColors.gold,
                    backgroundColor: AurumColors.obsidian,
                    labelStyle: TextStyle(
                      color: _showCalendar
                          ? AurumColors.obsidian
                          : AurumColors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                    onSelected: (_) => setState(() => _showCalendar = true),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              CheckboxListTile(
                value: _adjustBalance,
                onChanged: (v) => setState(() => _adjustBalance = v ?? true),
                contentPadding: EdgeInsets.zero,
                controlAffinity: ListTileControlAffinity.leading,
                title: const Text('Adjust Bank Balance when marking Paid',
                    style: TextStyle(fontSize: 12)),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        if (_showCalendar) ...[
          _buildCalendarCard(sym),
        ] else ...[
        // Current EMIs
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Current EMIs',
                          style: TextStyle(
                              fontSize: 15, fontWeight: FontWeight.w700)),
                      Text('Monthly: ${formatMoney(totalEmi, sym)}',
                          style: const TextStyle(
                              fontSize: 11, color: AurumColors.textSecondary)),
                    ],
                  ),
                  ElevatedButton.icon(
                    onPressed: () => _openEmiModal(),
                    icon: const Icon(Icons.add_rounded, size: 15),
                    label: const Text('Add EMI',
                        style: TextStyle(
                            fontSize: 12, fontWeight: FontWeight.w700)),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AurumColors.gold,
                      foregroundColor: AurumColors.obsidian,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              if (widget.emis.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Text('No active EMIs recorded.',
                      style: TextStyle(
                          fontSize: 12, color: AurumColors.textSecondary)),
                )
              else
                ...widget.emis.map((emi) {
                  final completed =
                      math.max(0, emi.totalMonths - emi.remainingMonths);
                  final progress = ((completed / math.max(1, emi.totalMonths)) * 100)
                      .clamp(0.0, 100.0);
                  final loanMeta = loanById[emi.id];
                  final showHistory = _expandedHistory.contains(emi.id);

                  return Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AurumColors.obsidian,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AurumColors.borderSubtle),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Flexible(
                                        child: Text(emi.title,
                                            style: const TextStyle(
                                                fontSize: 14,
                                                fontWeight: FontWeight.w700)),
                                      ),
                                      if (emi.paidCurrentMonth) ...[
                                        const SizedBox(width: 6),
                                        const AurumBadge(label: 'PAID'),
                                      ],
                                    ],
                                  ),
                                  const SizedBox(height: 3),
                                  Text(
                                    '${emi.lender.isEmpty ? 'Lender' : emi.lender} · Day ${emi.dueDay} · ${emi.remainingMonths}/${emi.totalMonths} mo left',
                                    style: const TextStyle(
                                        fontSize: 11,
                                        color: AurumColors.textSecondary),
                                  ),
                                ],
                              ),
                            ),
                            Text(
                              '${formatMoney(emi.monthlyAmount, sym)}/mo',
                              style: const TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w800,
                                fontFeatures: [FontFeature.tabularFigures()],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        AurumProgressBar(percent: progress, height: 6),
                        if (loanMeta != null) ...[
                          const SizedBox(height: 8),
                          Wrap(
                            spacing: 12,
                            runSpacing: 4,
                            children: [
                              InkWell(
                                onTap: () => _openSimulator(loanMeta),
                                child: const Text(
                                  'Foreclosure / Prepay',
                                  style: TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w600,
                                      color: AurumColors.gold),
                                ),
                              ),
                              InkWell(
                                onTap: () => setState(() {
                                  if (showHistory) {
                                    _expandedHistory.remove(emi.id);
                                  } else {
                                    _expandedHistory.add(emi.id);
                                  }
                                }),
                                child: Text(
                                  'History (${emi.paymentHistory.length})',
                                  style: const TextStyle(
                                      fontSize: 11,
                                      color: AurumColors.textSecondary),
                                ),
                              ),
                            ],
                          ),
                        ],
                        if (showHistory) ...[
                          const SizedBox(height: 8),
                          Container(
                            padding: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: AurumColors.surface,
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: emi.paymentHistory.isEmpty
                                ? const Text('No EMI payments recorded yet.',
                                    style: TextStyle(
                                        fontSize: 11,
                                        color: AurumColors.textMuted))
                                : Column(
                                    children: emi.paymentHistory.reversed
                                        .map((h) => Padding(
                                              padding:
                                                  const EdgeInsets.symmetric(
                                                      vertical: 2),
                                              child: Row(
                                                mainAxisAlignment:
                                                    MainAxisAlignment
                                                        .spaceBetween,
                                                children: [
                                                  Text('${h.date} (${h.month})',
                                                      style: const TextStyle(
                                                          fontSize: 11)),
                                                  Text(
                                                    '${formatMoney(h.amount, sym)} · P:${formatMoney(h.principalPaid, sym)} / I:${formatMoney(h.interestPaid, sym)}',
                                                    style: const TextStyle(
                                                        fontSize: 11,
                                                        color: AurumColors
                                                            .textSecondary),
                                                  ),
                                                ],
                                              ),
                                            ))
                                        .toList(),
                                  ),
                          ),
                        ],
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            IconButton(
                              onPressed: () =>
                                  InvoiceService.downloadEmiInvoice(
                                      emi, sym, widget.user, widget.vaultName),
                              icon: const Icon(Icons.file_download_outlined,
                                  size: 17, color: AurumColors.textSecondary),
                            ),
                            ElevatedButton(
                              onPressed: () =>
                                  widget.onToggleEmi(emi.id, _adjustBalance),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: emi.paidCurrentMonth
                                    ? AurumColors.surface
                                    : AurumColors.goldMuted,
                                foregroundColor: emi.paidCurrentMonth
                                    ? AurumColors.textSecondary
                                    : AurumColors.gold,
                              ),
                              child: Text(
                                emi.paidCurrentMonth
                                    ? 'Undo Paid'
                                    : 'Mark Paid',
                                style: const TextStyle(
                                    fontSize: 11, fontWeight: FontWeight.w700),
                              ),
                            ),
                            const Spacer(),
                            IconButton(
                              onPressed: () => _openEmiModal(emi),
                              icon: const Icon(Icons.edit_outlined,
                                  size: 17, color: AurumColors.textSecondary),
                            ),
                            IconButton(
                              onPressed: () => widget.onDeleteEmi(emi.id),
                              icon: const Icon(Icons.delete_outline_rounded,
                                  size: 17, color: AurumColors.textMuted),
                            ),
                          ],
                        ),
                      ],
                    ),
                  );
                }),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // Current Bills
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Current Bills',
                          style: TextStyle(
                              fontSize: 15, fontWeight: FontWeight.w700)),
                      Text('Monthly: ${formatMoney(totalBills, sym)}',
                          style: const TextStyle(
                              fontSize: 11, color: AurumColors.textSecondary)),
                    ],
                  ),
                  Row(
                    children: [
                      IconButton(
                        onPressed: () => showManageCategoriesModal(
                          context: context,
                          type: 'BILL',
                          getCategories: widget.getCategories,
                          currencySymbol: sym,
                          onCreate: widget.onCreateCategory,
                          onUpdate: widget.onUpdateCategory,
                          onDelete: widget.onDeleteCategory,
                        ),
                        icon: const Icon(Icons.tune_rounded,
                            color: AurumColors.gold),
                      ),
                      ElevatedButton.icon(
                        onPressed: () => _openBillModal(),
                        icon: const Icon(Icons.add_rounded, size: 15),
                        label: const Text('Add Bill',
                            style: TextStyle(
                                fontSize: 12, fontWeight: FontWeight.w700)),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AurumColors.gold,
                          foregroundColor: AurumColors.obsidian,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 12),
              if (widget.bills.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Text('No monthly bills added yet.',
                      style: TextStyle(
                          fontSize: 12, color: AurumColors.textSecondary)),
                )
              else
                ...widget.bills.map((bill) => Container(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AurumColors.obsidian,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: AurumColors.borderSubtle),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Wrap(
                                  spacing: 6,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    Text(bill.title,
                                        style: const TextStyle(
                                            fontSize: 14,
                                            fontWeight: FontWeight.w700)),
                                    AurumBadge(
                                      label: bill.category,
                                      color: AurumColors.textSecondary,
                                    ),
                                    if (bill.autopay)
                                      const AurumBadge(label: 'AUTOPAY'),
                                  ],
                                ),
                              ),
                              Text(
                                formatMoney(bill.amount, sym),
                                style: const TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w800,
                                  fontFeatures: [FontFeature.tabularFigures()],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            bill.dueDay > 0
                                ? 'Due day ${bill.dueDay}'
                                : 'Flexible schedule',
                            style: const TextStyle(
                                fontSize: 11, color: AurumColors.textSecondary),
                          ),
                          const SizedBox(height: 8),
                          Row(
                            children: [
                              IconButton(
                                onPressed: () =>
                                    InvoiceService.downloadBillInvoice(bill,
                                        sym, widget.user, widget.vaultName),
                                icon: const Icon(Icons.file_download_outlined,
                                    size: 17, color: AurumColors.textSecondary),
                              ),
                              ElevatedButton(
                                onPressed: () =>
                                    widget.onToggleBill(bill.id, _adjustBalance),
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: bill.paidCurrentMonth
                                      ? AurumColors.surface
                                      : AurumColors.goldMuted,
                                  foregroundColor: bill.paidCurrentMonth
                                      ? AurumColors.textSecondary
                                      : AurumColors.gold,
                                ),
                                child: Text(
                                  bill.paidCurrentMonth ? 'Paid' : 'Pay',
                                  style: const TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700),
                                ),
                              ),
                              const Spacer(),
                              IconButton(
                                onPressed: () => _openBillModal(bill),
                                icon: const Icon(Icons.edit_outlined,
                                    size: 17, color: AurumColors.textSecondary),
                              ),
                              IconButton(
                                onPressed: () => widget.onDeleteBill(bill.id),
                                icon: const Icon(Icons.delete_outline_rounded,
                                    size: 17, color: AurumColors.textMuted),
                              ),
                            ],
                          ),
                        ],
                      ),
                    )),
            ],
          ),
        ),
        ],
      ],
    );
  }

  Widget _buildCalendarCard(String sym) {
    final monthKey = widget.activeMonth.isNotEmpty
        ? widget.activeMonth
        : '${DateTime.now().year}-${DateTime.now().month.toString().padLeft(2, '0')}';
    final parts = monthKey.split('-');
    final yr = int.tryParse(parts[0]) ?? DateTime.now().year;
    final mo = parts.length > 1
        ? (int.tryParse(parts[1]) ?? DateTime.now().month)
        : DateTime.now().month;
    final daysInMonth = DateTime(yr, mo + 1, 0).day;
    final firstWeekday = DateTime(yr, mo, 1).weekday % 7; // Sun=0..Sat=6
    final flexibleBills = widget.bills.where((b) => b.dueDay <= 0).toList();

    return AurumCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Cash-Flow Calendar ($monthKey)',
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 4),
          const Text(
            'Tap any scheduled EMI or Bill chip to mark paid',
            style: TextStyle(fontSize: 11, color: AurumColors.textSecondary),
          ),
          const SizedBox(height: 12),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 7,
              mainAxisSpacing: 4,
              crossAxisSpacing: 4,
              childAspectRatio: 0.72,
            ),
            itemCount: firstWeekday + daysInMonth,
            itemBuilder: (_, idx) {
              if (idx < firstWeekday) {
                return Container(
                  decoration: BoxDecoration(
                    color: AurumColors.obsidian.withOpacity(0.4),
                    borderRadius: BorderRadius.circular(8),
                  ),
                );
              }
              final day = idx - firstWeekday + 1;
              final dayEmis = widget.emis
                  .where((e) => e.active && math.min(daysInMonth, e.dueDay) == day)
                  .toList();
              final dayBills = widget.bills
                  .where((b) => b.dueDay > 0 && math.min(daysInMonth, b.dueDay) == day)
                  .toList();
              final isSal = widget.currentSalary > 0 &&
                  math.min(daysInMonth, math.max(1, widget.salaryDay)) == day;

              return Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: AurumColors.obsidian,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(
                    color: (isSal || dayEmis.isNotEmpty || dayBills.isNotEmpty)
                        ? AurumColors.borderGold
                        : AurumColors.borderSubtle,
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '$day',
                      style: const TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          color: AurumColors.textSecondary),
                    ),
                    if (isSal)
                      Container(
                        margin: const EdgeInsets.only(top: 2),
                        padding: const EdgeInsets.symmetric(
                            horizontal: 3, vertical: 1),
                        decoration: BoxDecoration(
                          color: widget.salaryCreditedThisMonth
                              ? AurumColors.emerald.withOpacity(0.2)
                              : AurumColors.goldMuted,
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: Text(
                          widget.salaryIsFlexible ? '~Sal' : 'Sal',
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 8,
                            fontWeight: FontWeight.w700,
                            color: widget.salaryCreditedThisMonth
                                ? AurumColors.emeraldLight
                                : AurumColors.gold,
                          ),
                        ),
                      ),
                    ...dayEmis.take(2).map((e) => InkWell(
                          onTap: () =>
                              widget.onToggleEmi(e.id, _adjustBalance),
                          child: Container(
                            margin: const EdgeInsets.only(top: 2),
                            padding: const EdgeInsets.symmetric(
                                horizontal: 3, vertical: 1),
                            decoration: BoxDecoration(
                              color: e.paidCurrentMonth
                                  ? AurumColors.emerald.withOpacity(0.18)
                                  : AurumColors.goldMuted,
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: Text(
                              e.title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 8,
                                color: e.paidCurrentMonth
                                    ? AurumColors.emeraldLight
                                    : AurumColors.gold,
                              ),
                            ),
                          ),
                        )),
                    ...dayBills.take(2).map((b) => InkWell(
                          onTap: () =>
                              widget.onToggleBill(b.id, _adjustBalance),
                          child: Container(
                            margin: const EdgeInsets.only(top: 2),
                            padding: const EdgeInsets.symmetric(
                                horizontal: 3, vertical: 1),
                            decoration: BoxDecoration(
                              color: b.paidCurrentMonth
                                  ? AurumColors.emerald.withOpacity(0.18)
                                  : Colors.white.withOpacity(0.08),
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: Text(
                              b.title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 8,
                                color: b.paidCurrentMonth
                                    ? AurumColors.emeraldLight
                                    : AurumColors.textPrimary,
                              ),
                            ),
                          ),
                        )),
                  ],
                ),
              );
            },
          ),
          if (flexibleBills.isNotEmpty) ...[
            const SizedBox(height: 12),
            const Text('Flexible Bills (No Fixed Day)',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: flexibleBills
                  .map((b) => ActionChip(
                        label: Text(
                            '${b.title} · ${formatMoney(b.amount, sym)}',
                            style: const TextStyle(fontSize: 11)),
                        backgroundColor: b.paidCurrentMonth
                            ? AurumColors.emerald.withOpacity(0.15)
                            : AurumColors.obsidian,
                        onPressed: () =>
                            widget.onToggleBill(b.id, _adjustBalance),
                      ))
                  .toList(),
            ),
          ],
        ],
      ),
    );
  }
}
