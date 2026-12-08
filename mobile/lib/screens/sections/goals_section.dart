import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../services/invoice_service.dart';
import '../../theme/aurum_theme.dart';
import '../../widgets/aurum_widgets.dart';

class GoalsSection extends StatelessWidget {
  final List<SavingsGoal> goals;
  final String currencySymbol;
  final AuthUser user;
  final String? vaultName;
  final SavingsPlannerSummary? savingsPlanner;
  final Future<bool> Function(Map<String, dynamic> payload) onAddGoal;
  final Future<bool> Function(String id, Map<String, dynamic> payload) onUpdateGoal;
  final Future<bool> Function(String id, double amount, bool deductFromBalance)
      onContributeGoal;
  final Future<bool> Function(String id) onDeleteGoal;

  const GoalsSection({
    super.key,
    required this.goals,
    required this.currencySymbol,
    required this.user,
    this.vaultName,
    this.savingsPlanner,
    required this.onAddGoal,
    required this.onUpdateGoal,
    required this.onContributeGoal,
    required this.onDeleteGoal,
  });

  void _openGoalModal(BuildContext context, [SavingsGoal? existing]) {
    final titleCtrl = TextEditingController(text: existing?.title ?? '');
    final targetCtrl = TextEditingController(
        text: existing != null ? existing.targetAmount.toStringAsFixed(0) : '');
    final savedCtrl = TextEditingController(
        text: existing != null ? existing.savedAmount.toStringAsFixed(0) : '');
    final noteCtrl = TextEditingController(text: existing?.note ?? '');
    var targetDate = existing?.targetDate ?? '';
    var priority = existing?.priority ?? 'HIGH';
    var isEmergency = existing?.isEmergencyFund ?? false;
    var saving = false;

    showAurumSheet(
      context: context,
      title: existing != null ? 'Edit Savings Goal' : 'Create Savings Goal',
      subtitle: existing != null
          ? 'Update goal target, saved balance, priority, or date.'
          : 'Set a target amount and track your progress.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: titleCtrl,
              decoration: const InputDecoration(
                labelText: 'Goal Name',
                hintText: 'Emergency Fund / Bike / Family Trip',
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: targetCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(
                      labelText: 'Target ($currencySymbol)',
                      hintText: '100000',
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextField(
                    controller: savedCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(
                      labelText: 'Initial Saved ($currencySymbol)',
                      hintText: '0',
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: InkWell(
                    onTap: () async {
                      final picked = await pickAurumDate(
                          ctx,
                          targetDate.isEmpty
                              ? DateTime.now().toIso8601String()
                              : targetDate);
                      if (picked != null) setState(() => targetDate = picked);
                    },
                    child: InputDecorator(
                      decoration: const InputDecoration(
                        labelText: 'Target Date',
                        suffixIcon: Icon(Icons.calendar_today_rounded, size: 16),
                      ),
                      child: Text(
                        targetDate.isEmpty ? 'Optional' : targetDate,
                        style: const TextStyle(fontSize: 13),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    value: priority,
                    dropdownColor: AurumColors.elevated,
                    decoration: const InputDecoration(labelText: 'Priority'),
                    items: const [
                      DropdownMenuItem(value: 'HIGH', child: Text('High')),
                      DropdownMenuItem(value: 'MEDIUM', child: Text('Medium')),
                      DropdownMenuItem(value: 'LOW', child: Text('Low')),
                    ],
                    onChanged: (v) {
                      if (v != null) setState(() => priority = v);
                    },
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextField(
              controller: noteCtrl,
              decoration: const InputDecoration(
                labelText: 'Note',
                hintText: 'Optional target notes',
              ),
            ),
            const SizedBox(height: 8),
            CheckboxListTile(
              value: isEmergency,
              onChanged: (v) => setState(() => isEmergency = v ?? false),
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              title: const Text(
                'Count this goal toward Emergency Fund Runway',
                style: TextStyle(fontSize: 12),
              ),
            ),
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      final target = double.tryParse(targetCtrl.text.trim());
                      if (titleCtrl.text.trim().isEmpty ||
                          target == null ||
                          target <= 0) {
                        return;
                      }
                      setState(() => saving = true);
                      final payload = <String, dynamic>{
                        'title': titleCtrl.text.trim(),
                        'targetAmount': target,
                        'savedAmount':
                            double.tryParse(savedCtrl.text.trim()) ?? 0,
                        'targetDate': targetDate,
                        'priority': priority,
                        'isEmergencyFund': isEmergency,
                        'note': noteCtrl.text.trim(),
                      };
                      final ok = existing != null
                          ? await onUpdateGoal(existing.id, payload)
                          : await onAddGoal(payload);
                      if (ok && ctx.mounted) Navigator.of(ctx).pop();
                      if (ctx.mounted) setState(() => saving = false);
                    },
              style: ElevatedButton.styleFrom(
                backgroundColor: AurumColors.gold,
                foregroundColor: AurumColors.obsidian,
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12)),
              ),
              child: Text(
                saving
                    ? 'Saving...'
                    : existing != null
                        ? 'Update Goal'
                        : 'Create Goal',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _openContributeModal(BuildContext context, SavingsGoal goal) {
    final amtCtrl = TextEditingController();
    var deduct = true;
    var saving = false;

    showAurumSheet(
      context: context,
      title: 'Add Savings — ${goal.title}',
      subtitle: 'Allocate funds toward this savings goal.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: amtCtrl,
              keyboardType:
                  const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(
                labelText: 'Contribution Amount ($currencySymbol)',
                hintText: '5000',
              ),
            ),
            const SizedBox(height: 10),
            CheckboxListTile(
              value: deduct,
              onChanged: (v) => setState(() => deduct = v ?? true),
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              title: const Text(
                'Transfer from Current Bank Balance',
                style: TextStyle(fontSize: 12),
              ),
            ),
            const SizedBox(height: 14),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      final amt = double.tryParse(amtCtrl.text.trim());
                      if (amt == null || amt <= 0) return;
                      setState(() => saving = true);
                      final ok = await onContributeGoal(goal.id, amt, deduct);
                      if (ok && ctx.mounted) Navigator.of(ctx).pop();
                      if (ctx.mounted) setState(() => saving = false);
                    },
              style: ElevatedButton.styleFrom(
                backgroundColor: AurumColors.gold,
                foregroundColor: AurumColors.obsidian,
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12)),
              ),
              child: Text(
                saving ? 'Depositing...' : 'Deposit to Goal',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final totalSaved = goals.fold<double>(0, (s, g) => s + g.savedAmount);
    final totalTarget = goals.fold<double>(0, (s, g) => s + g.targetAmount);
    final plannerById = {
      for (final g in (savingsPlanner?.goals ?? <GoalPlannerItem>[])) g.id: g,
    };

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AurumCard(
          child: Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: AurumColors.goldMuted,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AurumColors.borderGold),
                ),
                child: const Icon(Icons.savings_rounded, color: AurumColors.gold),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Savings Goals Vault',
                        style: TextStyle(
                            fontSize: 16, fontWeight: FontWeight.w700)),
                    Text(
                      'Saved: ${formatMoney(totalSaved, currencySymbol)} of ${formatMoney(totalTarget, currencySymbol)}',
                      style: const TextStyle(
                          fontSize: 12, color: AurumColors.textSecondary),
                    ),
                  ],
                ),
              ),
              ElevatedButton.icon(
                onPressed: () => _openGoalModal(context),
                icon: const Icon(Icons.add_rounded, size: 16),
                label: const Text('New Goal',
                    style:
                        TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AurumColors.gold,
                  foregroundColor: AurumColors.obsidian,
                ),
              ),
            ],
          ),
        ),
        if (savingsPlanner != null) ...[
          const SizedBox(height: 12),
          AurumCard(
            borderColor: AurumColors.borderGold,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Row(
                      children: [
                        Icon(Icons.verified_user_outlined,
                            size: 16, color: AurumColors.gold),
                        SizedBox(width: 6),
                        Text('Emergency Fund Tracker',
                            style: TextStyle(
                                fontSize: 14, fontWeight: FontWeight.w700)),
                      ],
                    ),
                    AurumBadge(
                      label:
                          '${savingsPlanner!.liquidCoverageMonths} / ${savingsPlanner!.recommendedEmergencyMonths} mo',
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  'Safety net: ${formatMoney(savingsPlanner!.totalLiquidSafetyNet, currencySymbol)} vs target ${formatMoney(savingsPlanner!.emergencyTargetAmount, currencySymbol)}',
                  style: const TextStyle(
                      fontSize: 12, color: AurumColors.textSecondary),
                ),
                const SizedBox(height: 8),
                AurumProgressBar(
                  percent: (savingsPlanner!.totalLiquidSafetyNet /
                          (savingsPlanner!.emergencyTargetAmount > 0
                              ? savingsPlanner!.emergencyTargetAmount
                              : 1)) *
                      100,
                ),
                const SizedBox(height: 6),
                Text(
                  'Monthly essential baseline: ${formatMoney(savingsPlanner!.essentialMonthlyNeed, currencySymbol)}/mo',
                  style: const TextStyle(
                      fontSize: 11, color: AurumColors.textMuted),
                ),
              ],
            ),
          ),
          if (savingsPlanner!.recommendations.isNotEmpty) ...[
            const SizedBox(height: 12),
            AurumCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Row(
                        children: [
                          Icon(Icons.lightbulb_outline_rounded,
                              size: 16, color: AurumColors.gold),
                          SizedBox(width: 6),
                          Text('Smart Savings Recommendations',
                              style: TextStyle(
                                  fontSize: 14, fontWeight: FontWeight.w700)),
                        ],
                      ),
                      Text(
                        'Surplus: ${formatMoney(savingsPlanner!.monthlySurplus, currencySymbol)}',
                        style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: AurumColors.gold),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  ...savingsPlanner!.recommendations.take(4).map((rec) =>
                      Container(
                        margin: const EdgeInsets.only(bottom: 8),
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: AurumColors.obsidian,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: AurumColors.borderSubtle),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(rec.title,
                                style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700)),
                            const SizedBox(height: 3),
                            Text(rec.detail,
                                style: const TextStyle(
                                    fontSize: 11,
                                    color: AurumColors.textSecondary)),
                          ],
                        ),
                      )),
                ],
              ),
            ),
          ],
        ],
        const SizedBox(height: 12),
        if (goals.isEmpty)
          const AurumCard(
            child: Padding(
              padding: EdgeInsets.symmetric(vertical: 24),
              child: Column(
                children: [
                  Icon(Icons.track_changes_rounded,
                      size: 32, color: AurumColors.gold),
                  SizedBox(height: 8),
                  Text('No savings goals yet',
                      style: TextStyle(fontWeight: FontWeight.w600)),
                  SizedBox(height: 4),
                  Text(
                    'Create targets for Emergency Fund, Vehicle, Travel, or Home.',
                    style: TextStyle(
                        fontSize: 12, color: AurumColors.textSecondary),
                  ),
                ],
              ),
            ),
          )
        else
          ...goals.map((goal) {
            final pct = ((goal.savedAmount /
                        (goal.targetAmount > 0 ? goal.targetAmount : 1)) *
                    100)
                .clamp(0.0, 100.0);
            final remaining =
                (goal.targetAmount - goal.savedAmount).clamp(0.0, double.infinity);
            final isCompleted = goal.savedAmount >= goal.targetAmount;
            final plan = plannerById[goal.id];

            return Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: AurumCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        AurumBadge(label: '${goal.priority} PRIORITY'),
                        if (isCompleted) ...[
                          const SizedBox(width: 6),
                          const AurumBadge(
                            label: 'COMPLETED',
                            color: AurumColors.obsidian,
                            bgColor: AurumColors.gold,
                          ),
                        ],
                        const Spacer(),
                        IconButton(
                          icon: const Icon(Icons.edit_outlined, size: 17),
                          color: AurumColors.textSecondary,
                          onPressed: () => _openGoalModal(context, goal),
                        ),
                        IconButton(
                          icon: const Icon(Icons.delete_outline_rounded,
                              size: 17),
                          color: AurumColors.textMuted,
                          onPressed: () => onDeleteGoal(goal.id),
                        ),
                      ],
                    ),
                    Text(goal.title,
                        style: const TextStyle(
                            fontSize: 16, fontWeight: FontWeight.w700)),
                    if (goal.note.isNotEmpty) ...[
                      const SizedBox(height: 3),
                      Text(goal.note,
                          style: const TextStyle(
                              fontSize: 12, color: AurumColors.textSecondary)),
                    ],
                    const SizedBox(height: 10),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          formatMoney(goal.savedAmount, currencySymbol),
                          style: const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                            color: AurumColors.gold,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                        Text(
                          'Target: ${formatMoney(goal.targetAmount, currencySymbol)}',
                          style: const TextStyle(
                            fontSize: 12,
                            color: AurumColors.textSecondary,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    AurumProgressBar(percent: pct),
                    if (plan != null && !isCompleted) ...[
                      const SizedBox(height: 10),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: AurumColors.obsidian,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: AurumColors.borderSubtle),
                        ),
                        child: Column(
                          children: [
                            _PlanRow(
                              'Est. Completion',
                              plan.predictedCompletionMonth != null
                                  ? '${plan.predictedCompletionMonth} (${plan.predictedMonthsAtCurrentPace} mo)'
                                  : 'Needs positive surplus',
                              AurumColors.goldSoft,
                            ),
                            if (plan.requiredMonthlyContribution != null)
                              _PlanRow(
                                'Needed / month',
                                '${formatMoney(plan.requiredMonthlyContribution!, currencySymbol)}/mo',
                                AurumColors.textPrimary,
                              ),
                            if (plan.recommendedMonthlyAllocation > 0)
                              _PlanRow(
                                'Suggested pace',
                                '${formatMoney(plan.recommendedMonthlyAllocation, currencySymbol)}/mo',
                                AurumColors.gold,
                              ),
                          ],
                        ),
                      ),
                    ],
                    const SizedBox(height: 10),
                    Text(
                      '${pct.round()}% · ${isCompleted ? 'Goal achieved' : '${formatMoney(remaining, currencySymbol)} to go'}${goal.targetDate.isNotEmpty ? ' · ${goal.targetDate}' : ''}',
                      style: const TextStyle(
                          fontSize: 11, color: AurumColors.textSecondary),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        OutlinedButton.icon(
                          onPressed: () => InvoiceService.downloadGoalInvoice(
                              goal, currencySymbol, user, vaultName),
                          icon: const Icon(Icons.file_download_outlined,
                              size: 15),
                          label: const Text('Invoice',
                              style: TextStyle(fontSize: 12)),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: AurumColors.textPrimary,
                            side: const BorderSide(
                                color: AurumColors.borderSubtle),
                          ),
                        ),
                        const SizedBox(width: 8),
                        ElevatedButton(
                          onPressed: () => _openContributeModal(context, goal),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AurumColors.goldMuted,
                            foregroundColor: AurumColors.gold,
                            side: const BorderSide(
                                color: AurumColors.borderGold),
                          ),
                          child: const Text('+ Add Money',
                              style: TextStyle(
                                  fontSize: 12, fontWeight: FontWeight.w700)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          }),
      ],
    );
  }
}

class _PlanRow extends StatelessWidget {
  final String label;
  final String value;
  final Color valueColor;

  const _PlanRow(this.label, this.value, this.valueColor);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label,
              style: const TextStyle(
                  fontSize: 11, color: AurumColors.textSecondary)),
          Text(value,
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: valueColor,
                fontFeatures: const [FontFeature.tabularFigures()],
              )),
        ],
      ),
    );
  }
}
