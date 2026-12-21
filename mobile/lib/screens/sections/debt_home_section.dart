import 'dart:convert';
import 'dart:math' as math;
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../services/invoice_service.dart';
import '../../theme/aurum_theme.dart';
import '../../widgets/aurum_widgets.dart';
import '../../widgets/modals/debt_receipt_modal.dart';
import '../../widgets/modals/whatsapp_link_modal.dart';

class DebtHomeSection extends StatefulWidget {
  final List<Debt> debts;
  final List<HomeAllowance> homeAllowances;
  final String currencySymbol;
  final String activeMonth;
  final AuthUser user;
  final String? vaultName;
  final ApiService api;
  final Future<bool> Function(Map<String, dynamic> payload) onAddDebt;
  final Future<bool> Function(String id, Map<String, dynamic> payload) onUpdateDebt;
  final Future<Debt?> Function(
    String id,
    double amount,
    bool adjustBalance,
    Map<String, dynamic>? meta,
  ) onRepayDebt;
  final Future<
          ({
            String debtId,
            String personOrEntity,
            WhatsAppDeliveryResult delivery,
          })?>
      Function(String id)? onSendDebtWhatsapp;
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
    required this.api,
    required this.onAddDebt,
    required this.onUpdateDebt,
    required this.onRepayDebt,
    this.onSendDebtWhatsapp,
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
  WhatsAppSessionStatus? _whatsappStatus;
  ({bool success, String text})? _whatsappBanner;

  @override
  void initState() {
    super.initState();
    _loadWhatsappStatus();
  }

  Future<void> _loadWhatsappStatus() async {
    try {
      final res = await widget.api.getWhatsappStatus();
      if (mounted) setState(() => _whatsappStatus = res);
    } catch (_) {
      // ignore offline
    }
  }

  void _showDeliveryFeedback(String person, WhatsAppDeliveryResult? delivery) {
    if (delivery == null || !delivery.attempted) return;
    setState(() {
      if (delivery.sent) {
        _whatsappBanner = (
          success: true,
          text:
              'WhatsApp receipt sent automatically to $person (${delivery.recipientNumber ?? 'WhatsApp'}).',
        );
      } else {
        _whatsappBanner = (
          success: false,
          text:
              'Payment saved, but WhatsApp receipt could not be sent to $person: ${delivery.error ?? delivery.status}',
        );
      }
    });
  }

  Future<void> _handleManualWhatsappSend(Debt debt) async {
    if (widget.onSendDebtWhatsapp == null) return;
    final res = await widget.onSendDebtWhatsapp!(debt.id);
    if (res != null && mounted) {
      _showDeliveryFeedback(debt.personOrEntity, res.delivery);
    }
  }

  void _openWhatsappLinkModal() {
    showWhatsAppLinkModal(
      context: context,
      api: widget.api,
      initialStatus: _whatsappStatus,
      onStatusChange: (next) {
        if (mounted) setState(() => _whatsappStatus = next);
      },
    );
  }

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
    final whatsappCtrl =
        TextEditingController(text: existing?.whatsappNumber ?? '');
    final noteCtrl = TextEditingController(text: existing?.note ?? '');
    var dueDate = existing?.dueDate ?? '';
    var autoSendWhatsapp = existing?.autoSendWhatsappReceipt ?? true;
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
              controller: whatsappCtrl,
              keyboardType: TextInputType.phone,
              onChanged: (_) => setModalState(() {}),
              decoration: const InputDecoration(
                labelText: "Person's WhatsApp Number",
                hintText: '+91 98765 43210',
                helperText: 'Include country code to auto-send payment receipts',
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: noteCtrl,
              decoration: const InputDecoration(
                  labelText: 'Note', hintText: 'Repayment plan or context'),
            ),
            if (whatsappCtrl.text.trim().isNotEmpty) ...[
              const SizedBox(height: 8),
              CheckboxListTile(
                value: autoSendWhatsapp,
                onChanged: (v) =>
                    setModalState(() => autoSendWhatsapp = v ?? true),
                contentPadding: EdgeInsets.zero,
                controlAffinity: ListTileControlAffinity.leading,
                title: const Text(
                  'Auto-send WhatsApp receipt whenever a payment is logged',
                  style: TextStyle(fontSize: 12),
                ),
              ),
            ],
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
                        'whatsappNumber': whatsappCtrl.text.trim(),
                        'autoSendWhatsappReceipt': autoSendWhatsapp,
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
    final txnCtrl = TextEditingController();
    final appCtrl = TextEditingController();
    var paymentMethod = 'UPI';
    var paymentDate = currentDateIso();
    var sendWhatsapp =
        debt.whatsappNumber.isNotEmpty && debt.autoSendWhatsappReceipt;
    var proofDataUrl = '';
    Uint8List? proofBytes;
    var analyzing = false;
    String? analyzeNote;
    var saving = false;

    showAurumSheet(
      context: context,
      title: 'Log Payment — ${debt.personOrEntity}',
      subtitle:
          'Attach a UPI / bank screenshot to auto-extract amount & transaction ID, then generate an instant bill.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          Future<void> pickAndAnalyze() async {
            final picker = ImagePicker();
            final picked = await picker.pickImage(
              source: ImageSource.gallery,
              maxWidth: 1024,
              maxHeight: 1024,
              imageQuality: 82,
            );
            if (picked == null) return;
            setModalState(() {
              analyzing = true;
              analyzeNote = null;
            });
            try {
              final bytes = await picked.readAsBytes();
              final dataUrl =
                  'data:image/jpeg;base64,${base64Encode(bytes)}';
              setModalState(() {
                proofBytes = bytes;
                proofDataUrl = dataUrl;
              });
              final analyzed = await widget.api.analyzeDebtReceipt(dataUrl);
              if (!ctx.mounted) return;
              setModalState(() {
                if (analyzed.amount != null && analyzed.amount! > 0) {
                  amtCtrl.text = analyzed.amount! == analyzed.amount!.roundToDouble()
                      ? analyzed.amount!.toInt().toString()
                      : analyzed.amount!.toString();
                }
                if (analyzed.transactionId.isNotEmpty) {
                  txnCtrl.text = analyzed.transactionId;
                }
                if (const ['UPI', 'BANK', 'CASH', 'MANUAL']
                    .contains(analyzed.paymentMethod)) {
                  paymentMethod = analyzed.paymentMethod;
                }
                if (analyzed.paymentApp.isNotEmpty) {
                  appCtrl.text = analyzed.paymentApp;
                }
                if (analyzed.paymentDate.isNotEmpty) {
                  paymentDate = analyzed.paymentDate;
                }
                final parts = <String>[
                  if (analyzed.amount != null && analyzed.amount! > 0)
                    '${widget.currencySymbol}${analyzed.amount!.toStringAsFixed(0)}',
                  if (analyzed.transactionId.isNotEmpty)
                    'TXN ${analyzed.transactionId}',
                  if (analyzed.paymentApp.isNotEmpty) analyzed.paymentApp,
                ];
                analyzeNote = parts.isNotEmpty
                    ? 'Detected: ${parts.join(' · ')} (review or edit below)'
                    : 'Screenshot attached. Could not auto-read fields — please verify manually.';
              });
            } catch (err) {
              if (ctx.mounted) {
                setModalState(() {
                  analyzeNote =
                      'Screenshot attached. Please verify amount and transaction ID manually.';
                });
              }
            } finally {
              if (ctx.mounted) setModalState(() => analyzing = false);
            }
          }

          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Upload UPI / Bank Screenshot
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AurumColors.obsidian,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AurumColors.borderGold),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.auto_awesome_rounded,
                            size: 16, color: AurumColors.gold),
                        const SizedBox(width: 8),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Attach UPI / Bank Screenshot',
                                style: TextStyle(
                                    fontSize: 12, fontWeight: FontWeight.w700),
                              ),
                              Text(
                                'Auto-reads paid amount, UTR / Transaction ID & app',
                                style: TextStyle(
                                    fontSize: 11,
                                    color: AurumColors.textSecondary),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        OutlinedButton.icon(
                          onPressed: analyzing ? null : pickAndAnalyze,
                          icon: analyzing
                              ? const SizedBox(
                                  width: 13,
                                  height: 13,
                                  child: CircularProgressIndicator(
                                      strokeWidth: 2, color: AurumColors.gold),
                                )
                              : const Icon(Icons.add_photo_alternate_outlined,
                                  size: 15),
                          label: Text(
                            analyzing
                                ? 'Analyzing...'
                                : proofDataUrl.isNotEmpty
                                    ? 'Change'
                                    : 'Upload',
                            style: const TextStyle(
                                fontSize: 11, fontWeight: FontWeight.w700),
                          ),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: AurumColors.gold,
                            side: const BorderSide(
                                color: AurumColors.borderGold),
                          ),
                        ),
                      ],
                    ),
                    if (proofBytes != null) ...[
                      const SizedBox(height: 10),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: Image.memory(
                              proofBytes!,
                              width: 68,
                              height: 68,
                              fit: BoxFit.cover,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                if (analyzeNote != null)
                                  Text(
                                    analyzeNote!,
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AurumColors.emeraldLight,
                                    ),
                                  ),
                                TextButton.icon(
                                  onPressed: () => setModalState(() {
                                    proofDataUrl = '';
                                    proofBytes = null;
                                    analyzeNote = null;
                                  }),
                                  icon: const Icon(Icons.close_rounded, size: 14),
                                  label: const Text('Remove screenshot',
                                      style: TextStyle(fontSize: 11)),
                                  style: TextButton.styleFrom(
                                    foregroundColor: AurumColors.textSecondary,
                                    padding: EdgeInsets.zero,
                                    minimumSize: Size.zero,
                                    tapTargetSize:
                                        MaterialTapTargetSize.shrinkWrap,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: amtCtrl,
                      keyboardType:
                          const TextInputType.numberWithOptions(decimal: true),
                      decoration: InputDecoration(
                        labelText: 'Payment Amount (${widget.currencySymbol})',
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextField(
                      controller: txnCtrl,
                      textCapitalization: TextCapitalization.characters,
                      decoration: const InputDecoration(
                        labelText: 'Transaction ID / UTR',
                        hintText: 'UTR / UPI Ref No',
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      value: paymentMethod,
                      dropdownColor: AurumColors.elevated,
                      decoration:
                          const InputDecoration(labelText: 'Payment Mode'),
                      items: const [
                        DropdownMenuItem(value: 'UPI', child: Text('UPI')),
                        DropdownMenuItem(
                            value: 'BANK', child: Text('Bank Transfer')),
                        DropdownMenuItem(value: 'CASH', child: Text('Cash')),
                        DropdownMenuItem(
                            value: 'MANUAL', child: Text('Other')),
                      ],
                      onChanged: (v) {
                        if (v != null) setModalState(() => paymentMethod = v);
                      },
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextField(
                      controller: appCtrl,
                      decoration: const InputDecoration(
                        labelText: 'App / Bank Name',
                        hintText: 'GPay / PhonePe / HDFC',
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              InkWell(
                onTap: () async {
                  final picked = await pickAurumDate(ctx, paymentDate);
                  if (picked != null) {
                    setModalState(() => paymentDate = picked);
                  }
                },
                child: InputDecorator(
                  decoration: const InputDecoration(
                    labelText: 'Payment Date',
                    suffixIcon: Icon(Icons.calendar_today_rounded, size: 16),
                  ),
                  child: Text(paymentDate, style: const TextStyle(fontSize: 13)),
                ),
              ),
              const SizedBox(height: 10),
              if (debt.whatsappNumber.isNotEmpty)
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: AurumColors.obsidian,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: AurumColors.borderSubtle),
                  ),
                  child: Column(
                    children: [
                      CheckboxListTile(
                        value: sendWhatsapp,
                        onChanged: (v) =>
                            setModalState(() => sendWhatsapp = v ?? true),
                        contentPadding: EdgeInsets.zero,
                        controlAffinity: ListTileControlAffinity.leading,
                        title: Text(
                          'Auto-send receipt to ${debt.personOrEntity} (${debt.whatsappNumber}) via WhatsApp',
                          style: const TextStyle(fontSize: 12),
                        ),
                      ),
                      if (sendWhatsapp &&
                          _whatsappStatus?.status != 'CONNECTED')
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text(
                              'Your WhatsApp is not linked yet.',
                              style: TextStyle(
                                  fontSize: 11, color: AurumColors.goldSoft),
                            ),
                            TextButton(
                              onPressed: _openWhatsappLinkModal,
                              child: const Text(
                                'Scan QR Now',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: AurumColors.gold,
                                ),
                              ),
                            ),
                          ],
                        ),
                    ],
                  ),
                )
              else
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: AurumColors.obsidian,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: AurumColors.borderSubtle),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          'No WhatsApp number saved for ${debt.personOrEntity}.',
                          style: const TextStyle(
                              fontSize: 11, color: AurumColors.textSecondary),
                        ),
                      ),
                      TextButton(
                        onPressed: () {
                          Navigator.of(ctx).pop();
                          _openDebtModal(debt);
                        },
                        child: const Text(
                          'Add Number',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: AurumColors.gold,
                          ),
                        ),
                      ),
                    ],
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
                        final shouldSend =
                            debt.whatsappNumber.trim().isNotEmpty &&
                                sendWhatsapp;
                        final meta = <String, dynamic>{
                          'sendWhatsappReceipt': shouldSend,
                          'transactionId': txnCtrl.text.trim().toUpperCase(),
                          'paymentMethod': paymentMethod,
                          'paymentApp': appCtrl.text.trim(),
                          'paymentDate': paymentDate,
                          if (proofDataUrl.isNotEmpty)
                            'proofImageDataUrl': proofDataUrl,
                        };
                        final updated = await widget.onRepayDebt(
                            debt.id, amt, _adjustBalance, meta);
                        if (ctx.mounted) setModalState(() => saving = false);
                        if (updated != null && ctx.mounted) {
                          Navigator.of(ctx).pop();
                          _showDeliveryFeedback(
                              debt.personOrEntity, updated.lastReceiptDelivery);
                          final paymentItem = updated.lastPayment ??
                              (updated.paymentHistory.isNotEmpty
                                  ? updated.paymentHistory.last
                                  : DebtPaymentHistoryItem(
                                      date: paymentDate,
                                      amount: amt,
                                      paidTotalAfter: updated.paidAmount,
                                      remainingAfter: math.max(
                                          0,
                                          updated.totalAmount -
                                              updated.paidAmount),
                                      receiptRef:
                                          'AV-DEBT-${paymentDate.replaceAll('-', '')}',
                                      transactionId:
                                          txnCtrl.text.trim().toUpperCase(),
                                      paymentMethod: paymentMethod,
                                      paymentApp: appCtrl.text.trim(),
                                      proofImageDataUrl: proofDataUrl,
                                      whatsappStatus:
                                          updated.lastReceiptDelivery?.status ??
                                              'SKIPPED',
                                      whatsappError:
                                          updated.lastReceiptDelivery?.error,
                                    ));
                          if (mounted) {
                            showDebtReceiptModal(
                              context: context,
                              debt: updated,
                              payment: paymentItem,
                              delivery: updated.lastReceiptDelivery,
                              currencySymbol: widget.currencySymbol,
                              user: widget.user,
                              vaultName: widget.vaultName,
                              onSendWhatsapp: widget.onSendDebtWhatsapp != null
                                  ? _handleManualWhatsappSend
                                  : null,
                            );
                          }
                        }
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
          );
        },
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
              const SizedBox(height: 4),
              Align(
                alignment: Alignment.centerLeft,
                child: OutlinedButton.icon(
                  onPressed: _openWhatsappLinkModal,
                  icon: Icon(
                    _whatsappStatus?.status == 'CONNECTED'
                        ? Icons.check_circle_rounded
                        : Icons.qr_code_rounded,
                    size: 15,
                  ),
                  label: Text(
                    _whatsappStatus?.status == 'CONNECTED'
                        ? 'WhatsApp Linked${_whatsappStatus!.phoneNumber.isNotEmpty ? ' (${_whatsappStatus!.phoneNumber})' : ''}'
                        : 'Link WhatsApp (QR)',
                    style: const TextStyle(
                        fontSize: 12, fontWeight: FontWeight.w600),
                  ),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: _whatsappStatus?.status == 'CONNECTED'
                        ? AurumColors.emeraldLight
                        : AurumColors.gold,
                    backgroundColor: _whatsappStatus?.status == 'CONNECTED'
                        ? AurumColors.emerald.withOpacity(0.12)
                        : AurumColors.goldMuted,
                    side: BorderSide(
                      color: _whatsappStatus?.status == 'CONNECTED'
                          ? AurumColors.emerald.withOpacity(0.4)
                          : AurumColors.borderGold,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
        if (_whatsappBanner != null) ...[
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: _whatsappBanner!.success
                  ? AurumColors.emerald.withOpacity(0.12)
                  : AurumColors.goldMuted,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: _whatsappBanner!.success
                    ? AurumColors.emerald.withOpacity(0.35)
                    : AurumColors.borderGold,
              ),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    _whatsappBanner!.text,
                    style: TextStyle(
                      fontSize: 12,
                      color: _whatsappBanner!.success
                          ? AurumColors.emeraldLight
                          : AurumColors.goldSoft,
                    ),
                  ),
                ),
                TextButton(
                  onPressed: () => setState(() => _whatsappBanner = null),
                  child: const Text('Dismiss', style: TextStyle(fontSize: 11)),
                ),
              ],
            ),
          ),
        ],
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
                          '${debt.dueDate.isNotEmpty ? 'Target ${debt.dueDate}' : 'Flexible'} · Paid ${formatMoney(debt.paidAmount, sym)} / ${formatMoney(debt.totalAmount, sym)} (${pct.round()}%)${debt.note.isNotEmpty ? ' · ${debt.note}' : ''}',
                          style: const TextStyle(
                              fontSize: 11, color: AurumColors.textSecondary),
                        ),
                        const SizedBox(height: 6),
                        Wrap(
                          spacing: 6,
                          runSpacing: 4,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            if (debt.whatsappNumber.isNotEmpty)
                              AurumBadge(
                                label:
                                    '${debt.whatsappNumber}${debt.autoSendWhatsappReceipt ? ' · Auto-receipt ON' : ''}',
                                color: AurumColors.emeraldLight,
                              )
                            else
                              ActionChip(
                                avatar: const Icon(
                                    Icons.chat_bubble_outline_rounded,
                                    size: 13,
                                    color: AurumColors.gold),
                                label: const Text('+ Add WhatsApp',
                                    style: TextStyle(fontSize: 10)),
                                backgroundColor: AurumColors.surface,
                                side: const BorderSide(
                                    color: AurumColors.borderSubtle),
                                visualDensity: VisualDensity.compact,
                                onPressed: () => _openDebtModal(debt),
                              ),
                            if (debt.paymentHistory.isNotEmpty)
                              Text(
                                'Last: ${formatMoney(debt.paymentHistory.last.amount, sym)} (${debt.paymentHistory.last.whatsappStatus})',
                                style: const TextStyle(
                                  fontSize: 10,
                                  color: AurumColors.textMuted,
                                  fontFeatures: [FontFeature.tabularFigures()],
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        AurumProgressBar(percent: pct, height: 6),
                        const SizedBox(height: 8),
                        Wrap(
                          spacing: 6,
                          runSpacing: 6,
                          crossAxisAlignment: WrapCrossAlignment.center,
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
                            if (debt.whatsappNumber.isNotEmpty &&
                                widget.onSendDebtWhatsapp != null)
                              OutlinedButton.icon(
                                onPressed: () =>
                                    _handleManualWhatsappSend(debt),
                                icon: const Icon(Icons.send_rounded, size: 13),
                                label: const Text('Send WhatsApp',
                                    style: TextStyle(fontSize: 11)),
                                style: OutlinedButton.styleFrom(
                                  foregroundColor: AurumColors.emeraldLight,
                                  side: BorderSide(
                                      color:
                                          AurumColors.emerald.withOpacity(0.4)),
                                ),
                              ),
                            if (debt.status != 'SETTLED')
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
                        if (debt.paymentHistory.isNotEmpty) ...[
                          const SizedBox(height: 10),
                          const Divider(
                              height: 1, color: AurumColors.borderSubtle),
                          const SizedBox(height: 8),
                          Text(
                            'PAYMENT RECEIPTS (${debt.paymentHistory.length})',
                            style: const TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: AurumColors.textMuted,
                            ),
                          ),
                          const SizedBox(height: 6),
                          ...debt.paymentHistory.reversed.take(3).map(
                                (p) => Container(
                                  margin: const EdgeInsets.only(bottom: 6),
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 10, vertical: 7),
                                  decoration: BoxDecoration(
                                    color: AurumColors.surface,
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(
                                        color: AurumColors.borderSubtle),
                                  ),
                                  child: Row(
                                    children: [
                                      Expanded(
                                        child: Wrap(
                                          spacing: 6,
                                          runSpacing: 3,
                                          crossAxisAlignment:
                                              WrapCrossAlignment.center,
                                          children: [
                                            Text(
                                              formatMoney(p.amount, sym),
                                              style: const TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.w700,
                                                color: AurumColors.gold,
                                                fontFeatures: [
                                                  FontFeature.tabularFigures()
                                                ],
                                              ),
                                            ),
                                            Text(
                                              p.date,
                                              style: const TextStyle(
                                                  fontSize: 10,
                                                  color: AurumColors
                                                      .textSecondary),
                                            ),
                                            if (p.transactionId.isNotEmpty)
                                              Container(
                                                padding:
                                                    const EdgeInsets.symmetric(
                                                        horizontal: 5,
                                                        vertical: 1),
                                                decoration: BoxDecoration(
                                                  color: AurumColors.obsidian,
                                                  borderRadius:
                                                      BorderRadius.circular(4),
                                                ),
                                                child: Text(
                                                  'TXN: ${p.transactionId}',
                                                  style: const TextStyle(
                                                    fontSize: 9.5,
                                                    fontFamily: 'monospace',
                                                    color: AurumColors
                                                        .emeraldLight,
                                                  ),
                                                ),
                                              ),
                                            if (p.paymentApp.isNotEmpty ||
                                                p.paymentMethod.isNotEmpty)
                                              Text(
                                                p.paymentApp.isNotEmpty
                                                    ? p.paymentApp
                                                    : p.paymentMethod,
                                                style: const TextStyle(
                                                    fontSize: 10,
                                                    color: AurumColors
                                                        .textSecondary),
                                              ),
                                          ],
                                        ),
                                      ),
                                      const SizedBox(width: 6),
                                      OutlinedButton.icon(
                                        onPressed: () => showDebtReceiptModal(
                                          context: context,
                                          debt: debt,
                                          payment: p,
                                          currencySymbol: sym,
                                          user: widget.user,
                                          vaultName: widget.vaultName,
                                          onSendWhatsapp:
                                              widget.onSendDebtWhatsapp != null
                                                  ? _handleManualWhatsappSend
                                                  : null,
                                        ),
                                        icon: const Icon(Icons.receipt_outlined,
                                            size: 13),
                                        label: const Text('View Bill',
                                            style: TextStyle(fontSize: 10.5)),
                                        style: OutlinedButton.styleFrom(
                                          foregroundColor:
                                              AurumColors.textPrimary,
                                          side: const BorderSide(
                                              color: AurumColors.borderSubtle),
                                          padding: const EdgeInsets.symmetric(
                                              horizontal: 8, vertical: 4),
                                          minimumSize: Size.zero,
                                          tapTargetSize:
                                              MaterialTapTargetSize.shrinkWrap,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                        ],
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
