import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../theme/aurum_theme.dart';
import '../../widgets/aurum_charts.dart';
import '../../widgets/aurum_widgets.dart';

const Map<String, String> _assetCategoryLabels = {
  'BANK': 'Bank / FD',
  'CASH': 'Physical Cash',
  'INVESTMENT': 'Investments / MF / Stocks',
  'GOLD': 'Gold & Bullion',
  'PROPERTY': 'Property / Real Estate',
  'OTHER': 'Other Asset',
};

class NetWorthSection extends StatelessWidget {
  final IntelligenceData intelligence;
  final String currencySymbol;
  final Future<bool> Function(Map<String, dynamic> payload) onAddAsset;
  final Future<bool> Function(String id, Map<String, dynamic> payload) onUpdateAsset;
  final Future<bool> Function(String id) onDeleteAsset;

  const NetWorthSection({
    super.key,
    required this.intelligence,
    required this.currencySymbol,
    required this.onAddAsset,
    required this.onUpdateAsset,
    required this.onDeleteAsset,
  });

  void _openAssetModal(BuildContext context, [AssetItem? existing]) {
    final nameCtrl = TextEditingController(text: existing?.name ?? '');
    final valueCtrl = TextEditingController(
        text: existing != null ? existing.value.toStringAsFixed(0) : '');
    final noteCtrl = TextEditingController(text: existing?.note ?? '');
    var category = existing?.category ?? 'INVESTMENT';
    var saving = false;

    showAurumSheet(
      context: context,
      title: existing != null ? 'Edit Asset / Holding' : 'Add Asset / Holding',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: nameCtrl,
              decoration: const InputDecoration(
                labelText: 'Asset Name',
                hintText: 'Nifty 50 Index Fund, Gold, Emergency Cash',
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: DropdownButtonFormField<String>(
                    value: _assetCategoryLabels.containsKey(category)
                        ? category
                        : 'INVESTMENT',
                    dropdownColor: AurumColors.elevated,
                    decoration: const InputDecoration(labelText: 'Category'),
                    items: _assetCategoryLabels.entries
                        .map((e) => DropdownMenuItem(
                              value: e.key,
                              child: Text(e.value,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontSize: 12)),
                            ))
                        .toList(),
                    onChanged: (v) {
                      if (v != null) setModalState(() => category = v);
                    },
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    controller: valueCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(
                      labelText: 'Value ($currencySymbol)',
                      hintText: '50000',
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextField(
              controller: noteCtrl,
              decoration: const InputDecoration(
                labelText: 'Note (optional)',
                hintText: 'Account, broker, or locker detail',
              ),
            ),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      final val = double.tryParse(valueCtrl.text.trim());
                      if (nameCtrl.text.trim().isEmpty || val == null) return;
                      setModalState(() => saving = true);
                      final payload = {
                        'name': nameCtrl.text.trim(),
                        'category': category,
                        'value': val,
                        'note': noteCtrl.text.trim(),
                      };
                      final ok = existing != null
                          ? await onUpdateAsset(existing.id, payload)
                          : await onAddAsset(payload);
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
                        ? 'Update Asset'
                        : 'Save Asset',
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
    final nw = intelligence.netWorth;
    final sym = currencySymbol;
    final growthPos = nw.monthlyGrowthAmount >= 0;

    final slices = [
      DonutSlice(
          label: 'Liquid Bank Balance',
          value: nw.bankBalance < 0 ? 0 : nw.bankBalance),
      DonutSlice(
          label: 'Investments', value: nw.assetsByCategory['INVESTMENT'] ?? 0),
      DonutSlice(
          label: 'Gold & Bullion', value: nw.assetsByCategory['GOLD'] ?? 0),
      DonutSlice(
          label: 'Other Bank / FD', value: nw.assetsByCategory['BANK'] ?? 0),
      DonutSlice(
          label: 'Cash Wallet', value: nw.assetsByCategory['CASH'] ?? 0),
      DonutSlice(
          label: 'Property & Other',
          value: (nw.assetsByCategory['PROPERTY'] ?? 0) +
              (nw.assetsByCategory['OTHER'] ?? 0)),
      DonutSlice(label: 'Receivables (Lent)', value: nw.receivables),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AurumCard(
          borderColor: AurumColors.borderGold,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                children: [
                  Icon(Icons.account_balance_rounded,
                      size: 15, color: AurumColors.gold),
                  SizedBox(width: 6),
                  Text('NET WORTH INTELLIGENCE',
                      style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: AurumColors.gold)),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                formatMoney(nw.netWorth, sym),
                style: const TextStyle(
                  fontSize: 28,
                  fontWeight: FontWeight.w800,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
              const SizedBox(height: 6),
              AurumBadge(
                label:
                    '${growthPos ? '+' : ''}${formatMoney(nw.monthlyGrowthAmount, sym)} (${nw.monthlyGrowthPercent}%) vs prev month',
                color: growthPos ? AurumColors.emeraldLight : AurumColors.roseLight,
              ),
              const SizedBox(height: 8),
              Text(
                'Assets ${formatMoney(nw.totalAssets, sym)} − Liabilities ${formatMoney(nw.totalLiabilities, sym)} · Goal reserves: ${formatMoney(nw.goalReserves, sym)}',
                style: const TextStyle(
                    fontSize: 11, color: AurumColors.textSecondary),
              ),
              const SizedBox(height: 12),
              ElevatedButton.icon(
                onPressed: () => _openAssetModal(context),
                icon: const Icon(Icons.add_rounded, size: 16),
                label: const Text('Add Asset / Holding',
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
        const SizedBox(height: 12),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 2.0,
          children: [
            _MetricCard('Total Assets', formatMoney(nw.totalAssets, sym)),
            _MetricCard(
                'Bank & Cash',
                formatMoney(
                    nw.bankBalance + (nw.assetsByCategory['CASH'] ?? 0), sym)),
            _MetricCard(
                'EMI Loans Left', formatMoney(nw.loanOutstanding, sym)),
            _MetricCard('Total Liabilities', formatMoney(nw.totalLiabilities, sym),
                color: AurumColors.roseLight),
          ],
        ),
        const SizedBox(height: 12),
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Net Worth History',
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
              const SizedBox(height: 2),
              const Text('Monthly net worth trajectory across recorded snapshots',
                  style: TextStyle(
                      fontSize: 11, color: AurumColors.textSecondary)),
              const SizedBox(height: 12),
              TrendAreaChart(
                points: nw.history
                    .map((h) => ChartPoint(
                          label: h.month,
                          value: h.netWorth,
                          sublabel: 'Assets ${formatMoney(h.totalAssets, sym)}',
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
              const Text('Asset Composition',
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
              const SizedBox(height: 2),
              const Text('How your gross wealth is distributed',
                  style: TextStyle(
                      fontSize: 11, color: AurumColors.textSecondary)),
              const SizedBox(height: 14),
              DonutBreakdownChart(
                slices: slices,
                currencySymbol: sym,
                centerLabel: 'Gross Assets',
                centerValue: formatMoney(nw.totalAssets, sym),
              ),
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
                  const Text('Tracked Assets & Holdings',
                      style:
                          TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                  Text(formatMoney(nw.assetsTotal, sym),
                      style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: AurumColors.gold)),
                ],
              ),
              const SizedBox(height: 10),
              if (intelligence.assets.isEmpty)
                const Text(
                  'No extra assets added yet. Add investments, gold, FDs, or cash holdings above.',
                  style: TextStyle(
                      fontSize: 12, color: AurumColors.textSecondary),
                )
              else
                ...intelligence.assets.map((asset) => Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(12),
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
                                AurumBadge(
                                    label: _assetCategoryLabels[asset.category] ??
                                        asset.category),
                                const SizedBox(height: 6),
                                Text(asset.name,
                                    style: const TextStyle(
                                        fontSize: 14,
                                        fontWeight: FontWeight.w700)),
                                if (asset.note.isNotEmpty)
                                  Text(asset.note,
                                      style: const TextStyle(
                                          fontSize: 11,
                                          color: AurumColors.textSecondary)),
                                const SizedBox(height: 4),
                                Text(formatMoney(asset.value, sym),
                                    style: const TextStyle(
                                      fontSize: 15,
                                      fontWeight: FontWeight.w800,
                                      fontFeatures: [
                                        FontFeature.tabularFigures()
                                      ],
                                    )),
                              ],
                            ),
                          ),
                          IconButton(
                            onPressed: () => _openAssetModal(context, asset),
                            icon: const Icon(Icons.edit_outlined,
                                size: 17, color: AurumColors.textSecondary),
                          ),
                          IconButton(
                            onPressed: () => onDeleteAsset(asset.id),
                            icon: const Icon(Icons.delete_outline_rounded,
                                size: 17, color: AurumColors.textMuted),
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

class _MetricCard extends StatelessWidget {
  final String label;
  final String value;
  final Color? color;

  const _MetricCard(this.label, this.value, {this.color});

  @override
  Widget build(BuildContext context) {
    return AurumCard(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(label,
              style: const TextStyle(
                  fontSize: 11, color: AurumColors.textSecondary)),
          const SizedBox(height: 6),
          Text(
            value,
            style: TextStyle(
              fontSize: 17,
              fontWeight: FontWeight.w800,
              color: color ?? AurumColors.textPrimary,
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }
}
