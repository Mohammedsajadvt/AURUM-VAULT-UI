import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../services/sms_tracker_service.dart';
import '../../theme/aurum_theme.dart';

Future<void> showSmsPaymentsPopup({
  required BuildContext context,
  required List<SmsPaymentCandidate> candidates,
  required List<CategoryItem> expenseCategories,
  required String currencySymbol,
  required Future<bool> Function(List<Map<String, dynamic>> items) onSaveSelected,
  required Future<void> Function(List<String> allShownIds) onMarkProcessed,
}) async {
  if (candidates.isEmpty) return;

  final catNames = expenseCategories.map((c) => c.name).toList();
  if (catNames.isEmpty) catNames.add('Other');

  for (final item in candidates) {
    if (!catNames.contains(item.category)) {
      item.category = catNames.first;
    }
  }

  var deductBalance = true;
  var saving = false;

  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    isDismissible: false,
    enableDrag: false,
    backgroundColor: AurumColors.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (ctx) {
      return StatefulBuilder(
        builder: (ctx, setModalState) {
          final selectedItems =
              candidates.where((c) => c.selected && c.amount > 0).toList();
          final selectedTotal = selectedItems.fold<double>(
            0,
            (sum, item) => sum + item.amount,
          );
          final allSelected =
              candidates.isNotEmpty && selectedItems.length == candidates.length;

          return SafeArea(
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxHeight: MediaQuery.of(ctx).size.height * 0.85,
              ),
              child: Padding(
                padding: EdgeInsets.fromLTRB(
                  16,
                  14,
                  16,
                  16 + MediaQuery.of(ctx).viewInsets.bottom,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Center(
                      child: Container(
                        width: 40,
                        height: 4,
                        decoration: BoxDecoration(
                          color: AurumColors.divider,
                          borderRadius: BorderRadius.circular(2),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Container(
                          width: 38,
                          height: 38,
                          decoration: BoxDecoration(
                            color: AurumColors.goldMuted,
                            borderRadius: BorderRadius.circular(11),
                            border: Border.all(color: AurumColors.borderGold),
                          ),
                          child: const Icon(
                            Icons.sms_outlined,
                            color: AurumColors.gold,
                            size: 20,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Detected SMS Payments',
                                style: TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                  color: AurumColors.textPrimary,
                                ),
                              ),
                              Text(
                                '${candidates.length} new payment${candidates.length == 1 ? '' : 's'} found · Select & submit to save',
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  color: AurumColors.textSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 5,
                          ),
                          decoration: BoxDecoration(
                            color: AurumColors.goldMuted,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: AurumColors.borderGold),
                          ),
                          child: Text(
                            formatMoney(selectedTotal, currencySymbol),
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                              color: AurumColors.goldSoft,
                              fontFeatures: [FontFeature.tabularFigures()],
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: AurumColors.obsidian,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AurumColors.borderSubtle),
                      ),
                      child: Row(
                        children: [
                          Checkbox(
                            value: allSelected,
                            visualDensity: VisualDensity.compact,
                            activeColor: AurumColors.brandBlue,
                            onChanged: (v) {
                              final checked = v ?? false;
                              setModalState(() {
                                for (final item in candidates) {
                                  item.selected = checked;
                                }
                              });
                            },
                          ),
                          Text(
                            'Select All (${selectedItems.length}/${candidates.length})',
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const Spacer(),
                          InkWell(
                            borderRadius: BorderRadius.circular(8),
                            onTap: () => setModalState(
                              () => deductBalance = !deductBalance,
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Checkbox(
                                  value: deductBalance,
                                  visualDensity: VisualDensity.compact,
                                  activeColor: AurumColors.emerald,
                                  onChanged: (v) => setModalState(
                                    () => deductBalance = v ?? true,
                                  ),
                                ),
                                const Text(
                                  'Deduct Bal',
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    color: AurumColors.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 10),
                    Flexible(
                      child: ListView.separated(
                        shrinkWrap: true,
                        itemCount: candidates.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 8),
                        itemBuilder: (_, index) {
                          final item = candidates[index];
                          final timeLabel = item.timestampMs > 0
                              ? DateFormat('dd MMM, hh:mm a').format(
                                  DateTime.fromMillisecondsSinceEpoch(
                                    item.timestampMs,
                                  ),
                                )
                              : item.date;

                          return InkWell(
                            borderRadius: BorderRadius.circular(14),
                            onTap: saving
                                ? null
                                : () => setModalState(
                                      () => item.selected = !item.selected,
                                    ),
                            child: Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: item.selected
                                    ? AurumColors.obsidian
                                    : AurumColors.elevated.withValues(alpha: 0.45),
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(
                                  color: item.selected
                                      ? AurumColors.borderGold
                                      : AurumColors.borderSubtle,
                                ),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Checkbox(
                                        value: item.selected,
                                        visualDensity: VisualDensity.compact,
                                        activeColor: AurumColors.brandBlue,
                                        onChanged: saving
                                            ? null
                                            : (v) => setModalState(
                                                  () => item.selected =
                                                      v ?? false,
                                                ),
                                      ),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              item.title,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                fontSize: 13.5,
                                                fontWeight: FontWeight.w700,
                                                color: AurumColors.textPrimary,
                                              ),
                                            ),
                                            const SizedBox(height: 2),
                                            Text(
                                              '$timeLabel · ${item.paymentMethod} · ${item.sender}',
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                fontSize: 11,
                                                color:
                                                    AurumColors.textSecondary,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      Text(
                                        formatMoney(
                                          item.amount,
                                          currencySymbol,
                                        ),
                                        style: const TextStyle(
                                          fontSize: 14,
                                          fontWeight: FontWeight.w800,
                                          color: AurumColors.gold,
                                          fontFeatures: [
                                            FontFeature.tabularFigures(),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Padding(
                                    padding: const EdgeInsets.only(left: 8),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          child: Text(
                                            item.body,
                                            maxLines: 2,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              fontSize: 10.5,
                                              color: AurumColors.textMuted,
                                              height: 1.3,
                                            ),
                                          ),
                                        ),
                                        const SizedBox(width: 8),
                                        Container(
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: 8,
                                            vertical: 2,
                                          ),
                                          decoration: BoxDecoration(
                                            color: AurumColors.surface,
                                            borderRadius:
                                                BorderRadius.circular(8),
                                            border: Border.all(
                                              color: AurumColors.borderSubtle,
                                            ),
                                          ),
                                          child: DropdownButtonHideUnderline(
                                            child: DropdownButton<String>(
                                              value: catNames
                                                      .contains(item.category)
                                                  ? item.category
                                                  : catNames.first,
                                              isDense: true,
                                              dropdownColor:
                                                  AurumColors.surface,
                                              style: const TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.w600,
                                                color: AurumColors.goldSoft,
                                              ),
                                              items: catNames
                                                  .map(
                                                    (name) => DropdownMenuItem(
                                                      value: name,
                                                      child: Text(name),
                                                    ),
                                                  )
                                                  .toList(),
                                              onChanged: saving
                                                  ? null
                                                  : (val) {
                                                      if (val == null) return;
                                                      setModalState(() =>
                                                          item.category = val);
                                                    },
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton(
                            onPressed: saving
                                ? null
                                : () async {
                                    setModalState(() => saving = true);
                                    await onMarkProcessed(
                                      candidates.map((c) => c.id).toList(),
                                    );
                                    if (ctx.mounted) Navigator.of(ctx).pop();
                                  },
                            style: OutlinedButton.styleFrom(
                              foregroundColor: AurumColors.textSecondary,
                              side: const BorderSide(
                                color: AurumColors.borderSubtle,
                              ),
                              padding: const EdgeInsets.symmetric(vertical: 14),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(14),
                              ),
                            ),
                            child: const Text(
                              'Skip All',
                              style: TextStyle(fontWeight: FontWeight.w700),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          flex: 2,
                          child: ElevatedButton.icon(
                            onPressed: saving || selectedItems.isEmpty
                                ? null
                                : () async {
                                    setModalState(() => saving = true);
                                    final payloads = selectedItems
                                        .map(
                                          (item) => item.toExpensePayload(
                                            deductFromBalance: deductBalance,
                                          ),
                                        )
                                        .toList();
                                    final ok = await onSaveSelected(payloads);
                                    if (ok) {
                                      await onMarkProcessed(
                                        candidates.map((c) => c.id).toList(),
                                      );
                                      if (ctx.mounted) Navigator.of(ctx).pop();
                                    } else if (ctx.mounted) {
                                      setModalState(() => saving = false);
                                    }
                                  },
                            icon: saving
                                ? const SizedBox(
                                    width: 16,
                                    height: 16,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: Colors.white,
                                    ),
                                  )
                                : const Icon(Icons.check_circle_outline_rounded,
                                    size: 18),
                            label: Text(
                              saving
                                  ? 'Saving...'
                                  : 'Save ${selectedItems.length} to Expenses',
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AurumColors.brandBlue,
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(vertical: 14),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(14),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      );
    },
  );
}
