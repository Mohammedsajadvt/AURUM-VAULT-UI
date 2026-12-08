import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../services/invoice_service.dart';
import '../../theme/aurum_theme.dart';
import '../../widgets/aurum_widgets.dart';

class DebtHomeSection extends StatefulWidget {
  final List<Debt> debts;
  final List<HomeAllowance> homeAllowances;
  final String currencySymbol;
  final String activeMonth;
  final AuthUser user;
  final String? vaultName;
  final Future<bool> Function(Map<String, dynamic> payload) onAddDebt;
  final Future<bool> Function(String id, Map<String, dynamic> payload) onUpdateDebt;
  final Future<bool> Function(String id, double amount, bool adjustBalance) onRepayDebt;
  final Future<bool> Function(String id) onDeleteDebt;
  final Future<bool> Function(Map<String, dynamic> payload) onAddAllowance;
  final Future<bool> Function(String id, Map<String, dynamic> payload) onUpdateAllowance;
  final Future<bool> Function(String id, bool adjustBalance) onToggleAllowance;
  final Future<bool> Function(String id) onDeleteAllowance;

  const DebtHomeSection({
    super.key,
    required this.debts,
    required this.homeAllowances,
    required this.currencySymbol,
    required this.activeMonth,
    required this.user,
    this.vaultName,
    required this.onAddDebt,
    required this.onUpdateDebt,
    required this.onRepayDebt,
    required this.onDeleteDebt,
    required this.onAddAllowance,
    required this.onUpdateAllowance,
    required this.onToggleAllowance,
    required this.onDeleteAllowance,
  });

  @override
  State<DebtHomeSection> createState() => _DebtHomeSectionState();
}

class _DebtHomeSectionState extends State<DebtHomeSection> {
  bool _adjustBalance = true;

  String _formatFreqBadge(HomeAllowance item) {
    switch (item.frequency) {
      case 'BI_MONTHLY':
        return 'EVERY 2 MONTHS';
      case 'EVERY_3_MONTHS':
        return 'EVERY 3 MONTHS';
      case 'CUSTOM':
        return 'EVERY ${item.intervalMonths > 0 ? item.intervalMonths : 2} MONTHS';
      case 'ONE_TIME':
        return 'ONE-TIME';
      default:
        return 'MONTHLY';
    }
  }

  List<String> _previewMonths(String startMonth, String freq, int interval) {
    final parts = startMonth.split('-');
    if (parts.length != 2) return [];
    final y = int.tryParse(parts[0]) ?? DateTime.now().year;
    final m = int.tryParse(parts[1]) ?? DateTime.now().month;
    String fmt(DateTime d) => DateFormat('MMM yyyy').format(d);
    if (freq == 'ONE_TIME') return [fmt(DateTime(y, m, 1))];
    final step = freq == 'BI_MONTHLY'
        ? 2
        : freq == 'EVERY_3_MONTHS'
            ? 3
            : freq == 'CUSTOM'
                ? math.max(1, interval)
                : 1;
    return List.generate(
        4, (i) => fmt(DateTime(y, m + i * step, 1)));
  }

  void _openDebtModal([Debt? existing]) {
    var direction = existing?.direction ?? 'OWED';
    final entityCtrl =
        TextEditingController(text: existing?.personOrEntity ?? '');
    final totalCtrl = TextEditingController(
        text: existing != null ? existing.totalAmount.toStringAsFixed(0) : '');
    final paidCtrl = TextEditingController(
        text: existing != null ? existing.paidAmount.toStringAsFixed(0) : '');
    final noteCtrl = TextEditingController(text: existing?.note ?? '');
    var dueDate = existing?.dueDate ?? '';
    var saving = false;

    showAurumSheet(
      context: context,
      title: existing != null ? 'Edit Debt / Receivable' : 'Add Debt / Receivable',
      subtitle: 'Track money you owe or money lent to someone.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: ChoiceChip(
                    label: const Center(child: Text('I Owe Someone')),
                    selected: direction == 'OWED',
                    selectedColor: AurumColors.gold,
                    labelStyle: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: direction == 'OWED'
                          ? AurumColors.obsidian
                          : AurumColors.textPrimary,
                    ),
                    onSelected: (_) => setModalState(() => direction = 'OWED'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: ChoiceChip(
                    label: const Center(child: Text('Someone Owes Me')),
                    selected: direction == 'LENT',
                    selectedColor: AurumColors.gold,
                    labelStyle: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: direction == 'LENT'
                          ? AurumColors.obsidian
                          : AurumColors.textPrimary,
                    ),
                    onSelected: (_) => setModalState(() => direction = 'LENT'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextField(
              controller: entityCtrl,
              decoration: const InputDecoration(
                  labelText: 'Person / Card / Entity',
                  hintText: 'Credit Card / Friend Name'),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: totalCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(
                        labelText: 'Total (${widget.currencySymbol})',
                        hintText: '10000'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    controller: paidCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(
                        labelText: 'Paid (${widget.currencySymbol})',
                        hintText: '0'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            InkWell(
              onTap: () async {
                final picked = await pickAurumDate(
                    ctx,
                    dueDate.isEmpty
                        ? DateTime.now().toIso8601String()
                        : dueDate);
                if (picked != null) setModalState(() => dueDate = picked);
              },
              child: InputDecorator(
                decoration: const InputDecoration(
                  labelText: 'Target Due Date',
                  suffixIcon: Icon(Icons.calendar_today_rounded, size: 16),
                ),
                child: Text(dueDate.isEmpty ? 'Optional' : dueDate,
                    style: const TextStyle(fontSize: 13)),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: noteCtrl,
              decoration: const InputDecoration(
                  labelText: 'Note', hintText: 'Repayment plan or context'),
            ),
            const SizedBox(height: 14),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      final total = double.tryParse(totalCtrl.text.trim());
                      if (entityCtrl.text.trim().isEmpty || total == null) return;
                      setModalState(() => saving = true);
                      final payload = {
                        'personOrEntity': entityCtrl.text.trim(),
                        'direction': direction,
                        'totalAmount': total,
                        'paidAmount':
                            double.tryParse(paidCtrl.text.trim()) ?? 0,
                        'dueDate': dueDate,
                        'note': noteCtrl.text.trim(),
                      };
                      final ok = existing != null
                          ? await widget.onUpdateDebt(existing.id, payload)
                          : await widget.onAddDebt(payload);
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
                        ? 'Update Debt'
                        : 'Save Debt',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _openRepayModal(Debt debt) {
    final rem = (debt.totalAmount - debt.paidAmount).clamp(0.0, double.infinity);
    final amtCtrl = TextEditingController(text: rem.toStringAsFixed(0));
    var saving = false;

    showAurumSheet(
      context: context,
      title: 'Log Payment — ${debt.personOrEntity}',
      subtitle: 'Record a partial or full settlement.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: amtCtrl,
              keyboardType:
                  const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(
                labelText: 'Payment Amount (${widget.currencySymbol})',
              ),
            ),
            const SizedBox(height: 14),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      final amt = double.tryParse(amtCtrl.text.trim());
                      if (amt == null || amt <= 0) return;
                      setModalState(() => saving = true);
                      final ok = await widget.onRepayDebt(
                          debt.id, amt, _adjustBalance);
                      if (ok && ctx.mounted) Navigator.of(ctx).pop();
                      if (ctx.mounted) setModalState(() => saving = false);
                    },
              style: ElevatedButton.styleFrom(
                backgroundColor: AurumColors.gold,
                foregroundColor: AurumColors.obsidian,
                padding: const EdgeInsets.symmetric(vertical: 14),
              ),
              child: Text(saving ? 'Recording...' : 'Confirm Payment',
                  style: const TextStyle(fontWeight: FontWeight.w700)),
            ),
          ],
        ),
      ),
    );
  }

  void _openAllowanceModal([HomeAllowance? existing]) {
    final recipientCtrl =
        TextEditingController(text: existing?.recipient ?? '');
    final amtCtrl = TextEditingController(
        text: existing != null ? existing.amount.toStringAsFixed(0) : '');
    final intervalCtrl = TextEditingController(
        text: (existing?.intervalMonths ?? 2).toString());
    final noteCtrl = TextEditingController(text: existing?.note ?? '');
    var frequency = existing?.frequency ?? 'MONTHLY';
    var startMonth =
        existing?.month.isNotEmpty == true ? existing!.month : widget.activeMonth;
    var saving = false;

    showAurumSheet(
      context: context,
      title: existing != null ? 'Edit Home Allowance' : 'Add Home Allowance',
      subtitle: 'Schedule monthly, alternate-month, or custom-interval support.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final interval = frequency == 'BI_MONTHLY'
              ? 2
              : frequency == 'EVERY_3_MONTHS'
                  ? 3
                  : frequency == 'CUSTOM'
                      ? math.max(1, int.tryParse(intervalCtrl.text) ?? 2)
                      : 1;
          final preview = _previewMonths(startMonth, frequency, interval);

          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                controller: recipientCtrl,
                decoration: const InputDecoration(
                    labelText: 'Recipient / Purpose',
                    hintText: 'Mom / Parents Support / Groceries'),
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
                          hintText: '6000'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: InkWell(
                      onTap: () async {
                        final picked = await pickAurumMonth(ctx, startMonth);
                        if (picked != null) {
                          setModalState(() => startMonth = picked);
                        }
                      },
                      child: InputDecorator(
                        decoration: const InputDecoration(labelText: 'Start Month'),
                        child: Text(startMonth,
                            style: const TextStyle(fontSize: 13)),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                value: frequency,
                dropdownColor: AurumColors.elevated,
                decoration: const InputDecoration(labelText: 'Frequency'),
                items: const [
                  DropdownMenuItem(
                      value: 'MONTHLY', child: Text('Recurring Monthly')),
                  DropdownMenuItem(
                      value: 'BI_MONTHLY', child: Text('Every 2 Months')),
                  DropdownMenuItem(
                      value: 'EVERY_3_MONTHS', child: Text('Every 3 Months')),
                  DropdownMenuItem(
                      value: 'CUSTOM', child: Text('Custom Interval')),
                  DropdownMenuItem(
                      value: 'ONE_TIME', child: Text('This Month Only')),
                ],
                onChanged: (v) {
                  if (v != null) setModalState(() => frequency = v);
                },
              ),
              if (frequency == 'CUSTOM') ...[
                const SizedBox(height: 10),
                TextField(
                  controller: intervalCtrl,
                  onChanged: (_) => setModalState(() {}),
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                      labelText: 'Repeat Every (Months)'),
                ),
              ],
              if (preview.isNotEmpty) ...[
                const SizedBox(height: 10),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: AurumColors.goldMuted,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: AurumColors.borderGold),
                  ),
                  child: Text(
                    'Active Schedule: ${preview.join(' · ')}${frequency != 'ONE_TIME' ? ' ...' : ''}',
                    style: const TextStyle(
                        fontSize: 11, color: AurumColors.goldSoft),
                  ),
                ),
              ],
              const SizedBox(height: 10),
              TextField(
                controller: noteCtrl,
                decoration: const InputDecoration(
                    labelText: 'Note', hintText: 'Family support details'),
              ),
              const SizedBox(height: 14),
              ElevatedButton(
                onPressed: saving
                    ? null
                    : () async {
                        final amt = double.tryParse(amtCtrl.text.trim());
                        if (recipientCtrl.text.trim().isEmpty || amt == null) {
                          return;
                        }
                        setModalState(() => saving = true);
                        final payload = {
                          'recipient': recipientCtrl.text.trim(),
                          'amount': amt,
                          'frequency': frequency,
                          'intervalMonths': interval,
                          'month': startMonth,
                          'note': noteCtrl.text.trim(),
                        };
                        final ok = existing != null
                            ? await widget.onUpdateAllowance(
                                existing.id, payload)
                            : await widget.onAddAllowance(payload);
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
                          ? 'Update Support'
                          : 'Save Support',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final sym = widget.currencySymbol;
    final totalOwed = widget.debts
        .where((d) => d.direction == 'OWED' && d.status == 'ACTIVE')
        .fold<double>(0, (s, d) => s + math.max(0, d.totalAmount - d.paidAmount));
    final totalLent = widget.debts
        .where((d) => d.direction == 'LENT' && d.status == 'ACTIVE')
        .fold<double>(0, (s, d) => s + math.max(0, d.totalAmount - d.paidAmount));
    final totalAllowance =
        widget.homeAllowances.fold<double>(0, (s, h) => s + h.amount);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                spacing: 14,
                runSpacing: 6,
                children: [
                  Text('You Owe: ${formatMoney(totalOwed, sym)}',
                      style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: AurumColors.gold)),
                  Text('Owed to You: ${formatMoney(totalLent, sym)}',
                      style: const TextStyle(
                          fontSize: 12, fontWeight: FontWeight.w700)),
                  Text('Home: ${formatMoney(totalAllowance, sym)}',
                      style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: AurumColors.gold)),
                ],
              ),
              CheckboxListTile(
                value: _adjustBalance,
                onChanged: (v) => setState(() => _adjustBalance = v ?? true),
                contentPadding: EdgeInsets.zero,
                controlAffinity: ListTileControlAffinity.leading,
                title: const Text('Sync payments with Bank Balance',
                    style: TextStyle(fontSize: 12)),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // Home Allowance
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Home Allowance (Family Support)',
                            style: TextStyle(
                                fontSize: 15, fontWeight: FontWeight.w700)),
                        Text('Monthly or custom-interval family help',
                            style: TextStyle(
                                fontSize: 11,
                                color: AurumColors.textSecondary)),
                      ],
                    ),
                  ),
                  ElevatedButton.icon(
                    onPressed: () => _openAllowanceModal(),
                    icon: const Icon(Icons.add_rounded, size: 15),
                    label: const Text('Add',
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
              if (widget.homeAllowances.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Text('No home allowance scheduled for this month.',
                      style: TextStyle(
                          fontSize: 12, color: AurumColors.textSecondary)),
                )
              else
                ...widget.homeAllowances.map((item) => Container(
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
                                    Text(item.recipient,
                                        style: const TextStyle(
                                            fontSize: 14,
                                            fontWeight: FontWeight.w700)),
                                    AurumBadge(label: _formatFreqBadge(item)),
                                  ],
                                ),
                              ),
                              Text(
                                formatMoney(item.amount, sym),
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
                            'Starts ${item.month}${item.note.isNotEmpty ? ' · ${item.note}' : ''}',
                            style: const TextStyle(
                                fontSize: 11, color: AurumColors.textSecondary),
                          ),
                          const SizedBox(height: 8),
                          Row(
                            children: [
                              ElevatedButton(
                                onPressed: () => widget.onToggleAllowance(
                                    item.id, _adjustBalance),
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: item.sentThisMonth
                                      ? AurumColors.surface
                                      : AurumColors.goldMuted,
                                  foregroundColor: item.sentThisMonth
                                      ? AurumColors.textSecondary
                                      : AurumColors.gold,
                                ),
                                child: Text(
                                    item.sentThisMonth ? 'Sent' : 'Mark Sent',
                                    style: const TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w700)),
                              ),
                              IconButton(
                                onPressed: () =>
                                    InvoiceService.downloadAllowanceInvoice(
                                        item,
                                        widget.activeMonth,
                                        sym,
                                        widget.user,
                                        widget.vaultName),
                                icon: const Icon(Icons.file_download_outlined,
                                    size: 17, color: AurumColors.textSecondary),
                              ),
                              const Spacer(),
                              IconButton(
                                onPressed: () => _openAllowanceModal(item),
                                icon: const Icon(Icons.edit_outlined,
                                    size: 17, color: AurumColors.textSecondary),
                              ),
                              IconButton(
                                onPressed: () =>
                                    widget.onDeleteAllowance(item.id),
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
        const SizedBox(height: 14),

        // Debt Tracking
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Current Debt Tracking',
                            style: TextStyle(
                                fontSize: 15, fontWeight: FontWeight.w700)),
                        Text('Credit cards, borrowings & money lent',
                            style: TextStyle(
                                fontSize: 11,
                                color: AurumColors.textSecondary)),
                      ],
                    ),
                  ),
                  ElevatedButton.icon(
                    onPressed: () => _openDebtModal(),
                    icon: const Icon(Icons.add_rounded, size: 15),
                    label: const Text('Add Debt',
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
              if (widget.debts.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Text('Debt-free! No active debts or receivables tracked.',
                      style: TextStyle(
                          fontSize: 12, color: AurumColors.textSecondary)),
                )
              else
                ...widget.debts.map((debt) {
                  final rem = math.max(0.0, debt.totalAmount - debt.paidAmount);
                  final pct = ((debt.paidAmount /
                              math.max(1.0, debt.totalAmount)) *
                          100)
                      .clamp(0.0, 100.0);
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
                              child: Wrap(
                                spacing: 6,
                                runSpacing: 4,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  Text(debt.personOrEntity,
                                      style: const TextStyle(
                                          fontSize: 14,
                                          fontWeight: FontWeight.w700)),
                                  AurumBadge(
                                    label: debt.direction == 'OWED'
                                        ? 'I OWE'
                                        : 'OWED TO ME',
                                    color: debt.direction == 'OWED'
                                        ? AurumColors.gold
                                        : AurumColors.textPrimary,
                                  ),
                                  if (debt.status == 'SETTLED')
                                    const AurumBadge(
                                      label: 'COMPLETED',
                                      color: AurumColors.obsidian,
                                      bgColor: AurumColors.gold,
                                    ),
                                ],
                              ),
                            ),
                            Text(
                              debt.status == 'SETTLED'
                                  ? 'Settled'
                                  : '${formatMoney(rem, sym)} left',
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w800,
                                color: AurumColors.gold,
                                fontFeatures: [FontFeature.tabularFigures()],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(
                          '${debt.dueDate.isNotEmpty ? 'Target ${debt.dueDate}' : 'Flexible'} · Paid ${formatMoney(debt.paidAmount, sym)} / ${formatMoney(debt.totalAmount, sym)} (${pct.round()}%)',
                          style: const TextStyle(
                              fontSize: 11, color: AurumColors.textSecondary),
                        ),
                        const SizedBox(height: 8),
                        AurumProgressBar(percent: pct, height: 6),
                        const SizedBox(height: 8),
                        Row(
                          children: [
                            OutlinedButton.icon(
                              onPressed: () => InvoiceService.downloadDebtInvoice(
                                  debt, sym, widget.user, widget.vaultName),
                              icon: const Icon(Icons.file_download_outlined,
                                  size: 14),
                              label: const Text('Invoice',
                                  style: TextStyle(fontSize: 11)),
                              style: OutlinedButton.styleFrom(
                                foregroundColor: AurumColors.textPrimary,
                                side: const BorderSide(
                                    color: AurumColors.borderSubtle),
                              ),
                            ),
                            if (debt.status != 'SETTLED') ...[
                              const SizedBox(width: 6),
                              ElevatedButton(
                                onPressed: () => _openRepayModal(debt),
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: AurumColors.goldMuted,
                                  foregroundColor: AurumColors.gold,
                                ),
                                child: const Text('Log Payment',
                                    style: TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w700)),
                              ),
                            ],
                            const Spacer(),
                            IconButton(
                              onPressed: () => _openDebtModal(debt),
                              icon: const Icon(Icons.edit_outlined,
                                  size: 17, color: AurumColors.textSecondary),
                            ),
                            IconButton(
                              onPressed: () => widget.onDeleteDebt(debt.id),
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
      ],
    );
  }
}
