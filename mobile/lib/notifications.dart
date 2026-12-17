import 'dart:ui';
import 'package:flutter/widgets.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_timezone/flutter_timezone.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:timezone/data/latest_all.dart' as tzdata;
import 'package:timezone/timezone.dart' as tz;
import 'package:workmanager/workmanager.dart';
import 'api.dart';

const String backgroundTaskName = 'daftarcheReminderSync';
const String backgroundTaskUnique = 'daftarche.reminder.sync';

Future<void> _initTimezone() async {
  tzdata.initializeTimeZones();
  try {
    final info = await FlutterTimezone.getLocalTimezone();
    tz.setLocalLocation(tz.getLocation(info.identifier));
  } catch (_) {
    try {
      tz.setLocalLocation(tz.getLocation('Asia/Tehran'));
    } catch (_) {}
  }
}

class NotificationService {
  static final FlutterLocalNotificationsPlugin _plugin = FlutterLocalNotificationsPlugin();
  static bool _initialized = false;

  static Future<void> init({bool askPermissions = true}) async {
    if (!_initialized) {
      await _initTimezone();
      const android = AndroidInitializationSettings('@mipmap/ic_launcher');
      const settings = InitializationSettings(android: android);
      await _plugin.initialize(settings: settings);
      _initialized = true;
    }
    if (askPermissions) {
      try {
        final androidPlugin = _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
        await androidPlugin?.requestNotificationsPermission();
        await androidPlugin?.requestExactAlarmsPermission();
      } catch (_) {}
    }
  }

  static Future<void> syncReminders(Space space, List<Reminder> reminders, int? myUserId, {int slot = 0}) async {
    try {
      if (!_initialized) await init(askPermissions: false);
      final androidPlugin = _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
      for (int i = 0; i < 100; i++) {
        final id = 5000 + slot * 100 + i;
        try {
          await androidPlugin?.cancel(id: id);
        } catch (_) {}
      }
      final now = DateTime.now();
      final active = reminders.where((r) {
        if (r.done || !r.remindAt.isAfter(now)) return false;
        if (space.type == 'personal') return true;
        if (!r.onlyMe) return true;
        return myUserId != null && r.createdBy == myUserId;
      }).toList()
        ..sort((a, b) => a.remindAt.compareTo(b.remindAt));

      int index = 0;
      for (final reminder in active.take(100)) {
        final id = 5000 + slot * 100 + index;
        index += 1;
        final scheduled = tz.TZDateTime.from(reminder.remindAt, tz.local);
        final body = reminder.note.isNotEmpty ? '${reminder.note}\n${space.type == 'team' ? 'یادآور تیمی • ${space.name}' : 'یادآور شخصی'}' : (space.type == 'team' ? 'یادآور تیمی • ${space.name}' : 'یادآور شخصی');
        const details = NotificationDetails(
          android: AndroidNotificationDetails(
            'daftarche_reminders',
            'یادآورهای دفترچه',
            channelDescription: 'یادآور کارها و رویدادها',
            importance: Importance.max,
            priority: Priority.high,
          ),
        );
        try {
          await _plugin.zonedSchedule(
            id: id,
            title: '⏰ ${reminder.title}',
            body: body,
            scheduledDate: scheduled,
            notificationDetails: details,
            androidScheduleMode: AndroidScheduleMode.exactAllowWhileIdle,
            payload: 'reminder:${reminder.id}',
          );
        } catch (_) {
          // Exact alarms may be disabled by the user; fall back to an inexact reminder.
          try {
            await _plugin.zonedSchedule(
              id: id,
              title: '⏰ ${reminder.title}',
              body: body,
              scheduledDate: scheduled,
              notificationDetails: details,
              androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
              payload: 'reminder:${reminder.id}',
            );
          } catch (_) {}
        }
      }
    } catch (_) {
      // Notifications are best-effort and must never block the app.
    }
  }

  static Future<void> cancelAllReminderSlots() async {
    try {
      if (!_initialized) await init(askPermissions: false);
      final androidPlugin = _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
      for (int slot = 0; slot < 12; slot++) {
        for (int i = 0; i < 100; i++) {
          try {
            await androidPlugin?.cancel(id: 5000 + slot * 100 + i);
          } catch (_) {}
        }
      }
    } catch (_) {}
  }

  static Future<void> registerBackgroundSync() async {
    try {
      await Workmanager().initialize(callbackDispatcher);
      await Workmanager().registerPeriodicTask(
        backgroundTaskUnique,
        backgroundTaskName,
        frequency: const Duration(minutes: 15),
        constraints: Constraints(networkType: NetworkType.connected),
        existingWorkPolicy: ExistingPeriodicWorkPolicy.keep,
      );
    } catch (_) {}
  }
}

@pragma('vm:entry-point')
void callbackDispatcher() {
  Workmanager().executeTask((task, inputData) async {
    try {
      DartPluginRegistrant.ensureInitialized();
      WidgetsFlutterBinding.ensureInitialized();
      final prefs = await SharedPreferences.getInstance();
      final server = prefs.getString('dc_server') ?? '';
      final mode = prefs.getString('dc_mode') ?? '';
      final cred = prefs.getString('dc_cred') ?? '';
      if (server.isEmpty || cred.isEmpty) return true;
      final client = ApiClient(serverUrl: server, mode: mode, credential: cred);
      final session = await client.fetchSession();
      final userId = int.tryParse('${(session['user'] as Map?)?['id']}');
      final spaces = (session['spaces'] as List? ?? []).whereType<Map>().map((e) => Space.fromJson(Map<String, dynamic>.from(e))).toList();
      await NotificationService.init(askPermissions: false);
      int slot = 0;
      for (final space in spaces.take(12)) {
        try {
          final reminders = await client.listReminders(space.key);
          await NotificationService.syncReminders(space, reminders, userId, slot: slot);
        } catch (_) {}
        slot += 1;
      }
      return true;
    } catch (_) {
      return true;
    }
  });
}
