import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../theme/aurum_theme.dart';
import '../../widgets/aurum_widgets.dart';

const Map<String, Map<String, dynamic>> _hobbyCategoryMeta = {
  'MOVIE': {'label': 'Movies', 'icon': Icons.movie_outlined},
  'TRAVEL': {'label': 'Travel', 'icon': Icons.flight_takeoff_rounded},
  'SERIES': {'label': 'Series', 'icon': Icons.tv_rounded},
  'BOOK': {'label': 'Books', 'icon': Icons.menu_book_rounded},
  'GAME': {'label': 'Games', 'icon': Icons.sports_esports_rounded},
  'OTHER': {'label': 'Other', 'icon': Icons.auto_awesome_rounded},
};

const Map<String, String> _statusLabels = {
  'COMPLETED': 'Completed',
  'IN_PROGRESS': 'In Progress',
  'WISHLIST': 'Wishlist',
};

class HobbyTrackerSection extends StatefulWidget {
  final ApiService api;
  final String currencySymbol;

  const HobbyTrackerSection({
    super.key,
    required this.api,
    required this.currencySymbol,
  });

  @override
  State<HobbyTrackerSection> createState() => _HobbyTrackerSectionState();
}

class _HobbyTrackerSectionState extends State<HobbyTrackerSection> {
  List<HobbyItem> _items = [];
  bool _loading = true;
  String? _error;

  String _filterCat = 'ALL';
  String _filterStatus = 'ALL';
  String _search = '';

  @override
  void initState() {
    super.initState();
    _loadHobbies();
  }

  Future<void> _loadHobbies() async {
    setState(() => _loading = true);
    try {
      final list = await widget.api.listHobbies();
      if (mounted) {
        setState(() {
          _items = list;
          _error = null;
        });
      }
    } catch (err) {
      if (mounted) setState(() => _error = err.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _cycleStatus(HobbyItem item) async {
    final next = item.status == 'WISHLIST'
        ? 'IN_PROGRESS'
        : item.status == 'IN_PROGRESS'
            ? 'COMPLETED'
            : 'WISHLIST';
    try {
      final updated =
          await widget.api.updateHobby(item.id, {'status': next});
      if (mounted) {
        setState(() {
          _items = _items.map((x) => x.id == item.id ? updated : x).toList();
        });
      }
    } catch (err) {
      if (mounted) setState(() => _error = err.toString());
    }
  }

  Future<void> _deleteHobby(String id) async {
    try {
      await widget.api.deleteHobby(id);
      if (mounted) {
        setState(() => _items = _items.where((x) => x.id != id).toList());
      }
    } catch (err) {
      if (mounted) setState(() => _error = err.toString());
    }
  }

  Future<void> _openUrl(String url) async {
    final uri = Uri.tryParse(url);
    if (uri != null) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  void _openHobbyModal([HobbyItem? existing]) {
    var category = existing?.category ?? 'MOVIE';
    var status = existing?.status ?? 'COMPLETED';
    final searchCtrl = TextEditingController();
    final titleCtrl = TextEditingController(text: existing?.title ?? '');
    final subtitleCtrl = TextEditingController(text: existing?.subtitle ?? '');
    final imageCtrl = TextEditingController(text: existing?.imageUrl ?? '');
    final spentCtrl = TextEditingController(
        text: existing != null && existing.spentAmount > 0
            ? existing.spentAmount.toStringAsFixed(0)
            : '');
    final noteCtrl = TextEditingController(text: existing?.note ?? '');
    var sourceUrl = existing?.sourceUrl ?? '';
    var date = existing?.date.isNotEmpty == true
        ? existing!.date
        : DateTime.now().toIso8601String().substring(0, 10);
    var rating = existing?.rating ?? 5;
    var searching = false;
    var saving = false;
    var searchResults = <HobbySearchResult>[];
    String? searchMsg;

    showAurumSheet(
      context: context,
      title: existing != null
          ? 'Edit Hobby Entry'
          : 'Add Hobby with Live Web Search',
      subtitle:
          'Search movies, travel destinations, series, or books and attach their image.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: _hobbyCategoryMeta.entries.map((entry) {
                final active = category == entry.key;
                return ChoiceChip(
                  avatar: Icon(entry.value['icon'] as IconData,
                      size: 14,
                      color: active ? AurumColors.obsidian : AurumColors.gold),
                  label: Text(entry.value['label'] as String,
                      style: const TextStyle(fontSize: 11)),
                  selected: active,
                  selectedColor: AurumColors.gold,
                  backgroundColor: AurumColors.obsidian,
                  labelStyle: TextStyle(
                    color:
                        active ? AurumColors.obsidian : AurumColors.textPrimary,
                  ),
                  onSelected: (_) => setModalState(() {
                    category = entry.key;
                    searchResults = [];
                  }),
                );
              }).toList(),
            ),
            const SizedBox(height: 12),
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
                          Icon(Icons.public_rounded,
                              size: 15, color: AurumColors.gold),
                          SizedBox(width: 6),
                          Text('Live Internet Lookup',
                              style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: AurumColors.gold)),
                        ],
                      ),
                      InkWell(
                        onTap: () => _openUrl(
                          'https://www.google.com/search?q=${Uri.encodeComponent('${searchCtrl.text.isNotEmpty ? searchCtrl.text : titleCtrl.text} ${category.toLowerCase()}')}',
                        ),
                        child: const Text('Open Google ↗',
                            style: TextStyle(
                                fontSize: 11,
                                color: AurumColors.textSecondary)),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: searchCtrl,
                          decoration: const InputDecoration(
                            hintText: 'Search movie, place, book...',
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      ElevatedButton(
                        onPressed: searching
                            ? null
                            : () async {
                                final q = searchCtrl.text.trim();
                                if (q.isEmpty) return;
                                setModalState(() {
                                  searching = true;
                                  searchMsg = null;
                                });
                                try {
                                  final res = await widget.api
                                      .searchHobbies(q, category);
                                  setModalState(() {
                                    searchResults = res;
                                    if (res.isEmpty) {
                                      searchMsg =
                                          'No automatic match found — try another spelling.';
                                    }
                                  });
                                } catch (e) {
                                  setModalState(
                                      () => searchMsg = e.toString());
                                } finally {
                                  setModalState(() => searching = false);
                                }
                              },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AurumColors.gold,
                          foregroundColor: AurumColors.obsidian,
                        ),
                        child: Text(searching ? '...' : 'Search',
                            style: const TextStyle(
                                fontSize: 12, fontWeight: FontWeight.w700)),
                      ),
                    ],
                  ),
                  if (searchMsg != null) ...[
                    const SizedBox(height: 6),
                    Text(searchMsg!,
                        style: const TextStyle(
                            fontSize: 11, color: AurumColors.textSecondary)),
                  ],
                  if (searchResults.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    SizedBox(
                      height: 150,
                      child: ListView.builder(
                        itemCount: searchResults.length,
                        itemBuilder: (_, i) {
                          final r = searchResults[i];
                          return ListTile(
                            dense: true,
                            contentPadding: EdgeInsets.zero,
                            leading: r.imageUrl.isNotEmpty
                                ? ClipRRect(
                                    borderRadius: BorderRadius.circular(6),
                                    child: Image.network(
                                      r.imageUrl,
                                      width: 36,
                                      height: 48,
                                      fit: BoxFit.cover,
                                      errorBuilder: (_, __, ___) =>
                                          const Icon(Icons.image_outlined),
                                    ),
                                  )
                                : const Icon(Icons.image_outlined),
                            title: Text(r.title,
                                style: const TextStyle(
                                    fontSize: 12, fontWeight: FontWeight.w700)),
                            subtitle: Text(
                              r.subtitle.isNotEmpty ? r.subtitle : r.source,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 11),
                            ),
                            onTap: () => setModalState(() {
                              titleCtrl.text = r.title;
                              subtitleCtrl.text = r.subtitle;
                              imageCtrl.text = r.imageUrl;
                              sourceUrl = r.sourceUrl.isNotEmpty
                                  ? r.sourceUrl
                                  : r.googleSearchUrl;
                              if (r.summary.isNotEmpty &&
                                  noteCtrl.text.trim().isEmpty) {
                                noteCtrl.text = r.summary;
                              }
                            }),
                          );
                        },
                      ),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: titleCtrl,
              decoration: const InputDecoration(
                  labelText: 'Title', hintText: 'Movie name or travel place'),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: DropdownButtonFormField<String>(
                    value: status,
                    dropdownColor: AurumColors.elevated,
                    decoration: const InputDecoration(labelText: 'Status'),
                    items: const [
                      DropdownMenuItem(
                          value: 'COMPLETED', child: Text('Completed')),
                      DropdownMenuItem(
                          value: 'IN_PROGRESS', child: Text('In Progress')),
                      DropdownMenuItem(
                          value: 'WISHLIST', child: Text('Wishlist')),
                    ],
                    onChanged: (v) {
                      if (v != null) setModalState(() => status = v);
                    },
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: InkWell(
                    onTap: () async {
                      final picked = await pickAurumDate(ctx, date);
                      if (picked != null) setModalState(() => date = picked);
                    },
                    child: InputDecorator(
                      decoration: const InputDecoration(labelText: 'Date'),
                      child: Text(date, style: const TextStyle(fontSize: 13)),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                    decoration: BoxDecoration(
                      color: AurumColors.obsidian,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AurumColors.borderSubtle),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: List.generate(5, (i) {
                        final n = i + 1;
                        return InkWell(
                          onTap: () => setModalState(
                              () => rating = (rating == n ? 0 : n)),
                          child: Icon(
                            Icons.star_rounded,
                            size: 20,
                            color: n <= rating
                                ? AurumColors.gold
                                : AurumColors.textMuted,
                          ),
                        );
                      }),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    controller: spentCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(
                        labelText: 'Cost (${widget.currencySymbol})',
                        hintText: '0'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            TextField(
              controller: subtitleCtrl,
              decoration: const InputDecoration(
                  labelText: 'Subtitle / Location / Year'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: imageCtrl,
              decoration:
                  const InputDecoration(labelText: 'Image URL (optional)'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: noteCtrl,
              maxLines: 2,
              decoration: const InputDecoration(labelText: 'Notes / Review'),
            ),
            const SizedBox(height: 14),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      if (titleCtrl.text.trim().isEmpty) return;
                      setModalState(() => saving = true);
                      try {
                        final payload = {
                          'title': titleCtrl.text.trim(),
                          'category': category,
                          'status': status,
                          'imageUrl': imageCtrl.text.trim(),
                          'subtitle': subtitleCtrl.text.trim(),
                          'date': date,
                          'rating': rating,
                          'spentAmount':
                              double.tryParse(spentCtrl.text.trim()) ?? 0,
                          'sourceUrl': sourceUrl.isNotEmpty
                              ? sourceUrl
                              : 'https://www.google.com/search?q=${Uri.encodeComponent(titleCtrl.text.trim())}',
                          'note': noteCtrl.text.trim(),
                        };
                        if (existing != null) {
                          final updated = await widget.api
                              .updateHobby(existing.id, payload);
                          setState(() {
                            _items = _items
                                .map((x) => x.id == existing.id ? updated : x)
                                .toList();
                          });
                        } else {
                          final created = await widget.api.createHobby(payload);
                          setState(() => _items = [created, ..._items]);
                        }
                        if (ctx.mounted) Navigator.of(ctx).pop();
                      } catch (err) {
                        if (mounted) setState(() => _error = err.toString());
                      } finally {
                        if (ctx.mounted) setModalState(() => saving = false);
                      }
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
                        ? 'Update Hobby'
                        : 'Save Hobby',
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
    final sym = widget.currencySymbol;
    final filtered = _items.where((item) {
      if (_filterCat != 'ALL' && item.category != _filterCat) return false;
      if (_filterStatus != 'ALL' && item.status != _filterStatus) return false;
      if (_search.trim().isNotEmpty) {
        final q = _search.toLowerCase();
        return item.title.toLowerCase().contains(q) ||
            item.subtitle.toLowerCase().contains(q) ||
            item.note.toLowerCase().contains(q);
      }
      return true;
    }).toList();

    final moviesWatched = _items
        .where((i) => i.category == 'MOVIE' && i.status == 'COMPLETED')
        .length;
    final placesTraveled = _items
        .where((i) => i.category == 'TRAVEL' && i.status == 'COMPLETED')
        .length;
    final wishlistCount = _items.where((i) => i.status == 'WISHLIST').length;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AurumCard(
          borderColor: AurumColors.borderGold,
          child: Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: AurumColors.goldMuted,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AurumColors.borderGold),
                ),
                child: const Icon(Icons.movie_filter_outlined,
                    color: AurumColors.gold),
              ),
              const SizedBox(width: 12),
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Hobby Tracker',
                        style: TextStyle(
                            fontSize: 16, fontWeight: FontWeight.w700)),
                    Text('Movies, travel, books & wishlist with web search',
                        style: TextStyle(
                            fontSize: 11, color: AurumColors.textSecondary)),
                  ],
                ),
              ),
              ElevatedButton.icon(
                onPressed: () => _openHobbyModal(),
                icon: const Icon(Icons.add_rounded, size: 15),
                label: const Text('Add',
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
        const SizedBox(height: 10),
        Row(
          children: [
            _MiniKpi('Total', _items.length.toString()),
            const SizedBox(width: 8),
            _MiniKpi('Movies', moviesWatched.toString(),
                color: AurumColors.gold),
            const SizedBox(width: 8),
            _MiniKpi('Travel', placesTraveled.toString()),
            const SizedBox(width: 8),
            _MiniKpi('Wishlist', wishlistCount.toString()),
          ],
        ),
        if (_error != null) ...[
          const SizedBox(height: 10),
          AurumCard(
            borderColor: AurumColors.borderGold,
            child: Text(_error!,
                style: const TextStyle(
                    fontSize: 12, color: AurumColors.goldSoft)),
          ),
        ],
        const SizedBox(height: 10),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: ['ALL', ..._hobbyCategoryMeta.keys].map((c) {
              final active = _filterCat == c;
              final label = c == 'ALL'
                  ? 'All'
                  : (_hobbyCategoryMeta[c]?['label'] as String? ?? c);
              return Padding(
                padding: const EdgeInsets.only(right: 6),
                child: ChoiceChip(
                  label: Text(label),
                  selected: active,
                  selectedColor: AurumColors.gold,
                  backgroundColor: AurumColors.surface,
                  labelStyle: TextStyle(
                    fontSize: 11,
                    color: active
                        ? AurumColors.obsidian
                        : AurumColors.textPrimary,
                  ),
                  onSelected: (_) => setState(() => _filterCat = c),
                ),
              );
            }).toList(),
          ),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: TextField(
                onChanged: (v) => setState(() => _search = v),
                decoration: const InputDecoration(
                  hintText: 'Filter hobbies...',
                  prefixIcon: Icon(Icons.search_rounded, size: 18),
                ),
              ),
            ),
            const SizedBox(width: 8),
            DropdownButton<String>(
              value: _filterStatus,
              dropdownColor: AurumColors.elevated,
              items: const [
                DropdownMenuItem(value: 'ALL', child: Text('All Status')),
                DropdownMenuItem(value: 'COMPLETED', child: Text('Completed')),
                DropdownMenuItem(
                    value: 'IN_PROGRESS', child: Text('In Progress')),
                DropdownMenuItem(value: 'WISHLIST', child: Text('Wishlist')),
              ],
              onChanged: (v) {
                if (v != null) setState(() => _filterStatus = v);
              },
            ),
          ],
        ),
        const SizedBox(height: 12),
        if (_loading)
          const Center(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: CircularProgressIndicator(color: AurumColors.gold),
            ),
          )
        else if (filtered.isEmpty)
          const AurumCard(
            child: Padding(
              padding: EdgeInsets.symmetric(vertical: 24),
              child: Center(
                child: Text(
                  'No hobby entries yet. Tap Add to search the web!',
                  style: TextStyle(
                      fontSize: 12, color: AurumColors.textSecondary),
                ),
              ),
            ),
          )
        else
          ...filtered.map((item) {
            final meta = _hobbyCategoryMeta[item.category] ??
                _hobbyCategoryMeta['OTHER']!;
            return Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: AurumCard(
                padding: EdgeInsets.zero,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Stack(
                      children: [
                        ClipRRect(
                          borderRadius: const BorderRadius.vertical(
                              top: Radius.circular(18)),
                          child: item.imageUrl.isNotEmpty
                              ? Image.network(
                                  item.imageUrl,
                                  height: 160,
                                  width: double.infinity,
                                  fit: BoxFit.cover,
                                  errorBuilder: (_, __, ___) => Container(
                                    height: 120,
                                    color: AurumColors.obsidian,
                                    alignment: Alignment.center,
                                    child: Icon(meta['icon'] as IconData,
                                        size: 40, color: AurumColors.gold),
                                  ),
                                )
                              : Container(
                                  height: 110,
                                  color: AurumColors.obsidian,
                                  alignment: Alignment.center,
                                  child: Icon(meta['icon'] as IconData,
                                      size: 40, color: AurumColors.gold),
                                ),
                        ),
                        Positioned(
                          top: 10,
                          left: 10,
                          child: AurumBadge(
                            label: meta['label'] as String,
                            bgColor: AurumColors.obsidian.withOpacity(0.85),
                          ),
                        ),
                        Positioned(
                          top: 10,
                          right: 10,
                          child: InkWell(
                            onTap: () => _cycleStatus(item),
                            child: AurumBadge(
                              label: _statusLabels[item.status] ?? item.status,
                              color: item.status == 'COMPLETED'
                                  ? AurumColors.emeraldLight
                                  : item.status == 'IN_PROGRESS'
                                      ? AurumColors.sky
                                      : AurumColors.goldSoft,
                              bgColor: AurumColors.obsidian.withOpacity(0.85),
                            ),
                          ),
                        ),
                      ],
                    ),
                    Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(item.title,
                                    style: const TextStyle(
                                        fontSize: 15,
                                        fontWeight: FontWeight.w700)),
                              ),
                              if (item.rating > 0) ...[
                                const Icon(Icons.star_rounded,
                                    size: 16, color: AurumColors.gold),
                                const SizedBox(width: 2),
                                Text('${item.rating}',
                                    style: const TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w700,
                                        color: AurumColors.gold)),
                              ],
                            ],
                          ),
                          if (item.subtitle.isNotEmpty) ...[
                            const SizedBox(height: 3),
                            Text(item.subtitle,
                                style: const TextStyle(
                                    fontSize: 12,
                                    color: AurumColors.textSecondary)),
                          ],
                          if (item.note.isNotEmpty) ...[
                            const SizedBox(height: 5),
                            Text(item.note,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontSize: 12)),
                          ],
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              Text(
                                '${item.date.isNotEmpty ? item.date : '—'}${item.spentAmount > 0 ? ' · ${formatMoney(item.spentAmount, sym)}' : ''}',
                                style: const TextStyle(
                                    fontSize: 11,
                                    color: AurumColors.textSecondary),
                              ),
                              const Spacer(),
                              TextButton(
                                onPressed: () => _openUrl(
                                  item.sourceUrl.isNotEmpty
                                      ? item.sourceUrl
                                      : 'https://www.google.com/search?q=${Uri.encodeComponent(item.title)}',
                                ),
                                child: const Text('Web ↗',
                                    style: TextStyle(
                                        fontSize: 11, color: AurumColors.gold)),
                              ),
                              IconButton(
                                onPressed: () => _openHobbyModal(item),
                                icon: const Icon(Icons.edit_outlined,
                                    size: 17, color: AurumColors.textSecondary),
                              ),
                              IconButton(
                                onPressed: () => _deleteHobby(item.id),
                                icon: const Icon(Icons.delete_outline_rounded,
                                    size: 17, color: AurumColors.textMuted),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            );
          }),
      ],
    );
  }
}

class _MiniKpi extends StatelessWidget {
  final String label;
  final String value;
  final Color? color;

  const _MiniKpi(this.label, this.value, {this.color});

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: AurumCard(
        padding: const EdgeInsets.all(10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label,
                style: const TextStyle(
                    fontSize: 10, color: AurumColors.textSecondary)),
            const SizedBox(height: 4),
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
      ),
    );
  }
}
