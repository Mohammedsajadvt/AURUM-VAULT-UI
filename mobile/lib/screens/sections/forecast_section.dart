import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../theme/aurum_theme.dart';
import '../../widgets/aurum_charts.dart';
import '../../widgets/aurum_widgets.dart';

class ForecastSection extends StatefulWidget {
  final IntelligenceData intelligence;
  final String currencySymbol;

  const ForecastSection({
    super.key,
    required this.intelligence,
    required this.currencySymbol,
  });

  @override
  State<ForecastSection> createState() => _ForecastSectionState();
}

class _ForecastSectionState extends State<ForecastSection> {
  int _horizon = 6; // 3 | 6 | 12

  @override
  Widget build(BuildContext context) {
    final f = widget.intelligence.forecasting;
    final sym = widget.currencySymbol;
    final visible = f.projections.take(_horizon).toList();
    final target = visible.isNotEmpty ? visible.last : null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (f.lowBalanceWarnings.isNotEmpty)
          ...f.lowBalanceWarnings.map((w) => Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: AurumCard(
                  borderColor: w.severity == 'CRITICAL'
                      ? AurumColors.rose.withOpacity(0.5)
                      : AurumColors.borderGold,
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(
                        Icons.warning_amber_rounded,
                        size: 18,
                        color: w.severity == 'CRITICAL'
                            ? AurumColors.roseLight
                            : AurumColors.gold,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(w.title,
                                style: const TextStyle(
                                    fontSize: 13, fontWeight: FontWeight.w700)),
                            const SizedBox(height: 3),
                            Text(w.detail,
                                style: const TextStyle(
                                    fontSize: 12,
                                    color: AurumColors.textSecondary)),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ))
        else
          AurumCard(
            borderColor: AurumColors.emerald.withOpacity(0.35),
            child: const Row(
              children: [
                Icon(Icons.check_circle_outline_rounded,
                    size: 18, color: AurumColors.emeraldLight),
                SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Healthy liquidity forecast: your current balance covers upcoming EMI, bill, and allowance deductions.',
                    style: TextStyle(
                        fontSize: 12, color: AurumColors.emeraldLight),
                  ),
                ),
              ],
            ),
          ),
        const SizedBox(height: 12),

        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 1.85,
          children: [
            _ForecastKpi(
              'End-of-Month',
              formatMoney(f.endOfCurrentMonthBalance, sym),
              f.salaryCreditedThisMonth
                  ? 'After ${formatMoney(f.totalUpcomingDeductions, sym)} dues'
                  : 'Incl. +${formatMoney(f.expectedSalaryIncoming, sym)} salary',
            ),
            _ForecastKpi(
              'Next Month Bal',
              formatMoney(f.nextMonthBalance, sym),
              'After next salary cycle',
              borderColor: AurumColors.borderGold,
            ),
            _ForecastKpi(
              'Monthly Savings',
              formatMoney(f.expectedMonthlySavings, sym),
              'Avg exp: ${formatMoney(f.avgMonthlyExpense, sym)}',
            ),
            _ForecastKpi(
              '$_horizon-Mo Projected',
              formatMoney(target?.projectedBalance ?? 0, sym),
              'Net worth: ${formatMoney(target?.projectedNetWorth ?? 0, sym)}',
            ),
          ],
        ),
        const SizedBox(height: 12),

        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text('$_horizon-Month Cash Projection',
                        style: const TextStyle(
                            fontSize: 14, fontWeight: FontWeight.w700)),
                  ),
                  Row(
                    children: [3, 6, 12].map((h) {
                      final active = _horizon == h;
                      return Padding(
                        padding: const EdgeInsets.only(left: 4),
                        child: ChoiceChip(
                          label: Text('${h}M'),
                          selected: active,
                          selectedColor: AurumColors.gold,
                          labelStyle: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: active
                                ? AurumColors.obsidian
                                : AurumColors.textPrimary,
                          ),
                          onSelected: (_) => setState(() => _horizon = h),
                        ),
                      );
                    }).toList(),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TrendAreaChart(
                points: visible
                    .map((p) => ChartPoint(
                          label: p.month,
                          value: p.projectedBalance,
                          sublabel:
                              'Savings ${formatMoney(p.projectedSavings, sym)}',
                        ))
                    .toList(),
                currencySymbol: sym,
              ),
              const SizedBox(height: 12),
              ...visible.map((p) => Container(
                    margin: const EdgeInsets.only(bottom: 6),
                    padding: const EdgeInsets.symmetric(
                        horizontal: 10, vertical: 8),
                    decoration: BoxDecoration(
                      color: AurumColors.obsidian,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(p.month,
                                  style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700)),
                              if (p.notes.isNotEmpty)
                                Text(p.notes,
                                    style: const TextStyle(
                                        fontSize: 10, color: AurumColors.gold)),
                            ],
                          ),
                        ),
                        Text(
                          'EMI ${formatMoney(p.activeEmiOutflow, sym)} · ',
                          style: const TextStyle(
                              fontSize: 11, color: AurumColors.textMuted),
                        ),
                        Text(
                          formatMoney(p.projectedBalance, sym),
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: AurumColors.gold,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                      ],
                    ),
                  )),
            ],
          ),
        ),
        const SizedBox(height: 12),

        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Upcoming EMI & Bill Deductions',
                      style:
                          TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                  Text(formatMoney(f.totalUpcomingDeductions, sym),
                      style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                          color: AurumColors.gold)),
                ],
              ),
              const SizedBox(height: 10),
              if (f.upcomingDeductions.isEmpty)
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AurumColors.emerald.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    'All scheduled EMIs, bills, and home allowances for ${widget.intelligence.month} are cleared.',
                    style: const TextStyle(
                        fontSize: 12, color: AurumColors.emeraldLight),
                  ),
                )
              else
                ...f.upcomingDeductions.map((item) => Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.symmetric(
                          horizontal: 12, vertical: 10),
                      decoration: BoxDecoration(
                        color: AurumColors.obsidian,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AurumColors.borderSubtle),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Wrap(
                                  spacing: 6,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    AurumBadge(label: item.type),
                                    Text(item.title,
                                        style: const TextStyle(
                                            fontSize: 13,
                                            fontWeight: FontWeight.w600)),
                                    if (item.phase == 'PRE_SALARY')
                                      const AurumBadge(
                                        label: 'Before Salary',
                                        color: AurumColors.textPrimary,
                                      ),
                                  ],
                                ),
                                const SizedBox(height: 3),
                                Text(
                                  item.dueDay != null && item.dueDay! > 0
                                      ? 'Fixed Day ${item.dueDay}'
                                      : 'Flexible (no fixed date)',
                                  style: const TextStyle(
                                      fontSize: 11,
                                      color: AurumColors.textMuted),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            formatMoney(item.amount, sym),
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              fontFeatures: [FontFeature.tabularFigures()],
                            ),
                          ),
                        ],
                      ),
                    )),
            ],
          ),
        ),
      ],
    );
  }
}

class _ForecastKpi extends StatelessWidget {
  final String label;
  final String value;
  final String sub;
  final Color? borderColor;

  const _ForecastKpi(this.label, this.value, this.sub, {this.borderColor});

  @override
  Widget build(BuildContext context) {
    return AurumCard(
      padding: const EdgeInsets.all(12),
      borderColor: borderColor,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(label,
              style: const TextStyle(
                  fontSize: 10, color: AurumColors.textSecondary)),
          const SizedBox(height: 4),
          Text(value,
              style: const TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.w800,
                fontFeatures: [FontFeature.tabularFigures()],
              )),
          const SizedBox(height: 2),
          Text(sub,
              overflow: TextOverflow.ellipsis,
              style:
                  const TextStyle(fontSize: 10, color: AurumColors.textMuted)),
        ],
      ),
    );
  }
}
