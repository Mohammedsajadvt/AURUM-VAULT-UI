import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../theme/aurum_theme.dart';
import '../aurum_widgets.dart';

const List<Map<String, String>> _currencies = [
  {'code': 'INR', 'symbol': '₹', 'label': 'INR (₹)'},
  {'code': 'USD', 'symbol': r'$', 'label': r'USD ($)'},
  {'code': 'AED', 'symbol': 'AED ', 'label': 'AED'},
  {'code': 'EUR', 'symbol': '€', 'label': 'EUR (€)'},
  {'code': 'GBP', 'symbol': '£', 'label': 'GBP (£)'},
];

Future<void> showProfileModal({
  required BuildContext context,
  required FinanceProfile profile,
  required Future<bool> Function(Map<String, dynamic> payload) onSave,
}) {
  return showAurumSheet(
    context: context,
    title: 'Salary & Bank Balance Setup',
    subtitle: 'Configure your monthly income, liquid bank balance, and savings target.',
    builder: (ctx) => _ProfileForm(profile: profile, onSave: onSave),
  );
}

class _ProfileForm extends StatefulWidget {
  final FinanceProfile profile;
  final Future<bool> Function(Map<String, dynamic> payload) onSave;

  const _ProfileForm({required this.profile, required this.onSave});

  @override
  State<_ProfileForm> createState() => _ProfileFormState();
}

class _ProfileFormState extends State<_ProfileForm> {
  late final TextEditingController _ownerCtrl;
  late final TextEditingController _salaryCtrl;
  late final TextEditingController _balanceCtrl;
  late final TextEditingController _targetCtrl;
  late final TextEditingController _salaryDayCtrl;

  late String _currency;
  late String _currencySymbol;
  late bool _salaryIsFlexible;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _ownerCtrl = TextEditingController(text: widget.profile.ownerName);
    _salaryCtrl = TextEditingController(
      text: widget.profile.currentSalary > 0
          ? widget.profile.currentSalary.toStringAsFixed(0)
          : '',
    );
    _balanceCtrl = TextEditingController(
      text: widget.profile.currentBankBalance != 0
          ? widget.profile.currentBankBalance.toStringAsFixed(0)
          : '',
    );
    _targetCtrl = TextEditingController(
      text: widget.profile.monthlySavingsTarget > 0
          ? widget.profile.monthlySavingsTarget.toStringAsFixed(0)
          : '',
    );
    _salaryDayCtrl = TextEditingController(
      text: (widget.profile.salaryDay > 0 ? widget.profile.salaryDay : 5)
          .toString(),
    );
    _currency = widget.profile.currency;
    _currencySymbol = widget.profile.currencySymbol;
    _salaryIsFlexible = widget.profile.salaryIsFlexible;
  }

  @override
  void dispose() {
    _ownerCtrl.dispose();
    _salaryCtrl.dispose();
    _balanceCtrl.dispose();
    _targetCtrl.dispose();
    _salaryDayCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() => _saving = true);
    try {
      final day = (int.tryParse(_salaryDayCtrl.text.trim()) ?? 5).clamp(1, 31);
      final ok = await widget.onSave({
        'ownerName':
            _ownerCtrl.text.trim().isEmpty ? 'Personal Vault' : _ownerCtrl.text.trim(),
        'currency': _currency,
        'currencySymbol': _currencySymbol,
        'currentSalary': double.tryParse(_salaryCtrl.text.trim()) ?? 0,
        'salaryDay': day,
        'salaryIsFlexible': _salaryIsFlexible,
        'currentBankBalance': double.tryParse(_balanceCtrl.text.trim()) ?? 0,
        'monthlySavingsTarget': double.tryParse(_targetCtrl.text.trim()) ?? 0,
      });
      if (ok && mounted) Navigator.of(context).pop();
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final dayLabel = _salaryDayCtrl.text.trim().isEmpty ? '5' : _salaryDayCtrl.text.trim();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          controller: _ownerCtrl,
          decoration: const InputDecoration(
            labelText: 'Vault / Account Name',
            hintText: 'Personal Vault',
          ),
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          value: _currencies.any((c) => c['code'] == _currency) ? _currency : 'INR',
          dropdownColor: AurumColors.elevated,
          decoration: const InputDecoration(labelText: 'Currency'),
          items: _currencies
              .map((c) => DropdownMenuItem(
                    value: c['code'],
                    child: Text(c['label']!),
                  ))
              .toList(),
          onChanged: (val) {
            if (val == null) return;
            final found = _currencies.firstWhere((c) => c['code'] == val);
            setState(() {
              _currency = val;
              _currencySymbol = found['symbol']!;
            });
          },
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _salaryCtrl,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: InputDecoration(
                  labelText: 'Monthly Salary ($_currencySymbol)',
                  hintText: '0',
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: TextField(
                controller: _balanceCtrl,
                keyboardType: const TextInputType.numberWithOptions(
                    decimal: true, signed: true),
                decoration: InputDecoration(
                  labelText: 'Bank Balance ($_currencySymbol)',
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
              child: TextField(
                controller: _targetCtrl,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: InputDecoration(
                  labelText: 'Savings Target ($_currencySymbol)',
                  hintText: '0',
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: TextField(
                controller: _salaryDayCtrl,
                keyboardType: TextInputType.number,
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(
                  labelText: _salaryIsFlexible
                      ? 'After Day (1-31)'
                      : 'Fixed Day (1-31)',
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Container(
          decoration: BoxDecoration(
            color: AurumColors.obsidian,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AurumColors.borderSubtle),
          ),
          child: CheckboxListTile(
            value: _salaryIsFlexible,
            onChanged: (v) => setState(() => _salaryIsFlexible = v ?? true),
            controlAffinity: ListTileControlAffinity.leading,
            title: Text(
              'Flexible salary credit date (after day $dayLabel)',
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
            ),
            subtitle: Text(
              'EMIs due on or before day $dayLabel check against your current balance; remaining dues calculate against post-salary balance until you press "Mark Credited".',
              style: const TextStyle(fontSize: 11, color: AurumColors.textSecondary),
            ),
          ),
        ),
        const SizedBox(height: 18),
        Row(
          mainAxisAlignment: MainAxisAlignment.end,
          children: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Cancel', style: TextStyle(color: AurumColors.textSecondary)),
            ),
            const SizedBox(width: 8),
            ElevatedButton(
              onPressed: _saving ? null : _submit,
              style: ElevatedButton.styleFrom(
                backgroundColor: AurumColors.gold,
                foregroundColor: AurumColors.obsidian,
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              ),
              child: Text(
                _saving ? 'Saving...' : 'Save Snapshot',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
      ],
    );
  }
}
