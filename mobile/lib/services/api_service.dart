import 'dart:convert';
import 'package:flutter/foundation.dart';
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
  static const String _baseUrlKey = 'aurum_vault_api_url';
  static const String _envApiUrl = String.fromEnvironment('API_URL', defaultValue: '');

  String? _token;
  AuthUser? _user;
  String _baseUrl = defaultApiBaseUrl();

  static String defaultApiBaseUrl() {
    if (_envApiUrl.isNotEmpty) {
      return _normalizeBaseUrl(_envApiUrl);
    }
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:4000/api';
    }
    return 'http://localhost:4000/api';
  }

  static String _normalizeBaseUrl(String raw) {
    var trimmed = raw.trim().replaceAll(RegExp(r'/+$'), '');
    if (trimmed.isEmpty) return defaultApiBaseUrl();
    if (!trimmed.endsWith('/api')) {
      trimmed = '$trimmed/api';
    }
    return trimmed;
  }

  String get baseUrl => _baseUrl;
  String? get token => _token;
  AuthUser? get cachedUser => _user;

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString(_tokenKey);
    final savedUrl = prefs.getString(_baseUrlKey);
    if (savedUrl != null && savedUrl.isNotEmpty) {
      _baseUrl = _normalizeBaseUrl(savedUrl);
    }
    final rawUser = prefs.getString(_userKey);
    if (rawUser != null && rawUser.isNotEmpty) {
      try {
        _user = AuthUser.fromJson(jsonDecode(rawUser) as Map<String, dynamic>);
      } catch (_) {
        _user = null;
      }
    }
  }

  Future<void> setBaseUrl(String url) async {
    _baseUrl = _normalizeBaseUrl(url);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_baseUrlKey, _baseUrl);
  }

  Future<void> resetBaseUrl() async {
    _baseUrl = defaultApiBaseUrl();
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_baseUrlKey);
  }

  Future<void> setAuthSession(AuthResponse auth) async {
    _token = auth.accessToken;
    _user = auth.user;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokenKey, auth.accessToken);
    await prefs.setString(_userKey, jsonEncode(auth.user.toJson()));
  }

  Future<void> clearAuthSession() async {
    _token = null;
    _user = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
    await prefs.remove(_userKey);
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
      switch (method) {
        case 'POST':
          res = await http.post(uri, headers: headers, body: encoded).timeout(const Duration(seconds: 30));
          break;
        case 'PUT':
          res = await http.put(uri, headers: headers, body: encoded).timeout(const Duration(seconds: 30));
          break;
        case 'PATCH':
          res = await http.patch(uri, headers: headers, body: encoded).timeout(const Duration(seconds: 30));
          break;
        case 'DELETE':
          res = await http.delete(uri, headers: headers, body: encoded).timeout(const Duration(seconds: 30));
          break;
        default:
          res = await http.get(uri, headers: headers).timeout(const Duration(seconds: 30));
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
        'Reset link sent if account exists.';
  }

  Future<bool> verifyResetToken(String token) async {
    final data = await _request('/auth/verify-reset-token',
        method: 'POST', body: {'token': token});
    return (data as Map<String, dynamic>)['valid'] == true;
  }

  Future<String> resetPassword({
    required String token,
    required String password,
  }) async {
    final data = await _request('/auth/reset-password',
        method: 'POST', body: {'token': token, 'password': password});
    return (data as Map<String, dynamic>)['message']?.toString() ??
        'Password updated successfully.';
  }

  Future<AuthUser> me() async {
    final data = await _request('/auth/me');
    return AuthUser.fromJson(data as Map<String, dynamic>);
  }

  // Dashboard & Profile
  Future<DashboardData> getDashboard(String month) async {
    final data = await _request('/dashboard?month=${Uri.encodeComponent(month)}');
    return DashboardData.fromJson(data as Map<String, dynamic>);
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
    final data =
        await _request('/intelligence?month=${Uri.encodeComponent(month)}');
    return IntelligenceData.fromJson(data as Map<String, dynamic>);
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

  Future<void> repayDebt(String id, double amount, bool adjustBalance) async {
    await _request('/debts/$id/repay', method: 'POST', body: {
      'amount': amount,
      'adjustBalance': adjustBalance,
    });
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
