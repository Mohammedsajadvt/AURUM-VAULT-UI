import 'dart:convert';
import 'dart:math' as math;
import 'dart:typed_data';
import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../services/invoice_service.dart';
import '../../theme/aurum_theme.dart';
import '../aurum_widgets.dart';

Uint8List? _decodeProofBytes(String dataUrl) {
  if (!dataUrl.startsWith('data:image/')) return null;
  try {
    final idx = dataUrl.indexOf(',');
    if (idx <= 0) return null;
    return base64Decode(dataUrl.substring(idx + 1));
  } catch (_) {
    return null;
  }
}

Future<void> showDebtReceiptModal({
  required BuildContext context,
  required Debt debt,
  required DebtPaymentHistoryItem payment,
  WhatsAppDeliveryResult? delivery,
  required String currencySymbol,
  required AuthUser user,
  String? vaultName,
  Future<void> Function(Debt debt)? onSendWhatsapp,
}) {
  final pct = ((payment.paidTotalAfter / math.max(1.0, debt.totalAmount)) * 100)
      .clamp(0.0, 100.0)
      .round();
  final previousPaid = math.max(0.0, payment.paidTotalAfter - payment.amount);
  final modeDisplay = payment.paymentApp.isNotEmpty
      ? payment.paymentApp
      : (payment.paymentMethod.isNotEmpty
          ? payment.paymentMethod
          : 'Manual Entry');
  final whatsappStatus = delivery?.status ?? payment.whatsappStatus;
  final whatsappError = delivery?.error ?? payment.whatsappError;
  final proofBytes = _decodeProofBytes(payment.proofImageDataUrl);
  final settled = payment.remainingAfter <= 0;

  return showAurumSheet(
    context: context,
    title: 'Official Debt Payment Receipt',
    subtitle: 'Receipt Ref: ${payment.receiptRef}',
    builder: (ctx) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          decoration: BoxDecoration(
            color: AurumColors.obsidian,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AurumColors.borderGold),
          ),
          clipBehavior: Clip.antiAlias,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Header
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      AurumColors.gold.withOpacity(0.18),
                      AurumColors.surface,
                    ],
                  ),
                  border: const Border(
                      bottom: BorderSide(color: AurumColors.borderSubtle)),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Row(
                            children: [
                              Icon(Icons.receipt_long_rounded,
                                  size: 14, color: AurumColors.gold),
                              SizedBox(width: 6),
                              Text(
                                'AURUM VAULT · PAYMENT BILL',
                                style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 0.7,
                                  color: AurumColors.gold,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${vaultName?.isNotEmpty == true ? vaultName : 'Personal Vault'} · ${payment.date}',
                            style: const TextStyle(
                                fontSize: 11, color: AurumColors.textSecondary),
                          ),
                        ],
                      ),
                    ),
                    AurumBadge(
                      label: settled ? 'SETTLED IN FULL' : 'INSTALLMENT PAID',
                      color: settled
                          ? AurumColors.emeraldLight
                          : AurumColors.gold,
                    ),
                  ],
                ),
              ),

              // Amount + UTR
              Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'AMOUNT PAID NOW',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                        color: AurumColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      formatMoney(payment.amount, currencySymbol),
                      style: const TextStyle(
                        fontSize: 24,
                        fontWeight: FontWeight.w800,
                        color: AurumColors.gold,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                    Text(
                      modeDisplay,
                      style: const TextStyle(
                          fontSize: 11, color: AurumColors.textSecondary),
                    ),
                    const SizedBox(height: 10),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: AurumColors.surface,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: AurumColors.borderSubtle),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Row(
                            children: [
                              Icon(Icons.verified_user_outlined,
                                  size: 13, color: AurumColors.emeraldLight),
                              SizedBox(width: 5),
                              Text(
                                'TRANSACTION ID / UTR',
                                style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w700,
                                  color: AurumColors.textSecondary,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            payment.transactionId.isNotEmpty
                                ? payment.transactionId
                                : 'Not provided',
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              fontFamily: 'monospace',
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),

              const Divider(height: 1, color: AurumColors.borderSubtle),

              // Parties & Breakdown
              Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  children: [
                    _ReceiptRow(
                      label: debt.direction == 'OWED'
                          ? 'Paid By'
                          : 'Received By',
                      value: user.name,
                    ),
                    const SizedBox(height: 6),
                    _ReceiptRow(
                      label: debt.direction == 'OWED' ? 'Paid To' : 'Paid By',
                      value:
                          '${debt.personOrEntity}${debt.whatsappNumber.isNotEmpty ? ' (${debt.whatsappNumber})' : ''}',
                    ),
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 8),
                      child: Divider(
                          height: 1, color: AurumColors.borderSubtle),
                    ),
                    _ReceiptRow(
                      label: 'Total Debt Principal',
                      value: formatMoney(debt.totalAmount, currencySymbol),
                    ),
                    const SizedBox(height: 6),
                    _ReceiptRow(
                      label: 'Previously Paid',
                      value: formatMoney(previousPaid, currencySymbol),
                    ),
                    const SizedBox(height: 6),
                    _ReceiptRow(
                      label: 'Total Paid To Date ($pct%)',
                      value: formatMoney(payment.paidTotalAfter, currencySymbol),
                      valueColor: AurumColors.emeraldLight,
                    ),
                    const SizedBox(height: 8),
                    _ReceiptRow(
                      label: 'Remaining Balance',
                      value: formatMoney(payment.remainingAfter, currencySymbol),
                      valueColor: AurumColors.gold,
                      bold: true,
                    ),
                  ],
                ),
              ),

              if (proofBytes != null) ...[
                const Divider(height: 1, color: AurumColors.borderSubtle),
                Container(
                  color: AurumColors.surface,
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'ATTACHED UPI / BANK PROOF',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          color: AurumColors.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 8),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(10),
                        child: Image.memory(
                          proofBytes,
                          height: 180,
                          fit: BoxFit.contain,
                        ),
                      ),
                    ],
                  ),
                ),
              ],

              const Divider(height: 1, color: AurumColors.borderSubtle),
              Container(
                color: AurumColors.surface,
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                child: whatsappStatus == 'SENT'
                    ? Row(
                        children: [
                          const Icon(Icons.check_circle_rounded,
                              size: 14, color: AurumColors.emeraldLight),
                          const SizedBox(width: 6),
                          Expanded(
                            child: Text(
                              'Receipt sent to ${debt.personOrEntity} on WhatsApp.',
                              style: const TextStyle(
                                  fontSize: 11,
                                  color: AurumColors.emeraldLight),
                            ),
                          ),
                        ],
                      )
                    : Text(
                        'WhatsApp status: $whatsappStatus${whatsappError != null && whatsappError.isNotEmpty ? ' — $whatsappError' : ''}',
                        style: const TextStyle(
                            fontSize: 11, color: AurumColors.textSecondary),
                      ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          alignment: WrapAlignment.end,
          children: [
            if (debt.whatsappNumber.isNotEmpty && onSendWhatsapp != null)
              OutlinedButton.icon(
                onPressed: () => onSendWhatsapp(debt),
                icon: const Icon(Icons.send_rounded, size: 14),
                label: Text(
                  whatsappStatus == 'SENT'
                      ? 'Resend WhatsApp'
                      : 'Send WhatsApp',
                  style: const TextStyle(fontSize: 12),
                ),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AurumColors.emeraldLight,
                  side: BorderSide(color: AurumColors.emerald.withOpacity(0.4)),
                ),
              ),
            OutlinedButton.icon(
              onPressed: () => InvoiceService.downloadDebtPaymentReceiptPdf(
                debt,
                payment,
                currencySymbol,
                user,
                vaultName,
              ),
              icon: const Icon(Icons.print_rounded, size: 14),
              label: const Text('Print / Save Bill PDF',
                  style: TextStyle(fontSize: 12)),
              style: OutlinedButton.styleFrom(
                foregroundColor: AurumColors.textPrimary,
                side: const BorderSide(color: AurumColors.borderSubtle),
              ),
            ),
            ElevatedButton(
              onPressed: () => Navigator.of(ctx).pop(),
              style: ElevatedButton.styleFrom(
                backgroundColor: AurumColors.gold,
                foregroundColor: AurumColors.obsidian,
              ),
              child: const Text('Done',
                  style: TextStyle(fontWeight: FontWeight.w700)),
            ),
          ],
        ),
      ],
    ),
  );
}

class _ReceiptRow extends StatelessWidget {
  final String label;
  final String value;
  final Color? valueColor;
  final bool bold;

  const _ReceiptRow({
    required this.label,
    required this.value,
    this.valueColor,
    this.bold = false,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Expanded(
          child: Text(
            label,
            style: const TextStyle(
              fontSize: 12,
              color: AurumColors.textSecondary,
            ),
          ),
        ),
        const SizedBox(width: 8),
        Flexible(
          child: Text(
            value,
            textAlign: TextAlign.right,
            style: TextStyle(
              fontSize: bold ? 13 : 12,
              fontWeight: bold ? FontWeight.w800 : FontWeight.w600,
              color: valueColor ?? AurumColors.textPrimary,
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ),
      ],
    );
  }
}
