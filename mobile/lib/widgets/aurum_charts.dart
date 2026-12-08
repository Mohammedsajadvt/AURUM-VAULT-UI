import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../theme/aurum_theme.dart';

class ChartPoint {
  final String label;
  final double value;
  final String? sublabel;

  const ChartPoint({
    required this.label,
    required this.value,
    this.sublabel,
  });
}

class TrendAreaChart extends StatefulWidget {
  final List<ChartPoint> points;
  final String currencySymbol;
  final double height;
  final Color strokeColor;
  final String emptyText;

  const TrendAreaChart({
    super.key,
    required this.points,
    required this.currencySymbol,
    this.height = 170,
    this.strokeColor = AurumColors.gold,
    this.emptyText = 'Not enough data yet',
  });

  @override
  State<TrendAreaChart> createState() => _TrendAreaChartState();
}

class _TrendAreaChartState extends State<TrendAreaChart> {
  int? _selectedIndex;

  @override
  Widget build(BuildContext context) {
    if (widget.points.isEmpty) {
      return Container(
        height: 140,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AurumColors.borderSubtle),
        ),
        child: Text(
          widget.emptyText,
          style: const TextStyle(fontSize: 12, color: AurumColors.textMuted),
        ),
      );
    }

    final idx = _selectedIndex != null && _selectedIndex! < widget.points.length
        ? _selectedIndex!
        : widget.points.length - 1;
    final active = widget.points[idx];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Expanded(
              child: Text(
                active.sublabel != null
                    ? '${active.label} · ${active.sublabel}'
                    : active.label,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 12,
                  color: AurumColors.textSecondary,
                ),
              ),
            ),
            Text(
              formatMoney(active.value, widget.currencySymbol),
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: widget.strokeColor,
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        GestureDetector(
          onTapDown: (details) => _selectAt(details.localPosition.dx, context),
          onHorizontalDragUpdate: (details) =>
              _selectAt(details.localPosition.dx, context),
          child: LayoutBuilder(
            builder: (context, constraints) => SizedBox(
              height: widget.height,
              width: double.infinity,
              child: CustomPaint(
                painter: _TrendAreaPainter(
                  points: widget.points,
                  strokeColor: widget.strokeColor,
                  selectedIndex: idx,
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 6),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(widget.points.first.label,
                style: const TextStyle(
                    fontSize: 10, color: AurumColors.textMuted)),
            if (widget.points.length > 2)
              Text(widget.points[widget.points.length ~/ 2].label,
                  style: const TextStyle(
                      fontSize: 10, color: AurumColors.textMuted)),
            Text(widget.points.last.label,
                style: const TextStyle(
                    fontSize: 10, color: AurumColors.textMuted)),
          ],
        ),
      ],
    );
  }

  void _selectAt(double dx, BuildContext context) {
    final box = context.findRenderObject() as RenderBox?;
    if (box == null || widget.points.length <= 1) return;
    final width = box.size.width;
    if (width <= 0) return;
    final ratio = (dx / width).clamp(0.0, 1.0);
    final newIdx = (ratio * (widget.points.length - 1)).round();
    if (newIdx != _selectedIndex) {
      setState(() => _selectedIndex = newIdx);
    }
  }
}

class _TrendAreaPainter extends CustomPainter {
  final List<ChartPoint> points;
  final Color strokeColor;
  final int selectedIndex;

  _TrendAreaPainter({
    required this.points,
    required this.strokeColor,
    required this.selectedIndex,
  });

  @override
  void paint(Canvas canvas, Size size) {
    const padX = 12.0;
    const padY = 14.0;
    final values = points.map((p) => p.value).toList();
    final minVal = math.min(values.reduce(math.min), 0.0);
    final maxVal = math.max(values.reduce(math.max), 1.0);
    final range = math.max(1.0, maxVal - minVal);

    final gridPaint = Paint()
      ..color = Colors.white.withOpacity(0.06)
      ..strokeWidth = 1;
    for (final pct in [0.25, 0.5, 0.75]) {
      final y = padY + pct * (size.height - padY * 2);
      canvas.drawLine(Offset(padX, y), Offset(size.width - padX, y), gridPaint);
    }

    final coords = <Offset>[];
    for (var i = 0; i < points.length; i++) {
      final x = points.length == 1
          ? size.width / 2
          : padX + (i / (points.length - 1)) * (size.width - padX * 2);
      final y = padY +
          (1 - (points[i].value - minVal) / range) * (size.height - padY * 2);
      coords.add(Offset(x, y));
    }

    if (coords.length > 1) {
      final linePath = Path()..moveTo(coords.first.dx, coords.first.dy);
      for (var i = 1; i < coords.length; i++) {
        linePath.lineTo(coords[i].dx, coords[i].dy);
      }

      final areaPath = Path.from(linePath)
        ..lineTo(coords.last.dx, size.height - padY)
        ..lineTo(coords.first.dx, size.height - padY)
        ..close();

      final areaPaint = Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            strokeColor.withOpacity(0.32),
            strokeColor.withOpacity(0.02),
          ],
        ).createShader(Rect.fromLTWH(0, 0, size.width, size.height));
      canvas.drawPath(areaPath, areaPaint);

      final linePaint = Paint()
        ..color = strokeColor
        ..strokeWidth = 2.4
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round;
      canvas.drawPath(linePath, linePaint);
    }

    for (var i = 0; i < coords.length; i++) {
      final isSelected = i == selectedIndex;
      canvas.drawCircle(
        coords[i],
        isSelected ? 5.5 : 3.2,
        Paint()..color = isSelected ? AurumColors.goldSoft : strokeColor,
      );
      canvas.drawCircle(
        coords[i],
        isSelected ? 5.5 : 3.2,
        Paint()
          ..color = AurumColors.obsidian
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.5,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _TrendAreaPainter oldDelegate) =>
      oldDelegate.points != points || oldDelegate.selectedIndex != selectedIndex;
}

class BarItem {
  final String label;
  final double value;
  final String? note;

  const BarItem({required this.label, required this.value, this.note});
}

class BarComparisonChart extends StatelessWidget {
  final List<BarItem> bars;
  final String currencySymbol;
  final String emptyText;

  const BarComparisonChart({
    super.key,
    required this.bars,
    required this.currencySymbol,
    this.emptyText = 'No spending data yet',
  });

  @override
  Widget build(BuildContext context) {
    if (bars.isEmpty) {
      return Container(
        height: 140,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AurumColors.borderSubtle),
        ),
        child: Text(
          emptyText,
          style: const TextStyle(fontSize: 12, color: AurumColors.textMuted),
        ),
      );
    }

    final maxVal = bars.map((b) => b.value).fold<double>(1.0, math.max);

    return SizedBox(
      height: 190,
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: bars.map((b) {
            final pct = (b.value / maxVal).clamp(0.0, 1.0);
            return Container(
              width: bars.length <= 6 ? 64 : 44,
              margin: const EdgeInsets.symmetric(horizontal: 4),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  Text(
                    formatMoney(b.value, currencySymbol),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 9,
                      color: AurumColors.textSecondary,
                      fontFeatures: [FontFeature.tabularFigures()],
                    ),
                  ),
                  const SizedBox(height: 4),
                  Expanded(
                    child: Align(
                      alignment: Alignment.bottomCenter,
                      child: FractionallySizedBox(
                        heightFactor: math.max(0.06, pct),
                        child: Container(
                          width: double.infinity,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(8),
                            gradient: LinearGradient(
                              begin: Alignment.bottomCenter,
                              end: Alignment.topCenter,
                              colors: [
                                AurumColors.gold.withOpacity(0.55),
                                AurumColors.goldBright,
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    b.label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w600,
                      color: AurumColors.textSecondary,
                    ),
                  ),
                ],
              ),
            );
          }).toList(),
        ),
      ),
    );
  }
}

class DonutSlice {
  final String label;
  final double value;

  const DonutSlice({required this.label, required this.value});
}

class DonutBreakdownChart extends StatelessWidget {
  final List<DonutSlice> slices;
  final String currencySymbol;
  final String centerLabel;
  final String centerValue;

  const DonutBreakdownChart({
    super.key,
    required this.slices,
    required this.currencySymbol,
    required this.centerLabel,
    required this.centerValue,
  });

  static const List<Color> palette = [
    Color(0xFFD4AF37),
    Color(0xFFF5DFA0),
    Color(0xFFA1A1AA),
    Color(0xFF10B981),
    Color(0xFF38BDF8),
    Color(0xFFF59E0B),
    Color(0xFFFB7185),
  ];

  @override
  Widget build(BuildContext context) {
    final active = slices.where((s) => s.value > 0).toList();
    if (active.isEmpty) {
      return Container(
        height: 140,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AurumColors.borderSubtle),
        ),
        child: const Text(
          'No breakdown available yet',
          style: TextStyle(fontSize: 12, color: AurumColors.textMuted),
        ),
      );
    }

    final total = active.fold<double>(0, (sum, s) => sum + s.value);

    return Column(
      children: [
        SizedBox(
          height: 150,
          width: 150,
          child: Stack(
            alignment: Alignment.center,
            children: [
              CustomPaint(
                size: const Size(150, 150),
                painter: _DonutPainter(slices: active, total: total),
              ),
              Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    centerLabel,
                    style: const TextStyle(
                        fontSize: 10, color: AurumColors.textSecondary),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    centerValue,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: AurumColors.textPrimary,
                      fontFeatures: [FontFeature.tabularFigures()],
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Column(
          children: List.generate(active.length, (i) {
            final s = active[i];
            final pct = total > 0 ? ((s.value / total) * 100).round() : 0;
            final color = palette[i % palette.length];
            return Padding(
              padding: const EdgeInsets.symmetric(vertical: 3),
              child: Row(
                children: [
                  Container(
                    width: 10,
                    height: 10,
                    decoration: BoxDecoration(
                      color: color,
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      s.label,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                          fontSize: 12, color: AurumColors.textSecondary),
                    ),
                  ),
                  Text(
                    '${formatMoney(s.value, currencySymbol)} ($pct%)',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: AurumColors.textPrimary,
                      fontFeatures: [FontFeature.tabularFigures()],
                    ),
                  ),
                ],
              ),
            );
          }),
        ),
      ],
    );
  }
}

class _DonutPainter extends CustomPainter {
  final List<DonutSlice> slices;
  final double total;

  _DonutPainter({required this.slices, required this.total});

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = math.min(size.width, size.height) / 2 - 10;
    const strokeWidth = 18.0;
    final rect = Rect.fromCircle(center: center, radius: radius);

    var startAngle = -math.pi / 2;
    for (var i = 0; i < slices.length; i++) {
      final sweep = total > 0 ? (slices[i].value / total) * math.pi * 2 : 0.0;
      final paint = Paint()
        ..color =
            DonutBreakdownChart.palette[i % DonutBreakdownChart.palette.length]
        ..style = PaintingStyle.stroke
        ..strokeWidth = strokeWidth;
      canvas.drawArc(rect, startAngle, sweep - 0.02, false, paint);
      startAngle += sweep;
    }
  }

  @override
  bool shouldRepaint(covariant _DonutPainter oldDelegate) =>
      oldDelegate.slices != slices;
}
