import 'package:flutter_test/flutter_test.dart';
import 'package:shri_ji_bazaar/features/splash/data/models/splash_model.dart';

void main() {
  test('Invalid production URL cannot trigger a mandatory update', () {
    final status = SplashModel.fromJson({'apk_url':'Shreeji bazar.com','latest_version':'1.0.0','force_update':true});
    expect(status.offersUpdate('0.9.0'), isFalse);
  });
  for (final force in [true, false]) {
    test('APK version comparison and force flag $force', () {
      final status = SplashModel.fromJson({'apk_url':'https://example.com/app.apk','latest_version':'1.10.0','force_update':force,'apk_changelog':'Fixes'});
      expect(status.offersUpdate('1.9.0'), isTrue);
      expect(status.offersUpdate('1.10.0'), isFalse);
      expect(status.offersUpdate('2.0.0'), isFalse);
      expect(status.forceUpdate, force);
      expect(status.apkChangelog, 'Fixes');
    });
  }
}
