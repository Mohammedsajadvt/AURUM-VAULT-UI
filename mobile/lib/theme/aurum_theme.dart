import 'package:flutter/material.dart';

class AurumColors {
  AurumColors._();

  // Figma Expense Management UI Kit (Dark) Palette
  static const Color obsidian = Color(0xFF242D35);
  static const Color sidebar = Color(0xFF0F1B26);
  static const Color surface = Color(0xFF0F1B26);
  static const Color elevated = Color(0xFF1F2933);
  static const Color divider = Color(0xFF3E4C59);

  static const Color brandBlue = Color(0xFF0E33F3);
  static const Color brandBlueLight = Color(0xFF2F51FF);
  static const Color focusBlue = Color(0xFF37ABFF);

  // Semantic highlight tokens (mapped cleanly to Figma sky/brand blues)
  static const Color gold = Color(0xFF57A4F2);
  static const Color goldBright = Color(0xFF0E33F3);
  static const Color goldSoft = Color(0xFFA0CCF8);
  static const Color goldMuted = Color(0x260E33F3);
  static const Color borderSubtle = Color(0x663E4C59);
  static const Color borderGold = Color(0x8037ABFF);

  static const LinearGradient brandGradient = LinearGradient(
    begin: Alignment.topRight,
    end: Alignment.bottomLeft,
    colors: [brandBlueLight, brandBlue],
  );

  static const Color textPrimary = Color(0xFFF5F6F7);
  static const Color textSecondary = Color(0xFFB0B8BF);
  static const Color textMuted = Color(0xFF9BA1A8);

  static const Color emerald = Color(0xFF10B981);
  static const Color emeraldLight = Color(0xFF6EE7B7);
  static const Color rose = Color(0xFFEF4E4E);
  static const Color roseLight = Color(0xFFFDA4AF);
  static const Color sky = Color(0xFF37ABFF);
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
        primary: AurumColors.brandBlue,
        onPrimary: Colors.white,
        secondary: AurumColors.gold,
        onSecondary: Colors.white,
        surface: AurumColors.surface,
        onSurface: AurumColors.textPrimary,
        error: AurumColors.rose,
        onError: Colors.white,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: AurumColors.sidebar,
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
          borderRadius: BorderRadius.circular(20),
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
        fillColor: AurumColors.elevated,
        hintStyle: const TextStyle(color: AurumColors.textMuted, fontSize: 13),
        labelStyle:
            const TextStyle(color: AurumColors.textSecondary, fontSize: 12),
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: AurumColors.borderSubtle),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: AurumColors.borderSubtle),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide:
              const BorderSide(color: AurumColors.focusBlue, width: 1.4),
        ),
      ),
      checkboxTheme: CheckboxThemeData(
        fillColor: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.selected)) {
            return AurumColors.brandBlue;
          }
          return Colors.transparent;
        }),
        checkColor: WidgetStateProperty.all(Colors.white),
        side: const BorderSide(color: AurumColors.textMuted),
      ),
      dividerColor: AurumColors.borderSubtle,
    );
  }
}
