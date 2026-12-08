import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../theme/aurum_theme.dart';
import '../../widgets/aurum_charts.dart';
import '../../widgets/aurum_widgets.dart';

class AnalyticsSection extends StatefulWidget {
  final IntelligenceData intelligence;
  final String currencySymbol;

  const AnalyticsSection({
    super.key,
    required this.intelligence,
    required this.currencySymbol,
  });

  @override
  State<AnalyticsSection> createState() => _AnalyticsSectionState();
}

class _AnalyticsSectionState extends State<AnalyticsSection> {
  String _period = 'weekly'; // daily | weekly | monthly

  @override
  Widget build(BuildContext context) {
    final a = widget.intelligence.analytics;
    final sym = widget.currencySymbol;
    final momUp = a.momChangePercent > 0;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 1.9,
          children: [
            _Kpi('This Month Expenses', formatMoney(a.totalThisMonth, sym),
                '6-mo avg: ${formatMoney(a.monthlyAverageTotal, sym)}'),
            _Kpi(
              'vs Previous Month',
              '${a.momChangePercent >= 0 ? '+' : ''}${a.momChangePercent}%',
              'Prev: ${formatMoney(a.totalPrevMonth, sym)}',
              valueColor:
                  momUp ? AurumColors.roseLight : AurumColors.emeraldLight,
            ),
            _Kpi('Average Daily Spend', formatMoney(a.avgDailySpend, sym),
                '${a.dailyReport.length} active spend day(s)'),
            _Kpi(
              'Spending Anomalies',
              '${a.anomalies.length}',
              a.anomalies.isNotEmpty
                  ? 'Spikes flagged below'
                  : 'No abnormal spikes',
            ),
          ],
        ),
        const SizedBox(height: 12),
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Spending Reports & Trends',
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
              const SizedBox(height: 2),
              const Text('Switch between daily, weekly, and 6-month trend views',
                  style: TextStyle(
                      fontSize: 11, color: AurumColors.textSecondary)),
              const SizedBox(height: 10),
              Row(
                children: ['daily', 'weekly', 'monthly'].map((tab) {
                  final active = _period == tab;
                  return Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: Text(tab[0].toUpperCase() + tab.substring(1)),
                      selected: active,
                      selectedColor: AurumColors.gold,
                      labelStyle: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: active
                            ? AurumColors.obsidian
                            : AurumColors.textPrimary,
                      ),
                      onSelected: (_) => setState(() => _period = tab),
                    ),
                  );
                }).toList(),
              ),
              const SizedBox(height: 12),
              if (_period == 'daily')
                BarComparisonChart(
                  bars: a.dailyReport
                      .map((d) => BarItem(
                            label: d.day.toString(),
                            value: d.amount,
                            note: '${d.count} tx',
                          ))
                      .toList(),
                  currencySymbol: sym,
                  emptyText: 'No daily expenses recorded in this month',
                )
              else if (_period == 'weekly')
                BarComparisonChart(
                  bars: a.weeklyReport
                      .map((w) {
                        final parts = w.label.split(' ');
                        final lbl = parts.length >= 2
                            ? '${parts[0]} ${parts[1]}'
                            : w.label;
                        return BarItem(
                          label: lbl,
                          value: w.amount,
                          note: '${w.count} tx',
                        );
                      })
                      .toList(),
                  currencySymbol: sym,
                )
              else
                TrendAreaChart(
                  points: a.monthlyReport
                      .map((m) => ChartPoint(
                            label: m.month,
                            value: m.total,
                            sublabel: '${m.count} transactions',
                          ))
                      .toList(),
                  currencySymbol: sym,
                ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Category Distribution',
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
              Text('Share of personal expenses in ${widget.intelligence.month}',
                  style: const TextStyle(
                      fontSize: 11, color: AurumColors.textSecondary)),
              const SizedBox(height: 12),
              DonutBreakdownChart(
                slices: a.categoryComparison
                    .map((c) => DonutSlice(
                          label: c.category,
                          value: c.currentAmount,
                        ))
                    .toList(),
                currencySymbol: sym,
                centerLabel: 'Total Spend',
                centerValue: formatMoney(a.totalThisMonth, sym),
              ),
              if (a.topCategories.isNotEmpty) ...[
                const Divider(height: 24),
                const Text('HIGHEST SPENDING CATEGORIES',
                    style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: AurumColors.gold)),
                const SizedBox(height: 8),
                ...List.generate(a.topCategories.length, (i) {
                  final cat = a.topCategories[i];
                  return Padding(
                    padding: const EdgeInsets.symmetric(vertical: 3),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('#${i + 1} ${cat.category}',
                            style: const TextStyle(fontSize: 12)),
                        Text(
                          '${formatMoney(cat.currentAmount, sym)} (${cat.sharePercent}%)',
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                      ],
                    ),
                  );
                }),
              ],
            ],
          ),
        ),
        const SizedBox(height: 12),
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Month-over-Month Category Comparison',
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              if (a.categoryComparison.isEmpty)
                const Text('No category spend recorded across months.',
                    style: TextStyle(
                        fontSize: 12, color: AurumColors.textMuted))
              else
                ...a.categoryComparison.map((c) => Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.symmetric(
                          horizontal: 12, vertical: 10),
                      decoration: BoxDecoration(
                        color: AurumColors.obsidian,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AurumColors.borderSubtle),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(c.category,
                                  style: const TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w600)),
                              Text('Prev: ${formatMoney(c.previousAmount, sym)}',
                                  style: const TextStyle(
                                      fontSize: 11,
                                      color: AurumColors.textMuted)),
                            ],
                          ),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text(formatMoney(c.currentAmount, sym),
                                  style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                    fontFeatures: [FontFeature.tabularFigures()],
                                  )),
                              Text(
                                '${c.changePercent >= 0 ? '+' : ''}${c.changePercent}% MoM',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: c.changePercent > 0
                                      ? AurumColors.roseLight
                                      : c.changePercent < 0
                                          ? AurumColors.emeraldLight
                                          : AurumColors.textMuted,
                                ),
                              ),
                            ],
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
              const Row(
                children: [
                  Icon(Icons.warning_amber_rounded,
                      size: 16, color: AurumColors.gold),
                  SizedBox(width: 6),
                  Text('Expense Anomaly Detection',
                      style:
                          TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                ],
              ),
              const SizedBox(height: 10),
              if (a.anomalies.isEmpty)
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AurumColors.emerald.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(12),
                    border:
                        Border.all(color: AurumColors.emerald.withOpacity(0.3)),
                  ),
                  child: const Text(
                    'All spending categories and transactions are within your normal historical pattern.',
                    style: TextStyle(
                        fontSize: 12, color: AurumColors.emeraldLight),
                  ),
                )
              else
                ...a.anomalies.map((anom) => Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: anom.severity == 'HIGH'
                            ? AurumColors.rose.withOpacity(0.1)
                            : AurumColors.goldMuted,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: anom.severity == 'HIGH'
                              ? AurumColors.rose.withOpacity(0.4)
                              : AurumColors.borderGold,
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Text(anom.title,
                                    style: const TextStyle(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w700)),
                              ),
                              Text(formatMoney(anom.amount, sym),
                                  style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                    color: AurumColors.goldSoft,
                                  )),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(anom.reason,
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
    );
  }
}

class _Kpi extends StatelessWidget {
  final String label;
  final String value;
  final String sub;
  final Color? valueColor;

  const _Kpi(this.label, this.value, this.sub, {this.valueColor});

  @override
  Widget build(BuildContext context) {
    return AurumCard(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(label,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                  fontSize: 10, color: AurumColors.textSecondary)),
          const SizedBox(height: 4),
          Text(value,
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: valueColor ?? AurumColors.textPrimary,
                fontFeatures: const [FontFeature.tabularFigures()],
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
