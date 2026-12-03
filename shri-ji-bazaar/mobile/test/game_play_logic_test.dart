import 'package:flutter_test/flutter_test.dart';
import 'package:shri_ji_bazaar/core/network/api_service.dart';
import 'package:shri_ji_bazaar/features/games/domain/game_play_config.dart';
import 'package:shri_ji_bazaar/features/games/presentation/controllers/play_game_controller.dart';

void main() {
  group('GamePlayConfig', () {
    test('standard config exposes all three game modes', () {
      expect(GamePlayConfig.standard.tabs, ['jodi', 'crossing', 'palti']);
    });

    test('tab labels match the reference UI', () {
      expect(GamePlayConfig.tabLabel('jodi'), 'Jodi');
      expect(GamePlayConfig.tabLabel('crossing'), 'Crossing');
      expect(GamePlayConfig.tabLabel('palti'), 'Copy Paste');
    });

    test('bet play-type labels', () {
      expect(GamePlayConfig.labelFor('single'), 'Andar Haruf');
      expect(GamePlayConfig.labelFor('jodi'), 'Jodi');
      expect(GamePlayConfig.labelFor('palti'), 'Palti');
      expect(GamePlayConfig.labelFor('crossing'), 'Crossing');
    });
  });

  group('PlayGameController (pure state ops)', () {
    late PlayGameController c;

    setUp(() {
      c = PlayGameController(gameId: 'g1', api: ApiService());
      // activeTabIndex = 0 => 'jodi' tab hosts both jodi + single entries.
    });

    test('addEntry on the jodi tab stores the tab type by default', () {
      c.addEntry(selection: '42', pointsStaked: 50);
      final e = c.currentEntries.single;
      expect(e.playType, 'jodi');
      expect(e.selection, '42');
      expect(c.totalStake, 50);
    });

    test('addEntry with explicit playType stores the Andar Haruf single', () {
      c.addEntry(selection: '7', pointsStaked: 10, playType: 'single');
      c.addEntry(selection: '42', pointsStaked: 50, playType: 'jodi');
      expect(c.currentEntries.where((e) => e.playType == 'single'), hasLength(1));
      expect(c.currentEntries.where((e) => e.playType == 'jodi'), hasLength(1));
      expect(c.totalStake, 60);
    });

    test('editing and clearing tile amounts updates only that pick', () async {
      c.setNumberStake('jodi', '07', 10);
      c.setNumberStake('single', '7', 20);
      c.setNumberStake('bahar', '7', 30);
      c.setNumberStake('jodi', '07', 15);
      expect(c.currentEntries, hasLength(3));
      expect(c.totalStake, 65);
      c.setNumberStake('single', '7', null);
      expect(c.totalStake, 45);
      c.setNumberStake('bahar', '7', 1);
      expect(await c.submitAll(), isFalse);
      expect(c.errorMessage, contains('per number'));
    });

    test('palti flag is stored and distinguishes otherwise-equal entries', () {
      c.addEntry(selection: '14', pointsStaked: 50, palti: true, playType: 'palti');
      c.addEntry(selection: '14', pointsStaked: 50, palti: false, playType: 'palti');
      c.dedupeCurrent();
      // Same selection, different palti -> both survive dedupe.
      expect(c.currentEntries, hasLength(2));
      c.dedupeCurrent(); // idempotent
      expect(c.currentEntries, hasLength(2));
    });

    test('dedupeCurrent drops exact duplicates only', () {
      c.addEntry(selection: '42', pointsStaked: 50, playType: 'jodi');
      c.addEntry(selection: '42', pointsStaked: 50, playType: 'jodi');
      c.dedupeCurrent();
      expect(c.currentEntries, hasLength(1));
    });

    test('removeSelection clears only the matching (type, selection)', () {
      c.addEntry(selection: '42', pointsStaked: 50, playType: 'jodi');
      c.addEntry(selection: '7', pointsStaked: 10, playType: 'single');
      c.removeSelection('jodi', '42');
      expect(c.currentEntries, hasLength(1));
      expect(c.currentEntries.single.playType, 'single');
    });

    test('crossing expands digits into ordered pairs at the per-pair stake', () {
      c.selectTab(1);
      expect(c.addCrossingDigits('12', 50), isTrue);
      expect(c.currentEntries.map((e) => e.selection), ['11', '12', '21', '22']);
      expect(c.currentEntries.every((e) => e.playType == 'crossing'), isTrue);
      expect(c.totalStake, 200);
    });

    test('all three modes have separate entry lists', () {
      c.addEntry(selection: '42', pointsStaked: 50, playType: 'jodi');
      c.selectTab(1);
      c.addCrossingDigits('12', 10);
      expect(c.activePlayTypes, ['jodi', 'crossing', 'palti']);
      expect(c.currentEntries, hasLength(4));
      c.selectTab(2);
      expect(c.currentEntries, isEmpty);
      c.selectTab(0);
      expect(c.currentEntries, hasLength(1));
    });

    test('selectTab is bounded and ignores same-tab taps', () {
      c.selectTab(0); // no-op
      c.selectTab(99); // out of range
      c.selectTab(-1);
      expect(c.activeTabIndex, 0);
    });
  });
}
