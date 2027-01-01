import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'api.dart';

/// How SMS messages are sent:
/// - [panel]: the server sends them through the SMS panel (Kavenegar / webhook).
/// - [phone]: the Android app sends them directly with the phone's own SIM card.
enum SmsSendMode { panel, phone }

class SmsSendSettings {
  static const String _key = 'dc_sms_send_mode';
  static SmsSendMode _mode = SmsSendMode.panel;

  static SmsSendMode get mode => _mode;

  static Future<SmsSendMode> load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      _mode = prefs.getString(_key) == 'phone' ? SmsSendMode.phone : SmsSendMode.panel;
    } catch (_) {
      _mode = SmsSendMode.panel;
    }
    return _mode;
  }

  static Future<void> setMode(SmsSendMode mode) async {
    _mode = mode;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_key, mode == SmsSendMode.phone ? 'phone' : 'panel');
    } catch (_) {}
  }
}

/// Bridge to the native Android SMS sender (MainActivity.kt).
class PhoneSms {
  static const MethodChannel _channel = MethodChannel('ir.daftarche/sms');

  static Future<bool> hasPermission() async {
    try {
      return await _channel.invokeMethod<bool>('hasPermission') ?? false;
    } catch (_) {
      return false;
    }
  }

  /// Shows the Android permission dialog for sending SMS. Returns true when granted.
  static Future<bool> requestPermission() async {
    try {
      return await _channel.invokeMethod<bool>('requestPermission') ?? false;
    } catch (_) {
      return false;
    }
  }

  static Future<void> send({required String phone, required String body}) async {
    await _channel.invokeMethod('send', {'phone': phone, 'body': body});
  }

  /// Hands the scheduled phone-sent messages to Android's AlarmManager so they
  /// are still sent at their time when the app is closed.
  static Future<void> syncSchedule(List<SmsMessage> messages, {required String spaceKey}) async {
    try {
      final active = messages
          .where((m) => m.sender == 'phone' && m.status == 'scheduled')
          .map((m) => {
                'id': m.id,
                'phone': m.phone,
                'body': m.body,
                'at': m.scheduledAt.millisecondsSinceEpoch,
              })
          .toList();
      await _channel.invokeMethod('syncSchedule', {'space': spaceKey, 'messages': active});
    } catch (_) {}
  }

  static Future<void> clearSchedule() async {
    try {
      await _channel.invokeMethod('clearSchedule');
    } catch (_) {}
  }
}

class PhoneSmsDispatchResult {
  final int sent;
  final int failed;
  final bool needsPermission;
  const PhoneSmsDispatchResult({this.sent = 0, this.failed = 0, this.needsPermission = false});
  bool get changed => sent > 0 || failed > 0;
}

/// Sends every due scheduled message that is marked `sender = phone` with the
/// phone's own SIM card and reports the result to the server.
class PhoneSmsDispatcher {
  static bool _busy = false;

  static Future<PhoneSmsDispatchResult> dispatchDue({
    required ApiClient client,
    required String spaceKey,
    List<SmsMessage>? messages,
    bool askPermission = false,
  }) async {
    if (_busy) return const PhoneSmsDispatchResult();
    _busy = true;
    var sent = 0;
    var failed = 0;
    try {
      var items = messages;
      if (items == null) {
        final result = await client.listSms(spaceKey);
        items = result.messages;
      }
      final threshold = DateTime.now().add(const Duration(seconds: 5));
      final due = items
          .where((m) => m.sender == 'phone' && m.status == 'scheduled' && !m.scheduledAt.isAfter(threshold))
          .toList();
      if (due.isEmpty) return const PhoneSmsDispatchResult();
      var allowed = await PhoneSms.hasPermission();
      if (!allowed && askPermission) allowed = await PhoneSms.requestPermission();
      if (!allowed) return const PhoneSmsDispatchResult(needsPermission: true);
      for (final message in due) {
        try {
          await PhoneSms.send(phone: message.phone, body: message.body);
        } catch (error) {
          failed += 1;
          var text = 'ارسال با گوشی ناموفق بود.';
          if (error is PlatformException) text = (error.message ?? text).toString();
          try {
            await client.markSmsFailed(spaceKey, message.id, text);
          } catch (_) {}
          continue;
        }
        try {
          await client.markSmsSent(spaceKey, message.id);
          sent += 1;
        } catch (_) {
          // The SMS left the phone; the next sync reports the correct state.
        }
      }
      return PhoneSmsDispatchResult(sent: sent, failed: failed);
    } catch (_) {
      return PhoneSmsDispatchResult(sent: sent, failed: failed);
    } finally {
      _busy = false;
    }
  }
}
