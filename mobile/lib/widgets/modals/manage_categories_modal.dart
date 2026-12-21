import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../theme/aurum_theme.dart';
import '../../utils/icon_mapper.dart';
import '../aurum_widgets.dart';

Future<void> showManageCategoriesModal({
  required BuildContext context,
  required String type, // EXPENSE | BILL
  required List<CategoryItem> Function() getCategories,
  required String currencySymbol,
  required Future<bool> Function(Map<String, dynamic> payload) onCreate,
  required Future<bool> Function(String id, Map<String, dynamic> payload) onUpdate,
  required Future<bool> Function(String id) onDelete,
}) {
  return showAurumSheet(
    context: context,
    title: type == 'EXPENSE' ? 'Manage Expense Categories' : 'Manage Bill Categories',
    subtitle: 'Create, rename, or remove categories and customize 1-tap quick log amounts.',
    builder: (ctx) => _ManageCategoriesBody(
      type: type,
      getCategories: getCategories,
      currencySymbol: currencySymbol,
      onCreate: onCreate,
      onUpdate: onUpdate,
      onDelete: onDelete,
    ),
  );
}

class _ManageCategoriesBody extends StatefulWidget {
  final String type;
  final List<CategoryItem> Function() getCategories;
  final String currencySymbol;
  final Future<bool> Function(Map<String, dynamic> payload) onCreate;
  final Future<bool> Function(String id, Map<String, dynamic> payload) onUpdate;
  final Future<bool> Function(String id) onDelete;

  const _ManageCategoriesBody({
    required this.type,
    required this.getCategories,
    required this.currencySymbol,
    required this.onCreate,
    required this.onUpdate,
    required this.onDelete,
  });

  @override
  State<_ManageCategoriesBody> createState() => _ManageCategoriesBodyState();
}

class _ManageCategoriesBodyState extends State<_ManageCategoriesBody> {
  final _nameCtrl = TextEditingController();
  final _quickCtrl = TextEditingController();
  final _editNameCtrl = TextEditingController();
  final _editQuickCtrl = TextEditingController();

  late String _icon;
  String? _editingId;
  String _editIcon = 'tag';
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _icon = widget.type == 'BILL' ? 'receipt' : 'tag';
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _quickCtrl.dispose();
    _editNameCtrl.dispose();
    _editQuickCtrl.dispose();
    super.dispose();
  }

  Future<void> _create() async {
    if (_nameCtrl.text.trim().isEmpty) return;
    setState(() => _saving = true);
    try {
      final ok = await widget.onCreate({
        'name': _nameCtrl.text.trim(),
        'type': widget.type,
        'icon': _icon,
        'quickAmount':
            widget.type == 'EXPENSE' ? (double.tryParse(_quickCtrl.text) ?? 0) : 0,
      });
      if (ok && mounted) {
        _nameCtrl.clear();
        _quickCtrl.clear();
        setState(() {
          _icon = widget.type == 'BILL' ? 'receipt' : 'tag';
        });
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _saveEdit(String id) async {
    if (_editNameCtrl.text.trim().isEmpty) return;
    setState(() => _saving = true);
    try {
      final ok = await widget.onUpdate(id, {
        'name': _editNameCtrl.text.trim(),
        'icon': _editIcon,
        'quickAmount': widget.type == 'EXPENSE'
            ? (double.tryParse(_editQuickCtrl.text) ?? 0)
            : 0,
      });
      if (ok && mounted) setState(() => _editingId = null);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = widget
        .getCategories()
        .where((c) => c.type == widget.type)
        .toList();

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
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Add New Category',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: AurumColors.gold,
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _nameCtrl,
                decoration: InputDecoration(
                  hintText: widget.type == 'EXPENSE'
                      ? 'e.g. Gym, Snacks, Parking'
                      : 'e.g. Gas, Water',
                ),
              ),
              if (widget.type == 'EXPENSE') ...[
                const SizedBox(height: 8),
                TextField(
                  controller: _quickCtrl,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: InputDecoration(
                    hintText: 'Quick log ${widget.currencySymbol} (optional)',
                  ),
                ),
              ],
              const SizedBox(height: 10),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: categoryIconOptions.map((opt) {
                  final active = _icon == opt.key;
                  return InkWell(
                    onTap: () => setState(() => _icon = opt.key),
                    borderRadius: BorderRadius.circular(8),
                    child: Container(
                      padding: const EdgeInsets.all(7),
                      decoration: BoxDecoration(
                        color: active ? AurumColors.goldMuted : AurumColors.surface,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: active ? AurumColors.focusBlue : AurumColors.borderSubtle,
                        ),
                      ),
                      child: Icon(
                        opt.icon,
                        size: 16,
                        color: active ? AurumColors.gold : AurumColors.textSecondary,
                      ),
                    ),
                  );
                }).toList(),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: _saving ? null : _create,
                  icon: const Icon(Icons.add_rounded, size: 16),
                  label: const Text('Add Category',
                      style: TextStyle(fontWeight: FontWeight.w700)),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AurumColors.brandBlue,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10)),
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        ...list.map((cat) {
          final isEditing = _editingId == cat.id;
          if (isEditing) {
            return Container(
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AurumColors.obsidian,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AurumColors.borderGold),
              ),
              child: Column(
                children: [
                  TextField(
                    controller: _editNameCtrl,
                    decoration: const InputDecoration(labelText: 'Category Name'),
                  ),
                  if (widget.type == 'EXPENSE') ...[
                    const SizedBox(height: 8),
                    TextField(
                      controller: _editQuickCtrl,
                      keyboardType:
                          const TextInputType.numberWithOptions(decimal: true),
                      decoration:
                          const InputDecoration(labelText: 'Quick Log Amount'),
                    ),
                  ],
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 5,
                    runSpacing: 5,
                    children: categoryIconOptions.map((opt) {
                      final active = _editIcon == opt.key;
                      return InkWell(
                        onTap: () => setState(() => _editIcon = opt.key),
                        child: Container(
                          padding: const EdgeInsets.all(6),
                          decoration: BoxDecoration(
                            color: active ? AurumColors.goldMuted : AurumColors.surface,
                            borderRadius: BorderRadius.circular(6),
                            border: Border.all(
                              color: active
                                  ? AurumColors.focusBlue
                                  : AurumColors.borderSubtle,
                            ),
                          ),
                          child: Icon(opt.icon,
                              size: 14,
                              color: active
                                  ? AurumColors.gold
                                  : AurumColors.textSecondary),
                        ),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      TextButton(
                        onPressed: () => setState(() => _editingId = null),
                        child: const Text('Cancel',
                            style: TextStyle(color: AurumColors.textSecondary)),
                      ),
                      ElevatedButton(
                        onPressed: _saving ? null : () => _saveEdit(cat.id),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AurumColors.brandBlue,
                          foregroundColor: Colors.white,
                        ),
                        child: const Text('Save'),
                      ),
                    ],
                  ),
                ],
              ),
            );
          }

          return Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: AurumColors.obsidian,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AurumColors.borderSubtle),
            ),
            child: Row(
              children: [
                Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    color: AurumColors.goldMuted,
                    borderRadius: BorderRadius.circular(9),
                    border: Border.all(color: AurumColors.borderGold),
                  ),
                  child: Icon(getCategoryIcon(cat.icon, cat.name),
                      size: 16, color: AurumColors.gold),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(cat.name,
                          style: const TextStyle(
                              fontSize: 13, fontWeight: FontWeight.w600)),
                      if (widget.type == 'EXPENSE' && cat.quickAmount > 0)
                        Text(
                          '1-Tap Quick Log: ${widget.currencySymbol}${cat.quickAmount.toStringAsFixed(0)}',
                          style: const TextStyle(
                              fontSize: 11, color: AurumColors.gold),
                        ),
                    ],
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.edit_outlined, size: 17),
                  color: AurumColors.textSecondary,
                  onPressed: () {
                    setState(() {
                      _editingId = cat.id;
                      _editNameCtrl.text = cat.name;
                      _editIcon = cat.icon;
                      _editQuickCtrl.text = cat.quickAmount > 0
                          ? cat.quickAmount.toStringAsFixed(0)
                          : '';
                    });
                  },
                ),
                IconButton(
                  icon: const Icon(Icons.delete_outline_rounded, size: 17),
                  color: AurumColors.textMuted,
                  onPressed: () async {
                    await widget.onDelete(cat.id);
                    if (mounted) setState(() {});
                  },
                ),
              ],
            ),
          );
        }),
      ],
    );
  }
}
