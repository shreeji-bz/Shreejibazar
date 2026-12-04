/// Per-game play configuration.
///
/// The Play screen shows three tabs that mirror the reference UI:
///   * `jodi`     — a 00–99 grid plus an "Andar Haruf" (0–9) single-digit row
///   * `crossing` — enter digits and create every two-digit crossing pair
///   * `palti`    — paste numbers with a With/Without Palti toggle
/// Every game exposes the same three modes; its API config may still set the
/// stake bounds and preferred tab order.
class GamePlayConfig {
  final List<String> tabs; // ['jodi', 'crossing', 'palti'] in order
  final int minStake;
  final int maxStake;
  final Map<String, double> multipliers;

  const GamePlayConfig({
    required this.tabs,
    this.minStake = 5,
    this.maxStake = 1000,
    this.multipliers = const {
      'single': 9.7,
      'bahar': 9.7,
      'jodi': 97,
      'double': 18,
      'panel': 150,
      'crossing': 9.7,
      'palti': 90,
    },
  });

  /// Default config exposes all play modes on every game.
  static const GamePlayConfig standard = GamePlayConfig(
    tabs: ['jodi', 'crossing', 'palti'],
    minStake: 5,
  );

  /// The set of UI tabs a game exposes.
  static const Set<String> allTabs = {'jodi', 'crossing', 'palti'};

  /// Tab header label.
  static String tabLabel(String tab) {
    switch (tab) {
      case 'crossing':
        return 'Crossing';
      case 'palti':
        return 'Copy Paste';
      default:
        return 'Jodi';
    }
  }

  /// Human label for a *bet* play type (used in entry tables / confirm dialog).
  static String labelFor(String playType) {
    switch (playType) {
      case 'single':
        return 'Andar Haruf';
      case 'jodi':
        return 'Jodi';
      case 'panel':
        return 'Panel';
      case 'double':
        return 'Double';
      case 'crossing':
        return 'Crossing';
      case 'palti':
        return 'Palti';
      default:
        return playType.toUpperCase();
    }
  }
}
