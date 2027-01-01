import 'dart:async';
import 'package:material_ui/material_ui.dart';
import 'api.dart';
import 'notifications.dart';
import 'sheets.dart';
import 'sms_sender.dart';
import 'utils.dart';
import 'widgets.dart';

/* ================================= Notes ================================= */

class NotesScreen extends StatefulWidget {
  final ApiClient client;
  final Space space;
  const NotesScreen({super.key, required this.client, required this.space});
  @override
  State<NotesScreen> createState() => _NotesScreenState();
}

class _NotesScreenState extends State<NotesScreen> {
  List<Note> _notes = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await widget.client.listNotes(widget.space.key);
      if (!mounted) return;
      setState(() {
        _notes = list;
        _error = null;
        _loading = false;
      });
    } catch (e) {
      if (mounted) setState(() {
        _error = apiErrorText(e);
        _loading = false;
      });
    }
  }

  Future<void> _add() async {
    final result = await showNoteForm(context, client: widget.client, space: widget.space);
    if (result == true) {
      await _load();
      if (mounted) showAppSnack(context, 'یادداشت ثبت شد.');
    }
  }

  Future<void> _edit(Note note) async {
    final result = await showNoteForm(context, client: widget.client, space: widget.space, note: note);
    if (result == true) await _load();
  }

  Future<void> _delete(Note note) async {
    final ok = await confirmDialog(context, title: 'حذف یادداشت', text: 'یادداشت حذف شود؟');
    if (!ok) return;
    try {
      await widget.client.deleteNote(widget.space.key, note.id);
      await _load();
    } catch (e) {
      if (mounted) showAppSnack(context, apiErrorText(e), error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) return Center(child: Text(_error!));
    if (_notes.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.sticky_note_2_outlined, size: 48, color: kMuted),
            const SizedBox(height: 12),
            const Text('یادداشتی نیست.', style: TextStyle(color: kMuted)),
            const SizedBox(height: 12),
            FilledButton(onPressed: _add, child: const Text('یادداشت جدید')),
          ],
        ),
      );
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _notes.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (ctx, i) {
          final n = _notes[i];
          return AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (n.title.isNotEmpty) Text(n.title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15, color: kInk)),
                if (n.content.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Text(n.content, style: const TextStyle(fontSize: 13, color: kInk, height: 1.6))),
                if (n.link.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Text(n.link, style: const TextStyle(fontSize: 12, color: kPrimary))),
                if (n.image.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Text('عکس: ${n.image.substring(0, n.image.length > 40 ? 40 : n.image.length)}…', style: const TextStyle(fontSize: 11, color: kMuted))),
                if (n.aiQa.isNotEmpty) ...[
                  const Divider(height: 16),
                  ...n.aiQa.map((q) => Padding(
                        padding: const EdgeInsets.only(bottom: 6),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text((q['q'] ?? '').toString(), style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12.5, color: kInk)),
                            if ((q['a'] ?? '').toString().isNotEmpty) Text((q['a'] ?? '').toString(), style: const TextStyle(fontSize: 12.5, color: kMuted, height: 1.5)),
                            if (q['pending'] == true) const Text('در انتظار تحلیل توسط Buffy', style: TextStyle(fontSize: 11, color: kMuted, fontStyle: FontStyle.italic)),
                          ],
                        ),
                      )),
                ],
                const SizedBox(height: 8),
                Row(
                  children: [
                    TextButton(onPressed: () => _edit(n), child: const Text('ویرایش')),
                    const SizedBox(width: 8),
                    TextButton(onPressed: () => _delete(n), child: const Text('حذف', style: TextStyle(color: Colors.red))),
                  ],
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}

/* ================================ Reminders ================================ */

class RemindersScreen extends StatefulWidget {
  final ApiClient client;
  final Space space;
  final int? myUserId;
  const RemindersScreen({super.key, required this.client, required this.space, required this.myUserId});
  @override
  State<RemindersScreen> createState() => _RemindersScreenState();
}

class _RemindersScreenState extends State<RemindersScreen> {
  List<Reminder> _reminders = [];
  bool _loading = true;
  String? _error;
  String _filter = 'open';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await widget.client.listReminders(widget.space.key);
      list.sort((a, b) => a.remindAt.compareTo(b.remindAt));
      if (!mounted) return;
      setState(() {
        _reminders = list;
        _error = null;
        _loading = false;
      });
      await NotificationService.syncReminders(widget.space, list, widget.myUserId);
    } catch (e) {
      if (mounted) setState(() {
        _error = apiErrorText(e);
        _loading = false;
      });
    }
  }

  Future<void> _add() async {
    final result = await showReminderForm(context, client: widget.client, space: widget.space);
    if (result != null) {
      await _load();
      if (mounted) showAppSnack(context, 'یادآور ثبت شد و نوتیفیکیشن آن زمان‌بندی شد.');
    }
  }

  Future<void> _edit(Reminder reminder) async {
    final result = await showReminderForm(context, client: widget.client, space: widget.space, reminder: reminder);
    if (result != null) await _load();
  }

  Future<void> _toggle(Reminder reminder) async {
    try {
      await widget.client.updateReminder(widget.space.key, reminder.id, {'done': !reminder.done});
      await _load();
    } catch (e) {
      if (mounted) showAppSnack(context, apiErrorText(e), error: true);
    }
  }

  Future<void> _delete(Reminder reminder) async {
    final ok = await confirmDialog(context, title: 'حذف یادآور', text: 'یادآور «${reminder.title}» حذف شود؟');
    if (!ok) return;
    try {
      await widget.client.deleteReminder(widget.space.key, reminder.id);
      await _load();
    } catch (e) {
      if (mounted) showAppSnack(context, apiErrorText(e), error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final pending = _reminders.where((r) => !r.done).toList();
    final shown = switch (_filter) { 'all' => _reminders, 'done' => _reminders.where((r) => r.done).toList(), _ => pending };
    return Scaffold(
      backgroundColor: kBg,
      appBar: AppBar(
        title: const Text('یادآورها', style: TextStyle(fontWeight: FontWeight.w700)),
        backgroundColor: kBg,
        surfaceTintColor: Colors.transparent,
        actions: [IconButton(onPressed: _load, icon: const Icon(Icons.refresh_rounded), tooltip: 'به‌روزرسانی')],
      ),
      floatingActionButton: FloatingActionButton.extended(onPressed: _add, icon: const Icon(Icons.add_alarm_rounded), label: const Text('یادآور جدید')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 100),
                children: [
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(color: kSoftGreen, borderRadius: BorderRadius.circular(14)),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Icon(Icons.notifications_active_rounded, color: kPrimary, size: 20),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            widget.space.type == 'team'
                                ? 'یادآورهای «همه تیم» برای اعضای تیم نمایش داده می‌شوند. هر عضو با باز کردن یا همگام‌سازی اپ در پس‌زمینه، نوتیفیکیشن را روی گوشی خود می‌گیرد.'
                                : 'یادآورها در زمان تعیین‌شده روی همین گوشی نوتیفیکیشن می‌دهند. اپ باید یک بار باز شده و اجازه نوتیفیکیشن داده شده باشد.',
                            style: const TextStyle(fontSize: 12, color: kPrimaryDark, height: 1.7),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  ChoiceChipBar(
                    selected: _filter,
                    onSelected: (v) => setState(() => _filter = v),
                    options: [
                      (value: 'open', label: 'پیش‌رو (${faDigits(pending.length)})'),
                      (value: 'all', label: 'همه (${faDigits(_reminders.length)})'),
                      (value: 'done', label: 'انجام‌شده (${faDigits(_reminders.length - pending.length)})'),
                    ],
                  ),
                  const SizedBox(height: 12),
                  if (_error != null)
                    Padding(padding: const EdgeInsets.only(bottom: 10), child: Text(_error!, style: const TextStyle(color: kDanger)))
                  else if (shown.isEmpty)
                    EmptyState(
                      icon: Icons.alarm_off_rounded,
                      title: _filter == 'done' ? 'یادآور انجام‌شده‌ای ندارید' : 'یادآوری ندارید',
                      text: 'یادآور بسازید تا در زمان مقرر روی گوشی شما و همکاران تیمی نوتیفیکیشن بیاید.',
                      buttonLabel: 'یادآور جدید',
                      onPressed: _add,
                    )
                  else
                    ...shown.map((r) => Padding(
                          padding: const EdgeInsets.only(bottom: 9),
                          child: ReminderTile(reminder: r, space: widget.space, onTap: () => _edit(r), onToggle: () => _toggle(r), onDelete: () => _delete(r)),
                        )),
                ],
              ),
            ),
    );
  }
}

/* ================================== SMS =================================== */

class SmsScreen extends StatefulWidget {
  final ApiClient client;
  final Space space;
  final int? presetContactId;
  const SmsScreen({super.key, required this.client, required this.space, this.presetContactId});
  @override
  State<SmsScreen> createState() => _SmsScreenState();
}

class _SmsScreenState extends State<SmsScreen> {
  List<SmsMessage> _messages = [];
  List<Contact> _contacts = [];
  bool _configured = false;
  String _provider = 'none';
  bool _loading = true;
  String? _error;
  String _filter = 'all';
  bool _openedPreset = false;
  SmsSendMode _mode = SmsSendMode.panel;
  bool _smsPermission = false;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    SmsSendSettings.load().then((mode) async {
      final allowed = await PhoneSms.hasPermission();
      if (!mounted) return;
      setState(() {
        _mode = mode;
        _smsPermission = allowed;
      });
    });
    _timer = Timer.periodic(const Duration(seconds: 20), (_) {
      if (mounted && SmsSendSettings.mode == SmsSendMode.phone) _load(silent: true);
    });
    _load().then((_) {
      if (!_openedPreset && widget.presetContactId != null && mounted) {
        _openedPreset = true;
        _compose(widget.presetContactId);
      }
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    try {
      final results = await Future.wait([widget.client.listSms(widget.space.key), widget.client.listContacts(widget.space.key)]);
      if (!mounted) return;
      final sms = results[0] as SmsResult;
      setState(() {
        _messages = sms.messages;
        _configured = sms.configured;
        _provider = sms.provider;
        _contacts = results[1] as List<Contact>;
        _mode = SmsSendSettings.mode;
        _error = null;
        _loading = false;
      });
      await PhoneSms.syncSchedule(_messages, spaceKey: widget.space.key);
      final phoneMode = SmsSendSettings.mode == SmsSendMode.phone;
      final allowed = await PhoneSms.hasPermission();
      if (phoneMode) {
        final result = await PhoneSmsDispatcher.dispatchDue(client: widget.client, spaceKey: widget.space.key, messages: _messages);
        if (result.changed) {
          final fresh = await widget.client.listSms(widget.space.key);
          if (!mounted) return;
          setState(() {
            _messages = fresh.messages;
            _configured = fresh.configured;
            _provider = fresh.provider;
          });
          await PhoneSms.syncSchedule(_messages, spaceKey: widget.space.key);
        }
      }
      if (mounted && allowed != _smsPermission) setState(() => _smsPermission = allowed);
    } catch (e) {
      if (mounted && !silent) setState(() {
        _error = apiErrorText(e);
        _loading = false;
      });
    }
  }

  Future<void> _setMode(SmsSendMode mode) async {
    if (mode == _mode) return;
    await SmsSendSettings.setMode(mode);
    if (!mounted) return;
    setState(() => _mode = mode);
    if (mode == SmsSendMode.phone) {
      final ok = await PhoneSms.requestPermission();
      final allowed = await PhoneSms.hasPermission();
      if (!mounted) return;
      setState(() => _smsPermission = allowed);
      showAppSnack(context, ok ? 'ارسال با گوشی فعال شد و دسترسی پیامک داده شد.' : 'بدون اجازه پیامک، ارسال با گوشی ممکن نیست.', error: !ok);
      await _load();
    } else {
      await _load();
    }
  }

  Future<void> _grantPermission() async {
    final ok = await PhoneSms.requestPermission();
    final allowed = await PhoneSms.hasPermission();
    if (!mounted) return;
    setState(() => _smsPermission = allowed);
    if (ok) await _load();
    if (mounted) showAppSnack(context, ok ? 'دسترسی پیامک داده شد.' : 'دسترسی پیامک داده نشد.', error: !ok);
  }

  Future<void> _compose([int? presetContactId]) async {
    final result = await showSmsForm(context, client: widget.client, space: widget.space, contacts: _contacts, presetContactId: presetContactId);
    if (result != null) {
      await _load();
      if (!mounted) return;
      if (SmsSendSettings.mode == SmsSendMode.phone) {
        showAppSnack(context, 'پیامک با گوشی شما در زمان مقرر ارسال می‌شود، حتی اگر برنامه بسته باشد.');
      } else {
        showAppSnack(context, _configured ? 'پیامک زمان‌بندی شد و در زمان مقرر ارسال می‌شود.' : 'پیامک ذخیره و زمان‌بندی شد. بعد از تنظیم سرویس پیامک روی سرور، ارسال می‌شود.');
      }
    }
  }

  Future<void> _edit(SmsMessage sms) async {
    final result = await showSmsForm(context, client: widget.client, space: widget.space, contacts: _contacts, sms: sms);
    if (result != null) await _load();
  }

  Future<void> _cancel(SmsMessage sms) async {
    final ok = await confirmDialog(context, title: 'لغو پیامک', text: 'ارسال این پیامک به ${sms.contactName ?? faDigits(sms.phone)} لغو شود؟', confirm: 'لغو پیامک');
    if (!ok) return;
    try {
      await widget.client.cancelSms(widget.space.key, sms.id);
      await _load();
    } catch (e) {
      if (mounted) showAppSnack(context, apiErrorText(e), error: true);
    }
  }

  Future<void> _retry(SmsMessage sms) async {
    try {
      await widget.client.retrySms(widget.space.key, sms.id);
      await _load();
      if (!mounted) return;
      if (SmsSendSettings.mode == SmsSendMode.phone) {
        showAppSnack(context, 'ارسال دوباره با گوشی شما انجام می‌شود.');
      } else {
        showAppSnack(context, _configured ? 'ارسال دوباره زمان‌بندی شد.' : 'پیامک دوباره زمان‌بندی شد؛ اما سرویس پیامک سرور هنوز تنظیم نشده است.');
      }
    } catch (e) {
      if (mounted) showAppSnack(context, apiErrorText(e), error: true);
    }
  }

  Future<void> _delete(SmsMessage sms) async {
    final ok = await confirmDialog(context, title: 'حذف پیامک', text: 'این پیامک از فهرست حذف شود؟');
    if (!ok) return;
    try {
      await widget.client.deleteSms(widget.space.key, sms.id);
      await _load();
    } catch (e) {
      if (mounted) showAppSnack(context, apiErrorText(e), error: true);
    }
  }

  Color _smsColor(String status) {
    switch (status) {
      case 'sent':
        return kPrimary;
      case 'failed':
        return kDanger;
      case 'canceled':
        return kMuted;
      default:
        return const Color(0xFF2563EB);
    }
  }

  @override
  Widget build(BuildContext context) {
    final shown = _filter == 'all' ? _messages : _messages.where((m) => m.status == _filter).toList();
    final phoneMode = _mode == SmsSendMode.phone;
    final active = phoneMode ? _smsPermission : _configured;
    final bannerText = phoneMode
        ? (_smsPermission
            ? 'ارسال با گوشی خودتان فعال است. پیامک‌ها با سیم‌کارت همین گوشی در زمان مقرر ارسال می‌شوند، حتی اگر برنامه بسته باشد. هزینه پیامک روی سیم‌کارت شما حساب می‌شود.'
            : 'برای ارسال با گوشی خودتان، اجازه ارسال پیامک را بدهید.')
        : (_configured
            ? 'سرویس پیامک فعال است (${_provider == 'kavenegar' ? 'کاوه‌نگار' : _provider == 'webhook' ? 'وب‌هوک' : _provider}). پیامک‌های زمان‌بندی‌شده در زمان مقرر ارسال می‌شوند.'
            : 'سرویس پیامک سرور هنوز تنظیم نشده است. پیامک‌ها ذخیره و زمان‌بندی می‌شوند، اما ارسال نمی‌شوند تا وقتی مدیر سرور کلید سرویس پیامک را در تنظیمات Render قرار دهد (راهنما در README).');
    return Scaffold(
      backgroundColor: kBg,
      appBar: AppBar(
        title: const Text('پیامک‌ها', style: TextStyle(fontWeight: FontWeight.w700)),
        backgroundColor: kBg,
        surfaceTintColor: Colors.transparent,
        actions: [IconButton(onPressed: _load, icon: const Icon(Icons.refresh_rounded), tooltip: 'به‌روزرسانی')],
      ),
      floatingActionButton: FloatingActionButton.extended(onPressed: () => _compose(), icon: const Icon(Icons.sms_rounded), label: const Text('پیامک جدید')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 100),
                children: [
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: active ? kSoftGreen : const Color(0xFFFFF6E5),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: active ? const Color(0xFFCBE6DD) : const Color(0xFFF1D9A6)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        ChoiceChipBar(
                          selected: phoneMode ? 'phone' : 'panel',
                          onSelected: (v) => _setMode(v == 'phone' ? SmsSendMode.phone : SmsSendMode.panel),
                          options: const [
                            (value: 'panel', label: 'پنل پیامکی (سرور)'),
                            (value: 'phone', label: 'گوشی خودم (سیم‌کارت)'),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Icon(active ? Icons.verified_rounded : Icons.info_outline_rounded, color: active ? kPrimary : const Color(0xFFB26A00), size: 20),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                bannerText,
                                style: TextStyle(fontSize: 12, color: active ? kPrimaryDark : const Color(0xFF8A5200), height: 1.7),
                              ),
                            ),
                          ],
                        ),
                        if (phoneMode && !_smsPermission)
                          Align(
                            alignment: AlignmentDirectional.centerStart,
                            child: TextButton.icon(
                              onPressed: _grantPermission,
                              icon: const Icon(Icons.lock_open_rounded, size: 17),
                              label: const Text('دادن اجازه پیامک'),
                            ),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  ChoiceChipBar(
                    selected: _filter,
                    onSelected: (v) => setState(() => _filter = v),
                    options: [
                      (value: 'all', label: 'همه (${faDigits(_messages.length)})'),
                      (value: 'scheduled', label: 'زمان‌بندی‌شده (${faDigits(_messages.where((m) => m.status == 'scheduled').length)})'),
                      (value: 'sent', label: 'ارسال‌شده (${faDigits(_messages.where((m) => m.status == 'sent').length)})'),
                      (value: 'failed', label: 'ناموفق (${faDigits(_messages.where((m) => m.status == 'failed').length)})'),
                      (value: 'canceled', label: 'لغوشده (${faDigits(_messages.where((m) => m.status == 'canceled').length)})'),
                    ],
                  ),
                  const SizedBox(height: 12),
                  if (_error != null)
                    Padding(padding: const EdgeInsets.only(bottom: 10), child: Text(_error!, style: const TextStyle(color: kDanger)))
                  else if (shown.isEmpty)
                    EmptyState(
                      icon: Icons.mark_email_unread_rounded,
                      title: _filter == 'all' ? 'هنوز پیامکی ندارید' : 'پیامکی در این وضعیت نیست',
                      text: 'پیامک جدید بسازید؛ گیرنده، متن و زمان ارسال را خودتان انتخاب کنید.',
                      buttonLabel: 'پیامک جدید',
                      onPressed: () => _compose(),
                    )
                  else
                    ...shown.map((sms) => Padding(padding: const EdgeInsets.only(bottom: 9), child: _smsCard(sms))),
                ],
              ),
            ),
    );
  }

  Widget _smsCard(SmsMessage sms) {
    final color = _smsColor(sms.status);
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(sms.contactName ?? faDigits(sms.phone), style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14, color: kInk)),
                    const SizedBox(height: 2),
                    Text(sms.contactName != null ? faDigits(sms.phone) : 'شماره دستی', textDirection: TextDirection.ltr, textAlign: TextAlign.right, style: const TextStyle(fontSize: 11.5, color: kMuted)),
                  ],
                ),
              ),
              StatusPill(label: smsStatusLabels[sms.status] ?? sms.status, color: color, small: true),
              const SizedBox(width: 6),
              if (sms.kind == 'task_status') const StatusPill(label: 'وضعیت کار', color: Color(0xFF7C3AED), small: true),
              if (sms.sender == 'phone') ...const [
                SizedBox(width: 6),
                StatusPill(label: 'گوشی من', color: Color(0xFF0E7490), small: true),
              ],
            ],
          ),
          const SizedBox(height: 9),
          Text(sms.body, style: const TextStyle(fontSize: 13.5, color: kInk, height: 1.8)),
          if (sms.taskTitle != null && sms.taskTitle!.isNotEmpty)
            Padding(padding: const EdgeInsets.only(top: 5), child: Text('بابت کار: ${sms.taskTitle}', style: const TextStyle(fontSize: 11.5, color: kMuted))),
          const SizedBox(height: 9),
          Row(
            children: [
              const Icon(Icons.schedule_rounded, size: 14, color: kMuted),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  '${sms.status == 'sent' && sms.sentAt != null ? 'ارسال: ${formatJalali(sms.sentAt!, withTime: true)}' : 'زمان ارسال: ${formatJalali(sms.scheduledAt, withTime: true)}'}',
                  style: const TextStyle(fontSize: 11.5, color: kMuted),
                ),
              ),
              if (sms.status == 'scheduled') ...[
                IconButton(visualDensity: VisualDensity.compact, onPressed: () => _edit(sms), icon: const Icon(Icons.edit_outlined, size: 19, color: kPrimary), tooltip: 'ویرایش'),
                IconButton(visualDensity: VisualDensity.compact, onPressed: () => _cancel(sms), icon: const Icon(Icons.cancel_outlined, size: 19, color: Color(0xFF9AA9A3)), tooltip: 'لغو ارسال'),
              ] else ...[
                if (sms.status == 'failed' || sms.status == 'canceled')
                  TextButton(onPressed: () => _retry(sms), child: const Text('ارسال دوباره')),
                IconButton(visualDensity: VisualDensity.compact, onPressed: () => _delete(sms), icon: const Icon(Icons.delete_outline_rounded, size: 19, color: Color(0xFF9AA9A3)), tooltip: 'حذف'),
              ],
            ],
          ),
          if (sms.error.isNotEmpty)
            Container(
              width: double.infinity,
              margin: const EdgeInsets.only(top: 6),
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(color: const Color(0xFFFDECEC), borderRadius: BorderRadius.circular(8)),
              child: Text('خطا: ${sms.error}', style: const TextStyle(fontSize: 11.5, color: kDanger, height: 1.6)),
            ),
        ],
      ),
    );
  }
}

/* =============================== Categories =============================== */

class CategoriesScreen extends StatefulWidget {
  final ApiClient client;
  final Space space;
  const CategoriesScreen({super.key, required this.client, required this.space});
  @override
  State<CategoriesScreen> createState() => _CategoriesScreenState();
}

class _CategoriesScreenState extends State<CategoriesScreen> {
  List<Category> _categories = [];
  bool _loading = true;
  String? _error;
  String _kind = 'task';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await widget.client.listCategories(widget.space.key);
      if (!mounted) return;
      setState(() {
        _categories = list;
        _error = null;
        _loading = false;
      });
    } catch (e) {
      if (mounted) setState(() {
        _error = apiErrorText(e);
        _loading = false;
      });
    }
  }

  Future<void> _edit([Category? category]) async {
    final result = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      builder: (_) => _CategoryFormSheet(client: widget.client, space: widget.space, kind: _kind, category: category),
    );
    if (result == true) await _load();
  }

  Future<void> _delete(Category category) async {
    final ok = await confirmDialog(context, title: 'حذف دسته‌بندی', text: 'دسته‌بندی «${category.name}» حذف شود؟ کارها یا پروژه‌های این دسته باقی می‌مانند و بدون دسته می‌شوند.');
    if (!ok) return;
    try {
      await widget.client.deleteCategory(widget.space.key, category.id);
      await _load();
    } catch (e) {
      if (mounted) showAppSnack(context, apiErrorText(e), error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final shown = _categories.where((c) => c.kind == _kind).toList();
    return Scaffold(
      backgroundColor: kBg,
      appBar: AppBar(
        title: const Text('دسته‌بندی‌ها', style: TextStyle(fontWeight: FontWeight.w700)),
        backgroundColor: kBg,
        surfaceTintColor: Colors.transparent,
        actions: [IconButton(onPressed: _load, icon: const Icon(Icons.refresh_rounded), tooltip: 'به‌روزرسانی')],
      ),
      floatingActionButton: FloatingActionButton.extended(onPressed: () => _edit(), icon: const Icon(Icons.add_rounded), label: const Text('دسته جدید')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.fromLTRB(16, 6, 16, 100),
              children: [
                const Text('دسته‌بندی‌ها کارها و پروژه‌ها را مرتب می‌کنند. برای هر کدام دسته جدا بسازید.', style: TextStyle(fontSize: 12, color: kMuted, height: 1.7)),
                const SizedBox(height: 12),
                ChoiceChipBar(
                  selected: _kind,
                  onSelected: (v) => setState(() => _kind = v),
                  options: [
                    (value: 'task', label: 'دسته‌بندی کارها (${faDigits(_categories.where((c) => c.kind == 'task').length)})'),
                    (value: 'project', label: 'دسته‌بندی پروژه‌ها (${faDigits(_categories.where((c) => c.kind == 'project').length)})'),
                  ],
                ),
                const SizedBox(height: 12),
                if (_error != null)
                  Padding(padding: const EdgeInsets.only(bottom: 10), child: Text(_error!, style: const TextStyle(color: kDanger)))
                else if (shown.isEmpty)
                  EmptyState(
                    icon: Icons.label_off_outlined,
                    title: _kind == 'task' ? 'دسته‌بندی کاری ندارید' : 'دسته‌بندی پروژه‌ای ندارید',
                    text: _kind == 'task' ? 'مثلاً «فروش»، «پشتیبانی» یا «شخصی».' : 'مثلاً «محصول جدید»، «بازاریابی» یا «زیرساخت».',
                    buttonLabel: 'ساخت دسته‌بندی',
                    onPressed: () => _edit(),
                  )
                else
                  ...shown.map((c) => Padding(
                        padding: const EdgeInsets.only(bottom: 9),
                        child: AppCard(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          child: Row(
                            children: [
                              Container(width: 14, height: 14, decoration: BoxDecoration(color: parseHexColor(c.color), shape: BoxShape.circle)),
                              const SizedBox(width: 10),
                              Expanded(child: Text(c.name, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14, color: kInk))),
                              IconButton(visualDensity: VisualDensity.compact, onPressed: () => _edit(c), icon: const Icon(Icons.edit_outlined, size: 19, color: kPrimary), tooltip: 'ویرایش'),
                              IconButton(visualDensity: VisualDensity.compact, onPressed: () => _delete(c), icon: const Icon(Icons.delete_outline_rounded, size: 19, color: Color(0xFF9AA9A3)), tooltip: 'حذف'),
                            ],
                          ),
                        ),
                      )),
              ],
            ),
    );
  }
}

class _CategoryFormSheet extends StatefulWidget {
  final ApiClient client;
  final Space space;
  final String kind;
  final Category? category;
  const _CategoryFormSheet({required this.client, required this.space, required this.kind, this.category});
  @override
  State<_CategoryFormSheet> createState() => _CategoryFormSheetState();
}

class _CategoryFormSheetState extends State<_CategoryFormSheet> {
  late final TextEditingController _name;
  late String _color;
  bool _saving = false;
  String? _error;
  static const palette = ['#167a63', '#2563eb', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#65a30d', '#db2777'];

  @override
  void initState() {
    super.initState();
    _name = TextEditingController(text: widget.category?.name ?? '');
    _color = widget.category?.color ?? palette.first;
  }

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_name.text.trim().isEmpty) {
      setState(() => _error = 'نام دسته‌بندی را وارد کنید.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    final values = {'kind': widget.kind, 'name': _name.text.trim(), 'color': _color};
    try {
      if (widget.category == null) {
        await widget.client.createCategory(widget.space.key, values);
      } else {
        await widget.client.updateCategory(widget.space.key, widget.category!.id, {'name': _name.text.trim(), 'color': _color});
      }
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorText(e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _delete() async {
    final ok = await confirmDialog(context, title: 'حذف دسته‌بندی', text: 'دسته‌بندی «${widget.category!.name}» حذف شود؟');
    if (!ok || !mounted) return;
    try {
      await widget.client.deleteCategory(widget.space.key, widget.category!.id);
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorText(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadius.vertical(top: Radius.circular(26))),
      padding: EdgeInsets.fromLTRB(18, 12, 18, 24 + MediaQuery.viewInsetsOf(context).bottom),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SheetHeader(title: widget.category == null ? (widget.kind == 'task' ? 'دسته‌بندی کار جدید' : 'دسته‌بندی پروژه جدید') : 'ویرایش دسته‌بندی'),
          TextField(controller: _name, decoration: appInputDecoration('نام دسته‌بندی *', prefixIcon: const Icon(Icons.label_outline_rounded))),
          const SizedBox(height: 14),
          const Text('رنگ', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: kInk)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: palette.map((hex) {
              final active = hex == _color;
              return InkWell(
                onTap: () => setState(() => _color = hex),
                borderRadius: BorderRadius.circular(30),
                child: Container(
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(color: parseHexColor(hex), shape: BoxShape.circle, border: active ? Border.all(color: kInk, width: 2.5) : null),
                  child: active ? const Icon(Icons.check_rounded, color: Colors.white, size: 19) : null,
                ),
              );
            }).toList(),
          ),
          if (_error != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(_error!, style: const TextStyle(color: kDanger, fontSize: 12.5))),
          const SizedBox(height: 14),
          FullWidthButton(label: widget.category == null ? 'ثبت دسته‌بندی' : 'ذخیره تغییرات', onPressed: _save, loading: _saving),
          if (widget.category != null)
            Center(child: TextButton.icon(onPressed: _saving ? null : _delete, icon: const Icon(Icons.delete_outline_rounded, size: 18), label: const Text('حذف دسته‌بندی'), style: TextButton.styleFrom(foregroundColor: kDanger))),
        ],
      ),
    );
  }
}
