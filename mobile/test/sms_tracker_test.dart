import 'package:aurum_vault_mobile/models/vault_models.dart';
import 'package:aurum_vault_mobile/services/sms_tracker_service.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const categories = [
    CategoryItem(id: '1', name: 'Petrol', type: 'EXPENSE', icon: 'fuel', quickAmount: 500),
    CategoryItem(id: '2', name: 'Food', type: 'EXPENSE', icon: 'food', quickAmount: 200),
    CategoryItem(id: '3', name: 'Shopping', type: 'EXPENSE', icon: 'bag', quickAmount: 1000),
    CategoryItem(id: '4', name: 'Other', type: 'EXPENSE', icon: 'other', quickAmount: 100),
  ];

  test('parses UPI debit SMS accurately', () {
    final msg = RawSmsMessage(
      id: 'abc1',
      sender: 'VM-HDFCBK',
      body: 'Sent Rs.500.00 from HDFC Bank A/c XX1234 to Barath Petrol via UPI on 28-12-2026. Ref 123456',
      timestampMs: DateTime(2026, 12, 28, 12, 0).millisecondsSinceEpoch,
    );
    final candidate = SmsTrackerService.parseSmsToCandidate(msg, categories);
    expect(candidate, isNotNull);
    expect(candidate!.amount, 500.0);
    expect(candidate.category, 'Petrol');
    expect(candidate.paymentMethod, 'UPI');
    expect(candidate.date, '2026-12-28');
    expect(candidate.title, 'Barath Petrol');
    expect(candidate.selected, isTrue);
  });

  test('parses card debit SMS accurately', () {
    final msg = RawSmsMessage(
      id: 'abc2',
      sender: 'AX-ICICIB',
      body: 'INR 1,249.50 spent on ICICI Credit Card XX9012 at Swiggy on 27/12/26.',
      timestampMs: DateTime(2026, 12, 27, 20, 15).millisecondsSinceEpoch,
    );
    final candidate = SmsTrackerService.parseSmsToCandidate(msg, categories);
    expect(candidate, isNotNull);
    expect(candidate!.amount, 1249.50);
    expect(candidate.category, 'Food');
    expect(candidate.paymentMethod, 'CARD');
    expect(candidate.date, '2026-12-27');
  });

  test('skips OTP and promotional messages', () {
    final otp = RawSmsMessage(
      id: 'otp1',
      sender: 'VM-BANK',
      body: 'Your OTP for txn of Rs. 500 is 123456. Do not share.',
      timestampMs: DateTime.now().millisecondsSinceEpoch,
    );
    expect(SmsTrackerService.parseSmsToCandidate(otp, categories), isNull);

    final promo = RawSmsMessage(
      id: 'promo1',
      sender: 'AD-SHOP',
      body: 'Get cashback up to Rs. 500 on your next order!',
      timestampMs: DateTime.now().millisecondsSinceEpoch,
    );
    expect(SmsTrackerService.parseSmsToCandidate(promo, categories), isNull);
  });

  test('skips pure credit alerts', () {
    final credit = RawSmsMessage(
      id: 'cr1',
      sender: 'VK-SBIINB',
      body: 'Your A/c XX1234 is credited with Rs.25,000.00 by Salary on 28-12-2026.',
      timestampMs: DateTime.now().millisecondsSinceEpoch,
    );
    expect(SmsTrackerService.parseSmsToCandidate(credit, categories), isNull);
  });
}
