import 'package:flutter/material.dart';

class AurumColors {
  AurumColors._();

  static const Color obsidian = Color(0xFF09090B);
  static const Color sidebar = Color(0xFF0C0C0F);
  static const Color surface = Color(0xFF111114);
  static const Color elevated = Color(0xFF18181C);
  static const Color gold = Color(0xFFD4AF37);
  static const Color goldBright = Color(0xFFE5C158);
  static const Color goldSoft = Color(0xFFF5DFA0);
  static const Color goldMuted = Color(0x24D4AF37);
  static const Color borderSubtle = Color(0x18FFFFFF);
  static const Color borderGold = Color(0x4DD4AF37);

  static const Color textPrimary = Color(0xFFFAFAFA);
  static const Color textSecondary = Color(0xFFA1A1AA);
  static const Color textMuted = Color(0xFF71717A);

  static const Color emerald = Color(0xFF10B981);
  static const Color emeraldLight = Color(0xFF6EE7B7);
  static const Color rose = Color(0xFFF43F5E);
  static const Color roseLight = Color(0xFFFDA4AF);
  static const Color sky = Color(0xFF38BDF8);
}

class AurumTheme {
  AurumTheme._();

  static const TextStyle tabularStyle = TextStyle(
    fontFeatures: [FontFeature.tabularFigures()],
  );

  static ThemeData darkTheme() {
    final base = ThemeData.dark(useMaterial3: true);
    return base.copyWith(
      scaffoldBackgroundColor: AurumColors.obsidian,
      colorScheme: const ColorScheme.dark(
        primary: AurumColors.gold,
        onPrimary: AurumColors.obsidian,
        secondary: AurumColors.goldBright,
        onSecondary: AurumColors.obsidian,
        surface: AurumColors.surface,
        onSurface: AurumColors.textPrimary,
        error: AurumColors.rose,
        onError: Colors.white,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: AurumColors.obsidian,
        foregroundColor: AurumColors.textPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
      ),
      drawerTheme: const DrawerThemeData(
        backgroundColor: AurumColors.sidebar,
        surfaceTintColor: Colors.transparent,
      ),
      cardTheme: CardTheme(
        color: AurumColors.surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: AurumColors.borderSubtle),
        ),
      ),
      dialogTheme: DialogTheme(
        backgroundColor: AurumColors.surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(24),
          side: const BorderSide(color: AurumColors.borderSubtle),
        ),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: AurumColors.surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AurumColors.obsidian,
        hintStyle: const TextStyle(color: AurumColors.textMuted, fontSize: 13),
        labelStyle:
            const TextStyle(color: AurumColors.textSecondary, fontSize: 12),
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AurumColors.borderSubtle),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AurumColors.borderSubtle),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AurumColors.gold, width: 1.4),
        ),
      ),
      checkboxTheme: CheckboxThemeData(
        fillColor: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.selected)) return AurumColors.gold;
          return Colors.transparent;
        }),
        checkColor: WidgetStateProperty.all(AurumColors.obsidian),
        side: const BorderSide(color: AurumColors.textMuted),
      ),
      dividerColor: AurumColors.borderSubtle,
    );
  }
}
