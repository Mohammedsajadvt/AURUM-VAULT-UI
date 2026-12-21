import 'dart:async';
import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/vault_models.dart';

class UnauthorizedException implements Exception {
  final String message;
  const UnauthorizedException([this.message = 'Session expired. Please sign in again.']);

  @override
  String toString() => message;
}

class ApiException implements Exception {
  final String message;
  final int? statusCode;
  const ApiException(this.message, [this.statusCode]);

  @override
  String toString() => message;
}

String formatMoney(double amount, [String symbol = '₹']) {
  final safe = amount.isFinite ? amount : 0.0;
  final rounded = safe.round();
  final formatted = NumberFormat('#,##,##0', 'en_IN').format(rounded.abs());
  return rounded < 0 ? '-$symbol$formatted' : '$symbol$formatted';
}

class ApiService {
  static const String _tokenKey = 'aurum_vault_token';
  static const String _userKey = 'aurum_vault_user';
  static const String _expiresAtKey = 'aurum_vault_expires_at';
  static const String _lastTabKey = 'aurum_vault_last_tab';
  static const String _dashCachePrefix = 'aurum_vault_dash_';
  static const String _intelCachePrefix = 'aurum_vault_intel_';
  static const String _hostedApiUrl = 'https://aurum-vault-ui.vercel.app/api';
  static const String _envApiUrl =
      String.fromEnvironment('API_URL', defaultValue: '');

  String? _token;
  AuthUser? _user;
  String? _expiresAtIso;
  final String _baseUrl = defaultApiBaseUrl();

  static String defaultApiBaseUrl() {
    if (_envApiUrl.isNotEmpty) {
      return _normalizeBaseUrl(_envApiUrl);
    }
    return _hostedApiUrl;
  }

  static String _normalizeBaseUrl(String raw) {
    var trimmed = raw.trim().replaceAll(RegExp(r'/+$'), '');
    if (trimmed.isEmpty) return _hostedApiUrl;
    if (!trimmed.endsWith('/api')) {
      trimmed = '$trimmed/api';
    }
    return trimmed;
  }

  String get baseUrl => _baseUrl;
  String? get token => _token;
  AuthUser? get cachedUser => _user;

  Map<String, dynamic>? _decodeJwtPayload(String token) {
    final parts = token.split('.');
    if (parts.length != 3) return null;
    try {
      final normalized = base64Url.normalize(parts[1]);
      final jsonStr = utf8.decode(base64Url.decode(normalized));
      final decoded = jsonDecode(jsonStr);
      return decoded is Map<String, dynamic> ? decoded : null;
    } catch (_) {
      return null;
    }
  }

  DateTime? getTokenExpiry([String? token]) {
    final target = token ?? _token;
    if (target != null && target.isNotEmpty) {
      final payload = _decodeJwtPayload(target);
      final exp = payload?['exp'];
      if (exp is num && exp.isFinite) {
        return DateTime.fromMillisecondsSinceEpoch(
          (exp * 1000).round(),
          isUtc: true,
        ).toLocal();
      }
    }
    if (_expiresAtIso != null && _expiresAtIso!.isNotEmpty) {
      return DateTime.tryParse(_expiresAtIso!)?.toLocal();
    }
    return null;
  }

  bool isTokenExpired([String? token]) {
    final target = token ?? _token;
    if (target == null || target.isEmpty) return true;
    final expiry = getTokenExpiry(target);
    if (expiry == null) return false;
    return !DateTime.now().isBefore(expiry);
  }

  AuthUser? decodeUserFromToken([String? token]) {
    final target = token ?? _token;
    if (target == null || target.isEmpty) return null;
    final payload = _decodeJwtPayload(target);
    final sub = payload?['sub']?.toString();
    if (sub == null || sub.isEmpty) return null;
    return AuthUser(
      id: sub,
      name: payload?['name']?.toString() ?? '',
      email: payload?['email']?.toString() ?? '',
    );
  }

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString(_tokenKey);
    _expiresAtIso = prefs.getString(_expiresAtKey);
    final rawUser = prefs.getString(_userKey);
    if (rawUser != null && rawUser.isNotEmpty) {
      try {
        _user = AuthUser.fromJson(jsonDecode(rawUser) as Map<String, dynamic>);
      } catch (_) {
        _user = null;
      }
    }
  }

  Future<void> updateCachedUser(AuthUser user) async {
    _user = user;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_userKey, jsonEncode(user.toJson()));
    if (user.expiresAt != null && user.expiresAt!.isNotEmpty) {
      _expiresAtIso = user.expiresAt;
      await prefs.setString(_expiresAtKey, user.expiresAt!);
    }
  }

  Future<void> setAuthSession(AuthResponse auth) async {
    _token = auth.accessToken;
    _user = auth.user;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokenKey, auth.accessToken);
    await prefs.setString(_userKey, jsonEncode(auth.user.toJson()));
    final expiry = auth.expiresAt != null && auth.expiresAt!.isNotEmpty
        ? auth.expiresAt!
        : getTokenExpiry(auth.accessToken)?.toUtc().toIso8601String();
    if (expiry != null && expiry.isNotEmpty) {
      _expiresAtIso = expiry;
      await prefs.setString(_expiresAtKey, expiry);
    }
  }

  Future<void> clearAuthSession() async {
    _token = null;
    _user = null;
    _expiresAtIso = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
    await prefs.remove(_userKey);
    await prefs.remove(_expiresAtKey);
    final cacheKeys = prefs
        .getKeys()
        .where((k) =>
            k.startsWith(_dashCachePrefix) || k.startsWith(_intelCachePrefix))
        .toList();
    for (final key in cacheKeys) {
      await prefs.remove(key);
    }
  }

  Future<String?> getLastTab() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getString(_lastTabKey);
    } catch (_) {
      return null;
    }
  }

  Future<void> setLastTab(String tab) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_lastTabKey, tab);
    } catch (_) {}
  }

  Future<DashboardData?> getCachedDashboard(String userId, String month) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString('$_dashCachePrefix${userId}_$month');
      if (raw == null || raw.isEmpty) return null;
      return DashboardData.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    } catch (_) {
      return null;
    }
  }

  Future<void> setCachedDashboard(
    String userId,
    String month,
    Map<String, dynamic> raw,
  ) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('$_dashCachePrefix${userId}_$month', jsonEncode(raw));
    } catch (_) {}
  }

  Future<IntelligenceData?> getCachedIntelligence(
      String userId, String month) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString('$_intelCachePrefix${userId}_$month');
      if (raw == null || raw.isEmpty) return null;
      return IntelligenceData.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    } catch (_) {
      return null;
    }
  }

  Future<void> setCachedIntelligence(
    String userId,
    String month,
    Map<String, dynamic> raw,
  ) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(
          '$_intelCachePrefix${userId}_$month', jsonEncode(raw));
    } catch (_) {}
  }

  Future<dynamic> _request(
    String path, {
    String method = 'GET',
    Map<String, dynamic>? body,
  }) async {
    final uri = Uri.parse('$_baseUrl$path');
    final headers = <String, String>{
      'Content-Type': 'application/json',
      if (_token != null && _token!.isNotEmpty) 'Authorization': 'Bearer $_token',
    };

    http.Response res;
    try {
      final encoded = body != null ? jsonEncode(body) : null;
      const requestTimeout = Duration(seconds: 60);
      switch (method) {
        case 'POST':
          res = await http.post(uri, headers: headers, body: encoded).timeout(requestTimeout);
          break;
        case 'PUT':
          res = await http.put(uri, headers: headers, body: encoded).timeout(requestTimeout);
          break;
        case 'PATCH':
          res = await http.patch(uri, headers: headers, body: encoded).timeout(requestTimeout);
          break;
        case 'DELETE':
          res = await http.delete(uri, headers: headers, body: encoded).timeout(requestTimeout);
          break;
        default:
          res = await http.get(uri, headers: headers).timeout(requestTimeout);
      }
    } catch (_) {
      throw const ApiException(
        'Unable to reach the Aurum Vault server. Check your server URL or connection.',
      );
    }

    if (res.statusCode < 200 || res.statusCode >= 300) {
      String message = 'Request failed (${res.statusCode})';
      try {
        final decoded = jsonDecode(res.body);
        if (decoded is Map && decoded['message'] != null) {
          final msg = decoded['message'];
          message = msg is List ? msg.join(', ') : msg.toString();
        }
      } catch (_) {}
      if (res.statusCode == 401) {
        throw UnauthorizedException(message);
      }
      throw ApiException(message, res.statusCode);
    }

    if (res.body.isEmpty) return <String, dynamic>{};
    return jsonDecode(res.body);
  }

  // Health
  Future<void> health() async {
    await _request('/health');
  }

  // Auth
  Future<AuthResponse> signUp({
    required String name,
    required String email,
    required String password,
  }) async {
    final data = await _request('/auth/signup', method: 'POST', body: {
      'name': name,
      'email': email,
      'password': password,
    });
    final auth = AuthResponse.fromJson(data as Map<String, dynamic>);
    await setAuthSession(auth);
    return auth;
  }

  Future<AuthResponse> signIn({
    required String email,
    required String password,
  }) async {
    final data = await _request('/auth/signin', method: 'POST', body: {
      'email': email,
      'password': password,
    });
    final auth = AuthResponse.fromJson(data as Map<String, dynamic>);
    await setAuthSession(auth);
    return auth;
  }

  Future<String> forgotPassword(String email) async {
    final data = await _request('/auth/forgot-password',
        method: 'POST', body: {'email': email});
    return (data as Map<String, dynamic>)['message']?.toString() ??
        'Verification code sent to your registered email.';
  }

  Future<bool> verifyResetToken(String token, {String? email}) async {
    final body = <String, dynamic>{'token': token};
    if (email != null && email.trim().isNotEmpty) {
      body['email'] = email.trim();
    }
    final data =
        await _request('/auth/verify-reset-token', method: 'POST', body: body);
    return (data as Map<String, dynamic>)['valid'] == true;
  }

  Future<String> resetPassword({
    required String token,
    required String password,
    String? email,
  }) async {
    final body = <String, dynamic>{'token': token, 'password': password};
    if (email != null && email.trim().isNotEmpty) {
      body['email'] = email.trim();
    }
    final data =
        await _request('/auth/reset-password', method: 'POST', body: body);
    return (data as Map<String, dynamic>)['message']?.toString() ??
        'Password updated successfully.';
  }

  Future<AuthUser> me() async {
    final data = await _request('/auth/me');
    return AuthUser.fromJson(data as Map<String, dynamic>);
  }

  // Dashboard & Profile
  Future<DashboardData> getDashboard(String month) async {
    final data = (await _request('/dashboard?month=${Uri.encodeComponent(month)}')
            as Map)
        .cast<String, dynamic>();
    final uid = _user?.id;
    if (uid != null && uid.isNotEmpty) {
      unawaited(setCachedDashboard(uid, month, data));
    }
    return DashboardData.fromJson(data);
  }

  Future<void> startNewMonth() async {
    await _request('/dashboard/new-month', method: 'POST');
  }

  Future<void> updateProfile(Map<String, dynamic> payload) async {
    await _request('/profile', method: 'PATCH', body: payload);
  }

  Future<void> toggleSalaryCredited(String month, [bool adjustBalance = true]) async {
    await _request(
      '/profile/toggle-salary-credited?month=${Uri.encodeComponent(month)}&adjustBalance=$adjustBalance',
      method: 'PATCH',
    );
  }

  // Intelligence & Assistant
  Future<IntelligenceData> getIntelligence(String month) async {
    final data = (await _request(
            '/intelligence?month=${Uri.encodeComponent(month)}') as Map)
        .cast<String, dynamic>();
    final uid = _user?.id;
    if (uid != null && uid.isNotEmpty) {
      unawaited(setCachedIntelligence(uid, month, data));
    }
    return IntelligenceData.fromJson(data);
  }

  Future<AssistantResponse> askAssistant(String question, [String? month]) async {
    final data = await _request('/assistant/ask', method: 'POST', body: {
      'question': question,
      if (month != null) 'month': month,
    });
    return AssistantResponse.fromJson(data as Map<String, dynamic>);
  }

  // Assets
  Future<void> createAsset(Map<String, dynamic> payload) async {
    await _request('/assets', method: 'POST', body: payload);
  }

  Future<void> updateAsset(String id, Map<String, dynamic> payload) async {
    await _request('/assets/$id', method: 'PATCH', body: payload);
  }

  Future<void> deleteAsset(String id) async {
    await _request('/assets/$id', method: 'DELETE');
  }

  // Categories
  Future<void> createCategory(Map<String, dynamic> payload) async {
    await _request('/categories', method: 'POST', body: payload);
  }

  Future<void> updateCategory(String id, Map<String, dynamic> payload) async {
    await _request('/categories/$id', method: 'PATCH', body: payload);
  }

  Future<void> deleteCategory(String id) async {
    await _request('/categories/$id', method: 'DELETE');
  }

  // EMIs
  Future<void> createEmi(Map<String, dynamic> payload) async {
    await _request('/emis', method: 'POST', body: payload);
  }

  Future<void> updateEmi(String id, Map<String, dynamic> payload) async {
    await _request('/emis/$id', method: 'PATCH', body: payload);
  }

  Future<void> toggleEmiPaid(String id, bool adjustBalance) async {
    await _request('/emis/$id/toggle-paid?adjustBalance=$adjustBalance',
        method: 'PATCH');
  }

  Future<void> deleteEmi(String id) async {
    await _request('/emis/$id', method: 'DELETE');
  }

  // Bills
  Future<void> createBill(Map<String, dynamic> payload) async {
    await _request('/bills', method: 'POST', body: payload);
  }

  Future<void> updateBill(String id, Map<String, dynamic> payload) async {
    await _request('/bills/$id', method: 'PATCH', body: payload);
  }

  Future<void> toggleBillPaid(String id, bool adjustBalance) async {
    await _request('/bills/$id/toggle-paid?adjustBalance=$adjustBalance',
        method: 'PATCH');
  }

  Future<void> deleteBill(String id) async {
    await _request('/bills/$id', method: 'DELETE');
  }

  // Debts
  Future<void> createDebt(Map<String, dynamic> payload) async {
    await _request('/debts', method: 'POST', body: payload);
  }

  Future<void> updateDebt(String id, Map<String, dynamic> payload) async {
    await _request('/debts/$id', method: 'PATCH', body: payload);
  }

  Future<Debt> repayDebt(
    String id,
    double amount,
    bool adjustBalance, {
    Map<String, dynamic>? meta,
  }) async {
    final data = await _request('/debts/$id/repay', method: 'POST', body: {
      'amount': amount,
      'adjustBalance': adjustBalance,
      ...?meta,
    });
    return Debt.fromJson((data as Map).cast<String, dynamic>());
  }

  Future<AnalyzedReceiptData> analyzeDebtReceipt(String imageDataUrl) async {
    final data = await _request('/debts/analyze-receipt', method: 'POST', body: {
      'imageDataUrl': imageDataUrl,
    });
    return AnalyzedReceiptData.fromJson((data as Map).cast<String, dynamic>());
  }

  Future<({String debtId, String personOrEntity, WhatsAppDeliveryResult delivery})>
      sendDebtWhatsappReceipt(String id) async {
    final data =
        (await _request('/debts/$id/send-whatsapp', method: 'POST') as Map)
            .cast<String, dynamic>();
    return (
      debtId: (data['debtId'] ?? '').toString(),
      personOrEntity: (data['personOrEntity'] ?? '').toString(),
      delivery: WhatsAppDeliveryResult.fromJson(
        ((data['delivery'] as Map?) ?? const {}).cast<String, dynamic>(),
      ),
    );
  }

  Future<WhatsAppSessionStatus> getWhatsappStatus() async {
    final data = await _request('/whatsapp/status');
    return WhatsAppSessionStatus.fromJson(
        (data as Map).cast<String, dynamic>());
  }

  Future<WhatsAppSessionStatus> connectWhatsapp() async {
    final data = await _request('/whatsapp/connect', method: 'POST');
    return WhatsAppSessionStatus.fromJson(
        (data as Map).cast<String, dynamic>());
  }

  Future<WhatsAppSessionStatus> disconnectWhatsapp() async {
    final data = await _request('/whatsapp/disconnect', method: 'POST');
    return WhatsAppSessionStatus.fromJson(
        (data as Map).cast<String, dynamic>());
  }

  Future<void> deleteDebt(String id) async {
    await _request('/debts/$id', method: 'DELETE');
  }

  // Home Allowances
  Future<void> createHomeAllowance(Map<String, dynamic> payload) async {
    await _request('/home-allowances', method: 'POST', body: payload);
  }

  Future<void> updateHomeAllowance(String id, Map<String, dynamic> payload) async {
    await _request('/home-allowances/$id', method: 'PATCH', body: payload);
  }

  Future<void> toggleAllowanceSent(String id, bool adjustBalance, [String? month]) async {
    final monthParam =
        month != null ? '&month=${Uri.encodeComponent(month)}' : '';
    await _request(
      '/home-allowances/$id/toggle-sent?adjustBalance=$adjustBalance$monthParam',
      method: 'PATCH',
    );
  }

  Future<void> deleteHomeAllowance(String id) async {
    await _request('/home-allowances/$id', method: 'DELETE');
  }

  // Expenses
  Future<void> createExpense(Map<String, dynamic> payload) async {
    await _request('/expenses', method: 'POST', body: payload);
  }

  Future<void> createExpensesBatch(List<Map<String, dynamic>> items) async {
    if (items.isEmpty) return;
    try {
      await _request('/expenses/batch', method: 'POST', body: {'items': items});
    } on ApiException catch (err) {
      if (err.statusCode == 404) {
        for (final item in items) {
          await createExpense(item);
        }
        return;
      }
      rethrow;
    }
  }

  Future<void> updateExpense(String id, Map<String, dynamic> payload) async {
    await _request('/expenses/$id', method: 'PATCH', body: payload);
  }

  Future<void> deleteExpense(String id) async {
    await _request('/expenses/$id', method: 'DELETE');
  }

  // Earnings
  Future<void> createEarning(Map<String, dynamic> payload) async {
    await _request('/earnings', method: 'POST', body: payload);
  }

  Future<void> updateEarning(String id, Map<String, dynamic> payload) async {
    await _request('/earnings/$id', method: 'PATCH', body: payload);
  }

  Future<void> deleteEarning(String id) async {
    await _request('/earnings/$id', method: 'DELETE');
  }

  // Savings Goals
  Future<void> createGoal(Map<String, dynamic> payload) async {
    await _request('/goals', method: 'POST', body: payload);
  }

  Future<void> updateGoal(String id, Map<String, dynamic> payload) async {
    await _request('/goals/$id', method: 'PATCH', body: payload);
  }

  Future<void> contributeGoal(
      String id, double amount, bool deductFromBalance) async {
    await _request('/goals/$id/contribute', method: 'POST', body: {
      'amount': amount,
      'deductFromBalance': deductFromBalance,
    });
  }

  Future<void> deleteGoal(String id) async {
    await _request('/goals/$id', method: 'DELETE');
  }

  // Hobbies
  Future<List<HobbySearchResult>> searchHobbies(
      String q, String category) async {
    final data = await _request(
      '/hobbies/search?q=${Uri.encodeComponent(q)}&category=${Uri.encodeComponent(category)}',
    );
    return ((data as List?) ?? [])
        .map((e) => HobbySearchResult.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<HobbyItem>> listHobbies({String? category, String? status}) async {
    final params = <String, String>{};
    if (category != null) params['category'] = category;
    if (status != null) params['status'] = status;
    final qs = Uri(queryParameters: params).query;
    final data = await _request('/hobbies${qs.isNotEmpty ? '?$qs' : ''}');
    return ((data as List?) ?? [])
        .map((e) => HobbyItem.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<HobbyItem> createHobby(Map<String, dynamic> payload) async {
    final data = await _request('/hobbies', method: 'POST', body: payload);
    return HobbyItem.fromJson(data as Map<String, dynamic>);
  }

  Future<HobbyItem> updateHobby(String id, Map<String, dynamic> payload) async {
    final data = await _request('/hobbies/$id', method: 'PATCH', body: payload);
    return HobbyItem.fromJson(data as Map<String, dynamic>);
  }

  Future<void> deleteHobby(String id) async {
    await _request('/hobbies/$id', method: 'DELETE');
  }

  // Budgeting
  Future<BudgetSummaryData> getBudgetSummary(String month) async {
    final data = await _request('/budgets?month=${Uri.encodeComponent(month)}');
    return BudgetSummaryData.fromJson(data as Map<String, dynamic>);
  }

  Future<BudgetSummaryData> upsertBudget(
    Map<String, dynamic> payload, [
    String? month,
  ]) async {
    final qs = month != null ? '?month=${Uri.encodeComponent(month)}' : '';
    final data = await _request('/budgets$qs', method: 'PUT', body: payload);
    return BudgetSummaryData.fromJson(data as Map<String, dynamic>);
  }

  Future<BudgetSummaryData> setCategoryLimit(
    Map<String, dynamic> payload, [
    String? month,
  ]) async {
    final qs = month != null ? '?month=${Uri.encodeComponent(month)}' : '';
    final data = await _request('/budgets/category-limit$qs',
        method: 'PUT', body: payload);
    return BudgetSummaryData.fromJson(data as Map<String, dynamic>);
  }

  Future<BudgetSummaryData> setMonthlyBudgetOverride(
      String month, double monthlyBudget) async {
    final data = await _request('/budgets/override', method: 'PUT', body: {
      'month': month,
      'monthlyBudget': monthlyBudget,
    });
    return BudgetSummaryData.fromJson(data as Map<String, dynamic>);
  }

  Future<BudgetSummaryData> clearMonthlyBudgetOverride(String month) async {
    final data = await _request(
      '/budgets/override/${Uri.encodeComponent(month)}',
      method: 'DELETE',
    );
    return BudgetSummaryData.fromJson(data as Map<String, dynamic>);
  }

  Future<BudgetSummaryData> applyRecommendedBudget(
    String month, [
    bool includeCategories = true,
  ]) async {
    final data = await _request(
      '/budgets/apply-recommended?month=${Uri.encodeComponent(month)}&includeCategories=$includeCategories',
      method: 'POST',
    );
    return BudgetSummaryData.fromJson(data as Map<String, dynamic>);
  }
}
