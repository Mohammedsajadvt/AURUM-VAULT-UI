import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../theme/aurum_theme.dart';
import '../aurum_widgets.dart';

Uint8List? _decodeQrBytes(String? dataUrl) {
  if (dataUrl == null || !dataUrl.startsWith('data:image/')) return null;
  try {
    final idx = dataUrl.indexOf(',');
    if (idx <= 0) return null;
    return base64Decode(dataUrl.substring(idx + 1));
  } catch (_) {
    return null;
  }
}

Future<void> showWhatsAppLinkModal({
  required BuildContext context,
  required ApiService api,
  required WhatsAppSessionStatus? initialStatus,
  required ValueChanged<WhatsAppSessionStatus> onStatusChange,
}) {
  return showAurumSheet(
    context: context,
    title: 'Link Your WhatsApp (QR)',
    subtitle:
        'Scan once with WhatsApp Linked Devices to auto-send debt payment receipts from your own number.',
    builder: (ctx) => _WhatsAppLinkContent(
      api: api,
      initialStatus: initialStatus,
      onStatusChange: onStatusChange,
    ),
  );
}

class _WhatsAppLinkContent extends StatefulWidget {
  final ApiService api;
  final WhatsAppSessionStatus? initialStatus;
  final ValueChanged<WhatsAppSessionStatus> onStatusChange;

  const _WhatsAppLinkContent({
    required this.api,
    required this.initialStatus,
    required this.onStatusChange,
  });

  @override
  State<_WhatsAppLinkContent> createState() => _WhatsAppLinkContentState();
}

class _WhatsAppLinkContentState extends State<_WhatsAppLinkContent> {
  WhatsAppSessionStatus? _status;
  bool _loading = false;
  String? _error;
  Timer? _pollTimer;

  @override
  void initState() {
    super.initState();
    _status = widget.initialStatus;
    _refreshStatus();
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }

  void _syncPolling(WhatsAppSessionStatus? next) {
    final state = next?.status ?? 'DISCONNECTED';
    if (state == 'QR_READY' || state == 'CONNECTING') {
      _pollTimer ??= Timer.periodic(
        const Duration(milliseconds: 2500),
        (_) => _refreshStatus(),
      );
    } else {
      _pollTimer?.cancel();
      _pollTimer = null;
    }
  }

  Future<void> _refreshStatus() async {
    try {
      final next = await widget.api.getWhatsappStatus();
      if (!mounted) return;
      setState(() => _status = next);
      widget.onStatusChange(next);
      _syncPolling(next);
    } catch (_) {
      // ignore transient polling errors
    }
  }

  Future<void> _connect() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final next = await widget.api.connectWhatsapp();
      if (!mounted) return;
      setState(() => _status = next);
      widget.onStatusChange(next);
      _syncPolling(next);
    } catch (err) {
      if (mounted) setState(() => _error = err.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _disconnect() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final next = await widget.api.disconnectWhatsapp();
      if (!mounted) return;
      setState(() => _status = next);
      widget.onStatusChange(next);
      _syncPolling(next);
    } catch (err) {
      if (mounted) setState(() => _error = err.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final currentStatus = _status?.status ?? 'DISCONNECTED';
    final qrBytes = _decodeQrBytes(_status?.qrDataUrl);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_error != null) ...[
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: AurumColors.goldMuted,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AurumColors.borderGold),
            ),
            child: Text(
              _error!,
              style: const TextStyle(fontSize: 12, color: AurumColors.goldSoft),
            ),
          ),
          const SizedBox(height: 12),
        ],
        if (_status != null &&
            _status!.lastError.isNotEmpty &&
            currentStatus != 'CONNECTED') ...[
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: AurumColors.obsidian,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AurumColors.borderSubtle),
            ),
            child: Text(
              _status!.lastError,
              style: const TextStyle(
                  fontSize: 12, color: AurumColors.textSecondary),
            ),
          ),
          const SizedBox(height: 12),
        ],
        if (currentStatus == 'CONNECTED') ...[
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AurumColors.emerald.withOpacity(0.12),
              borderRadius: BorderRadius.circular(14),
              border:
                  Border.all(color: AurumColors.emerald.withOpacity(0.35)),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(Icons.check_circle_rounded,
                    color: AurumColors.emeraldLight, size: 20),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'WhatsApp Linked & Ready',
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: AurumColors.emeraldLight,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${_status!.phoneNumber.isNotEmpty ? 'Connected number: ${_status!.phoneNumber}' : 'Your WhatsApp account is connected.'}${_status!.displayName.isNotEmpty ? ' (${_status!.displayName})' : ''}',
                        style: const TextStyle(
                            fontSize: 12, color: AurumColors.textPrimary),
                      ),
                      const SizedBox(height: 4),
                      const Text(
                        'Every debt payment logged for a contact with a WhatsApp number will automatically send them a receipt from your linked account.',
                        style: TextStyle(
                            fontSize: 11, color: AurumColors.textSecondary),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _loading ? null : _disconnect,
                  icon: const Icon(Icons.link_off_rounded, size: 15),
                  label: Text(
                    _loading ? 'Disconnecting...' : 'Disconnect',
                    style: const TextStyle(fontSize: 12),
                  ),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AurumColors.textPrimary,
                    side: const BorderSide(color: AurumColors.borderSubtle),
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: ElevatedButton(
                  onPressed: () => Navigator.of(context).pop(),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AurumColors.gold,
                    foregroundColor: AurumColors.obsidian,
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  child: const Text('Done',
                      style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ),
            ],
          ),
        ] else if (currentStatus == 'QR_READY' && qrBytes != null) ...[
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AurumColors.obsidian,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AurumColors.borderGold),
            ),
            child: Column(
              children: [
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Image.memory(
                    qrBytes,
                    width: 210,
                    height: 210,
                    fit: BoxFit.contain,
                  ),
                ),
                const SizedBox(height: 12),
                const Text(
                  'Scan with your WhatsApp mobile app',
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: AurumColors.gold,
                  ),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Open WhatsApp -> Menu / Settings -> Linked Devices -> Link a Device',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                      fontSize: 11, color: AurumColors.textSecondary),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              const SizedBox(
                width: 14,
                height: 14,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: AurumColors.gold,
                ),
              ),
              const SizedBox(width: 8),
              const Expanded(
                child: Text(
                  'Waiting for scan...',
                  style: TextStyle(
                      fontSize: 12, color: AurumColors.textSecondary),
                ),
              ),
              OutlinedButton.icon(
                onPressed: _loading ? null : _connect,
                icon: const Icon(Icons.refresh_rounded, size: 15),
                label: const Text('Refresh QR', style: TextStyle(fontSize: 12)),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AurumColors.gold,
                  side: const BorderSide(color: AurumColors.borderGold),
                ),
              ),
            ],
          ),
        ] else ...[
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AurumColors.obsidian,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AurumColors.borderSubtle),
            ),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(Icons.smartphone_rounded,
                        size: 16, color: AurumColors.gold),
                    SizedBox(width: 8),
                    Text(
                      'How per-user WhatsApp linking works',
                      style:
                          TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                    ),
                  ],
                ),
                SizedBox(height: 8),
                Text(
                  '• Your WhatsApp session is private to your Aurum Vault account.\n'
                  '• Add a person\'s WhatsApp number on any Debt card.\n'
                  '• Each time you log a debt payment, Aurum Vault automatically sends them a receipt from your linked WhatsApp number.',
                  style: TextStyle(
                    fontSize: 12,
                    height: 1.45,
                    color: AurumColors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          ElevatedButton.icon(
            onPressed:
                (_loading || currentStatus == 'CONNECTING') ? null : _connect,
            icon: (_loading || currentStatus == 'CONNECTING')
                ? const SizedBox(
                    width: 15,
                    height: 15,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: AurumColors.obsidian,
                    ),
                  )
                : const Icon(Icons.qr_code_rounded, size: 17),
            label: Text(
              (_loading || currentStatus == 'CONNECTING')
                  ? 'Generating QR...'
                  : 'Generate QR Code',
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            style: ElevatedButton.styleFrom(
              backgroundColor: AurumColors.gold,
              foregroundColor: AurumColors.obsidian,
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
          ),
        ],
      ],
    );
  }
}
