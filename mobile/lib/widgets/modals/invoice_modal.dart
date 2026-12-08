import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../services/invoice_service.dart';
import '../../theme/aurum_theme.dart';
import '../aurum_widgets.dart';

Future<void> showInvoiceModal({
  required BuildContext context,
  required DashboardData data,
  required AuthUser user,
  required ApiService api,
}) {
  return showAurumSheet(
    context: context,
    title: 'Download Invoice & Statement',
    subtitle:
        'Complete financial report for ${data.month} including all completed & active targets.',
    builder: (ctx) => _InvoiceSheetBody(data: data, user: user, api: api),
  );
}

class _InvoiceSheetBody extends StatefulWidget {
  final DashboardData data;
  final AuthUser user;
  final ApiService api;

  const _InvoiceSheetBody({
    required this.data,
    required this.user,
    required this.api,
  });

  @override
  State<_InvoiceSheetBody> createState() => _InvoiceSheetBodyState();
}

class _InvoiceSheetBodyState extends State<_InvoiceSheetBody> {
  Map<String, dynamic>? _backupStatus;
  bool _backingUp = false;
  String? _backupMessage;
  String? _backupError;

  @override
  void initState() {
    super.initState();
    widget.api.getBackupStatus().then((res) {
      if (mounted) setState(() => _backupStatus = res);
    }).catchError((_) {});
  }

  Future<void> _backupNow() async {
    setState(() {
      _backingUp = true;
      _backupMessage = null;
      _backupError = null;
    });
    try {
      final res = await widget.api.backupMonthToDrive(widget.data.month);
      if (!mounted) return;
      if (res['status'] == 'SUCCESS') {
        setState(() => _backupMessage =
            'Saved ${widget.data.month} PDF & CSV to Google Drive backup folder.');
      } else {
        setState(() => _backupError =
            res['errorMessage']?.toString() ?? 'Backup status: ${res['status']}');
      }
    } catch (err) {
      if (mounted) setState(() => _backupError = err.toString());
    } finally {
      if (mounted) setState(() => _backingUp = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final data = widget.data;
    final user = widget.user;
    final sym = data.profile.currencySymbol;
    final completedGoals =
        data.savingsGoals.where((g) => g.savedAmount >= g.targetAmount).length;
    final settledDebts =
        data.debts.where((d) => d.status == 'SETTLED').length;
    final paidEmis = data.emis.where((e) => e.paidCurrentMonth).length;
    final paidBills = data.bills.where((b) => b.paidCurrentMonth).length;
    final sentAllowances =
        data.homeAllowances.where((h) => h.sentThisMonth).length;
    final folderUrl = _backupStatus?['rootFolderUrl']?.toString() ??
        'https://drive.google.com/drive/folders/1OIqi7_zP7auHgQoGJP0YYMLIB_KTTKdf';
    final configured = _backupStatus == null || _backupStatus!['configured'] == true;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AurumColors.obsidian,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AurumColors.borderSubtle),
          ),
          child: Column(
            children: [
              Row(
                children: [
                  Expanded(
                    child: _Stat(
                      label: 'Current Salary',
                      value: formatMoney(data.summary.currentSalary, sym),
                    ),
                  ),
                  Expanded(
                    child: _Stat(
                      label: 'Bank Balance',
                      value: formatMoney(data.summary.currentBankBalance, sym),
                      valueColor: AurumColors.gold,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _Stat(
                      label: 'Savings Goals',
                      value: '$completedGoals / ${data.savingsGoals.length} done',
                    ),
                  ),
                  Expanded(
                    child: _Stat(
                      label: 'Settled Debts',
                      value: '$settledDebts / ${data.debts.length} settled',
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _Stat(
                      label: 'EMIs & Bills Paid',
                      value:
                          '$paidEmis/${data.emis.length} EMIs · $paidBills/${data.bills.length} Bills',
                    ),
                  ),
                  Expanded(
                    child: _Stat(
                      label: 'Home & Expenses',
                      value:
                          '$sentAllowances/${data.homeAllowances.length} Sent · ${data.expenses.length} Exp',
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        const Text(
          'Includes Salary, Bank Balance, Completed & Active Savings Goals, Settled & Active Debts, EMIs, Bills, Home Allowance schedules, and itemized Personal Expenses.',
          style: TextStyle(fontSize: 12, color: AurumColors.textSecondary),
        ),
        const SizedBox(height: 16),
        ElevatedButton.icon(
          onPressed: () async {
            await InvoiceService.downloadFullInvoicePdf(data, user);
          },
          icon: const Icon(Icons.picture_as_pdf_rounded, size: 18),
          label: const Text('Download / Print PDF Invoice',
              style: TextStyle(fontWeight: FontWeight.w700)),
          style: ElevatedButton.styleFrom(
            backgroundColor: AurumColors.gold,
            foregroundColor: AurumColors.obsidian,
            padding: const EdgeInsets.symmetric(vertical: 14),
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
        const SizedBox(height: 10),
        OutlinedButton.icon(
          onPressed: () async {
            await InvoiceService.downloadFullStatementCsv(data, user);
          },
          icon: const Icon(Icons.table_chart_outlined, size: 18),
          label: const Text('Export / Share CSV Statement',
              style: TextStyle(fontWeight: FontWeight.w600)),
          style: OutlinedButton.styleFrom(
            foregroundColor: AurumColors.gold,
            side: const BorderSide(color: AurumColors.borderGold),
            padding: const EdgeInsets.symmetric(vertical: 14),
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
        const SizedBox(height: 14),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: AurumColors.obsidian,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AurumColors.borderGold),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Row(
                    children: [
                      Icon(Icons.cloud_upload_outlined,
                          size: 16, color: AurumColors.gold),
                      SizedBox(width: 6),
                      Text('Auto Monthly Drive Backup',
                          style: TextStyle(
                              fontSize: 12, fontWeight: FontWeight.w700)),
                    ],
                  ),
                  InkWell(
                    onTap: () {
                      final uri = Uri.tryParse(folderUrl);
                      if (uri != null) {
                        launchUrl(uri, mode: LaunchMode.externalApplication);
                      }
                    },
                    child: const Text('Open Folder ↗',
                        style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                            color: AurumColors.gold)),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              const Text(
                'On the 1st day of every month, the previous month\'s PDF invoice & CSV statement auto-save into your user folder on Google Drive.',
                style:
                    TextStyle(fontSize: 11, color: AurumColors.textSecondary),
              ),
              if (!configured) ...[
                const SizedBox(height: 6),
                const Text(
                  'Drive credentials are not configured on the backend server yet.',
                  style: TextStyle(fontSize: 11, color: AurumColors.goldSoft),
                ),
              ],
              if (_backupMessage != null) ...[
                const SizedBox(height: 6),
                Text(_backupMessage!,
                    style: const TextStyle(
                        fontSize: 11, color: AurumColors.emeraldLight)),
              ],
              if (_backupError != null) ...[
                const SizedBox(height: 6),
                Text(_backupError!,
                    style: const TextStyle(
                        fontSize: 11, color: AurumColors.roseLight)),
              ],
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: _backingUp ? null : _backupNow,
                icon: const Icon(Icons.cloud_done_outlined, size: 16),
                label: Text(
                  _backingUp
                      ? 'Backing up ${data.month}...'
                      : 'Backup ${data.month} to Drive Now',
                  style: const TextStyle(fontSize: 12),
                ),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AurumColors.textPrimary,
                  side: const BorderSide(color: AurumColors.borderSubtle),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: AurumColors.obsidian,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AurumColors.borderSubtle),
          ),
          child: const Row(
            children: [
              Icon(Icons.description_outlined,
                  size: 16, color: AurumColors.gold),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'You can also download individual invoices directly on any Goal, Debt, EMI, Bill, or Home Allowance card.',
                  style:
                      TextStyle(fontSize: 11, color: AurumColors.textSecondary),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _Stat extends StatelessWidget {
  final String label;
  final String value;
  final Color? valueColor;

  const _Stat({required this.label, required this.value, this.valueColor});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label,
            style: const TextStyle(
                fontSize: 11, color: AurumColors.textSecondary)),
        const SizedBox(height: 2),
        Text(
          value,
          style: TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w700,
            color: valueColor ?? AurumColors.textPrimary,
            fontFeatures: const [FontFeature.tabularFigures()],
          ),
        ),
      ],
    );
  }
}
