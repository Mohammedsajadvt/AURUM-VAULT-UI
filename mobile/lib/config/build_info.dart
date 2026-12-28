class BuildInfo {
  BuildInfo._();

  static const String version = String.fromEnvironment(
    'APP_VERSION',
    defaultValue: '1.0.5+6',
  );

  static const String buildDate = String.fromEnvironment(
    'BUILD_DATE',
    defaultValue: '2026-12-28 14:50 IST',
  );

  static String get displayLabel => 'Version $version · Built $buildDate';
}
