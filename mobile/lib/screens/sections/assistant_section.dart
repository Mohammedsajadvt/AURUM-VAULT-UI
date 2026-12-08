import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../theme/aurum_theme.dart';
import '../../widgets/aurum_widgets.dart';

const List<String> _quickPrompts = [
  'Give me my complete monthly financial summary',
  'Identify unnecessary expenses and spending anomalies',
  'Suggest ways to improve my monthly savings',
  'Explain my spending trends and top categories',
  'Which EMI or debt should I prioritize?',
  'Predict my next month balance and low-balance risks',
];

class _ChatMsg {
  final String role; // user | assistant
  final String content;
  final List<String> highlights;

  const _ChatMsg({
    required this.role,
    required this.content,
    this.highlights = const [],
  });
}

class AssistantSection extends StatefulWidget {
  final ApiService api;
  final IntelligenceData intelligence;
  final String activeMonth;

  const AssistantSection({
    super.key,
    required this.api,
    required this.intelligence,
    required this.activeMonth,
  });

  @override
  State<AssistantSection> createState() => _AssistantSectionState();
}

class _AssistantSectionState extends State<AssistantSection> {
  final _inputCtrl = TextEditingController();
  late final List<_ChatMsg> _messages;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    _messages = [
      _ChatMsg(
        role: 'assistant',
        content:
            'Hello! I am your **Aurum Vault AI Financial Assistant**. I analyze your real salary, expenses, EMIs, bills, debts, net worth, and savings goals for **${widget.activeMonth}**.\n\nAsk me anything below or tap a quick audit prompt.',
      ),
    ];
  }

  @override
  void dispose() {
    _inputCtrl.dispose();
    super.dispose();
  }

  Future<void> _ask(String q) async {
    final trimmed = q.trim();
    if (trimmed.isEmpty || _loading) return;
    setState(() {
      _messages.add(_ChatMsg(role: 'user', content: trimmed));
      _inputCtrl.clear();
      _loading = true;
    });
    try {
      final res = await widget.api.askAssistant(trimmed, widget.activeMonth);
      if (mounted) {
        setState(() {
          _messages.add(_ChatMsg(
            role: 'assistant',
            content: res.answer,
            highlights: res.highlights,
          ));
        });
      }
    } catch (err) {
      if (mounted) {
        setState(() {
          _messages.add(_ChatMsg(
            role: 'assistant',
            content: 'Could not analyze right now: $err',
          ));
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  TextSpan _formatRich(String text) {
    final regex = RegExp(r'\*\*([^*]+)\*\*');
    final spans = <InlineSpan>[];
    var last = 0;
    for (final m in regex.allMatches(text)) {
      if (m.start > last) {
        spans.add(TextSpan(text: text.substring(last, m.start)));
      }
      spans.add(TextSpan(
        text: m.group(1),
        style: const TextStyle(
            fontWeight: FontWeight.w700, color: AurumColors.goldSoft),
      ));
      last = m.end;
    }
    if (last < text.length) {
      spans.add(TextSpan(text: text.substring(last)));
    }
    return TextSpan(
      style: const TextStyle(
          fontSize: 12.5, height: 1.5, color: AurumColors.textPrimary),
      children: spans,
    );
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AurumCard(
          borderColor: AurumColors.borderGold,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: AurumColors.goldMuted,
                      borderRadius: BorderRadius.circular(11),
                      border: Border.all(color: AurumColors.borderGold),
                    ),
                    child: const Icon(Icons.smart_toy_outlined,
                        color: AurumColors.gold),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Aurum AI Financial Assistant',
                            style: TextStyle(
                                fontSize: 15, fontWeight: FontWeight.w700)),
                        Text(
                          'Grounded in ${widget.activeMonth} vault · ${widget.intelligence.analytics.anomalies.length} anomalies',
                          style: const TextStyle(
                              fontSize: 11, color: AurumColors.textSecondary),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  AurumBadge(
                    label:
                        'Runway: ${widget.intelligence.savingsPlanner.liquidCoverageMonths} mo',
                  ),
                  AurumBadge(
                    label:
                        'MoM Spend: ${widget.intelligence.analytics.momChangePercent >= 0 ? '+' : ''}${widget.intelligence.analytics.momChangePercent}%',
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: _quickPrompts
                .map((p) => Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ActionChip(
                        avatar: const Icon(Icons.auto_awesome_rounded,
                            size: 13, color: AurumColors.gold),
                        label: Text(p, style: const TextStyle(fontSize: 11)),
                        backgroundColor: AurumColors.surface,
                        side:
                            const BorderSide(color: AurumColors.borderSubtle),
                        onPressed: _loading ? null : () => _ask(p),
                      ),
                    ))
                .toList(),
          ),
        ),
        const SizedBox(height: 12),
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ..._messages.map((m) {
                final isUser = m.role == 'user';
                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Row(
                    mainAxisAlignment: isUser
                        ? MainAxisAlignment.end
                        : MainAxisAlignment.start,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (!isUser) ...[
                        Container(
                          width: 30,
                          height: 30,
                          decoration: BoxDecoration(
                            color: AurumColors.goldMuted,
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(color: AurumColors.borderGold),
                          ),
                          child: const Icon(Icons.smart_toy_outlined,
                              size: 16, color: AurumColors.gold),
                        ),
                        const SizedBox(width: 8),
                      ],
                      Flexible(
                        child: Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: isUser
                                ? AurumColors.gold
                                : AurumColors.obsidian,
                            borderRadius: BorderRadius.circular(14),
                            border: isUser
                                ? null
                                : Border.all(color: AurumColors.borderSubtle),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (isUser)
                                Text(
                                  m.content,
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w600,
                                    color: AurumColors.obsidian,
                                  ),
                                )
                              else
                                Text.rich(_formatRich(m.content)),
                              if (m.highlights.isNotEmpty) ...[
                                const SizedBox(height: 8),
                                Wrap(
                                  spacing: 6,
                                  runSpacing: 6,
                                  children: m.highlights
                                      .map((h) => AurumBadge(label: h))
                                      .toList(),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                );
              }),
              if (_loading)
                const Padding(
                  padding: EdgeInsets.only(bottom: 12),
                  child: Row(
                    children: [
                      SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(
                            strokeWidth: 2, color: AurumColors.gold),
                      ),
                      SizedBox(width: 8),
                      Text('Analyzing your financial data...',
                          style: TextStyle(
                              fontSize: 12, color: AurumColors.textSecondary)),
                    ],
                  ),
                ),
              const Divider(),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _inputCtrl,
                      onSubmitted: (_) => _ask(_inputCtrl.text),
                      decoration: const InputDecoration(
                        hintText: 'Ask about spending, savings, EMIs, forecast...',
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  ElevatedButton(
                    onPressed:
                        _loading ? null : () => _ask(_inputCtrl.text),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AurumColors.gold,
                      foregroundColor: AurumColors.obsidian,
                      padding: const EdgeInsets.symmetric(
                          horizontal: 16, vertical: 14),
                    ),
                    child: const Icon(Icons.send_rounded, size: 18),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }
}
