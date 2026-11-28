import 'package:flutter/foundation.dart';
import '../../domain/entities/referral_entity.dart';
import '../../../../features/profile/domain/entities/profile_entity.dart';
import '../../domain/usecases/get_referral_stats.dart';
import '../../domain/usecases/get_referral_list.dart';
import '../../../../features/profile/domain/usecases/get_profile.dart';
import 'package:share_plus/share_plus.dart';

class ReferralController extends ChangeNotifier {
  final GetReferralStats getReferralStats;
  final GetReferralList getReferralList;
  final GetProfileUseCase getProfile;
  ReferralController({required this.getReferralStats, required this.getReferralList, required this.getProfile});

  String? referralCode;
  bool loading = false;
  bool statsLoading = false;
  int totalPointsEarned = 0;
  int totalReferrals = 0;
  int completedReferrals = 0;
  List<ReferralEntity> referralList = [];
  String? error;

  Future<void> loadReferralData() async {
    if (loading) return;
    loading = true;
    error = null;
    notifyListeners();

    try {
      final results = await Future.wait<Object?>([
        getProfile.execute(),
        getReferralStats(),
        getReferralList(),
      ]);
      final profile = results[0] as ProfileEntity;
      referralCode = profile.referralCode;
      final stats = results[1] as ReferralStatsEntity;
      totalReferrals = stats.totalReferrals;
      completedReferrals = stats.completedReferrals;
      totalPointsEarned = stats.totalPointsEarned;
      referralList = results[2] as List<ReferralEntity>;
    } catch (e) {
      error = e.toString();
      if (kDebugMode) debugPrint('Failed to load referral data: $e');
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> shareReferralLink() async {
    final code = referralCode;
    if (code == null || code.isEmpty) return;

    final appLink = Uri(
      scheme: 'shrijibazaar',
      host: 'register',
      queryParameters: {'ref': code.trim().toUpperCase()},
    ).toString();

    // share_plus: [text] and [uri] are mutually exclusive, so share the
    // deep-link; the referral code stays in the link as ?ref=CODE, and
    // non-URI platforms fall back to sharing it as plain text.
    await SharePlus.instance.share(ShareParams(
      text: 'Join Shri Ji Bazaar using my referral code $code and earn bonus points!\n\n'
          'Open in app: $appLink',
      subject: 'Join Shri Ji Bazaar',
    ));
  }
}
