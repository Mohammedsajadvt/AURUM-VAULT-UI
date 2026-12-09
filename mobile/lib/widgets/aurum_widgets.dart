import 'package:flutter/material.dart';
import '../theme/aurum_theme.dart';

class AurumCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color? borderColor;
  final Gradient? gradient;
  final VoidCallback? onTap;

  const AurumCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.borderColor,
    this.gradient,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final content = Container(
      padding: padding,
      decoration: BoxDecoration(
        color: gradient == null ? AurumColors.surface : null,
        gradient: gradient,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: borderColor ?? AurumColors.borderSubtle,
        ),
      ),
      child: child,
    );

    if (onTap == null) return content;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(18),
        child: content,
      ),
    );
  }
}

class AurumBadge extends StatelessWidget {
  final String label;
  final Color color;
  final Color? bgColor;
  final Color? borderColor;

  const AurumBadge({
    super.key,
    required this.label,
    this.color = AurumColors.gold,
    this.bgColor,
    this.borderColor,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bgColor ?? color.withOpacity(0.14),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: borderColor ?? color.withOpacity(0.35)),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontSize: 10,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.3,
          fontFeatures: const [FontFeature.tabularFigures()],
        ),
      ),
    );
  }
}

class AurumProgressBar extends StatelessWidget {
  final double percent; // 0 to 100
  final Color color;
  final double height;

  const AurumProgressBar({
    super.key,
    required this.percent,
    this.color = AurumColors.gold,
    this.height = 7,
  });

  @override
  Widget build(BuildContext context) {
    final clamped = (percent.isFinite ? percent : 0.0).clamp(0.0, 100.0) / 100;
    return ClipRRect(
      borderRadius: BorderRadius.circular(999),
      child: Container(
        height: height,
        width: double.infinity,
        color: AurumColors.obsidian,
        child: FractionallySizedBox(
          alignment: Alignment.centerLeft,
          widthFactor: clamped,
          child: Container(
            decoration: BoxDecoration(
              color: color,
              borderRadius: BorderRadius.circular(999),
            ),
          ),
        ),
      ),
    );
  }
}

Future<T?> showAurumSheet<T>({
  required BuildContext context,
  required String title,
  String? subtitle,
  required Widget Function(BuildContext sheetContext) builder,
}) {
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: AurumColors.surface,
    builder: (ctx) {
      final bottomInset = MediaQuery.of(ctx).viewInsets.bottom;
      return Padding(
        padding: EdgeInsets.only(bottom: bottomInset),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  margin: const EdgeInsets.only(bottom: 14),
                  decoration: BoxDecoration(
                    color: Colors.white24,
                    borderRadius: BorderRadius.circular(999),
                  ),
                ),
              ),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          style: const TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w700,
                            color: AurumColors.textPrimary,
                          ),
                        ),
                        if (subtitle != null && subtitle.isNotEmpty) ...[
                          const SizedBox(height: 3),
                          Text(
                            subtitle,
                            style: const TextStyle(
                              fontSize: 12,
                              color: AurumColors.textSecondary,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(ctx).pop(),
                    icon: const Icon(Icons.close_rounded,
                        color: AurumColors.textSecondary, size: 20),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              builder(ctx),
            ],
          ),
        ),
      );
    },
  );
}

String currentDateIso() {
  final now = DateTime.now();
  return '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
}

Future<String?> pickAurumDate(BuildContext context, String initialIso) async {
  DateTime initial = DateTime.now();
  try {
    if (initialIso.length >= 10) {
      initial = DateTime.parse(initialIso.substring(0, 10));
    }
  } catch (_) {}

  final picked = await showDatePicker(
    context: context,
    initialDate: initial,
    firstDate: DateTime(2015),
    lastDate: DateTime(2040),
    builder: (ctx, child) => Theme(
      data: Theme.of(ctx).copyWith(
        colorScheme: const ColorScheme.dark(
          primary: AurumColors.gold,
          onPrimary: AurumColors.obsidian,
          surface: AurumColors.surface,
          onSurface: AurumColors.textPrimary,
        ),
      ),
      child: child!,
    ),
  );
  if (picked == null) return null;
  return '${picked.year}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
}

Future<String?> pickAurumMonth(BuildContext context, String initialMonth) async {
  int year = DateTime.now().year;
  int month = DateTime.now().month;
  final parts = initialMonth.split('-');
  if (parts.length == 2) {
    year = int.tryParse(parts[0]) ?? year;
    month = int.tryParse(parts[1]) ?? month;
  }

  return showDialog<String>(
    context: context,
    builder: (ctx) {
      var tempYear = year;
      var tempMonth = month;
      const months = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
      ];
      return StatefulBuilder(
        builder: (ctx, setState) => AlertDialog(
          title: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              IconButton(
                onPressed: () => setState(() => tempYear -= 1),
                icon: const Icon(Icons.chevron_left_rounded),
              ),
              Text('$tempYear', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
              IconButton(
                onPressed: () => setState(() => tempYear += 1),
                icon: const Icon(Icons.chevron_right_rounded),
              ),
            ],
          ),
          content: Wrap(
            spacing: 8,
            runSpacing: 8,
            children: List.generate(12, (idx) {
              final m = idx + 1;
              final selected = m == tempMonth;
              return ChoiceChip(
                label: Text(months[idx]),
                selected: selected,
                selectedColor: AurumColors.gold,
                labelStyle: TextStyle(
                  color: selected ? AurumColors.obsidian : AurumColors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
                onSelected: (_) {
                  tempMonth = m;
                  Navigator.of(ctx).pop(
                    '$tempYear-${tempMonth.toString().padLeft(2, '0')}',
                  );
                },
              );
            }),
          ),
        ),
      );
    },
  );
}
