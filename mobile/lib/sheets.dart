import 'package:flutter_contacts/flutter_contacts.dart' as fc;
import 'package:material_ui/material_ui.dart';
import 'api.dart';
import 'sms_sender.dart';
import 'utils.dart';
import 'widgets.dart';

Future<bool> showContactForm(BuildContext context, {required ApiClient client, required Space space, Contact? contact}) async {
  final result = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (_) => _ContactFormSheet(client: client, space: space, contact: contact),
  );
  return result == true;
}

Future<String?> showTaskForm(
  BuildContext context, {
  required ApiClient client,
  required Space space,
  required List<Project> projects,
  required List<Category> categories,
  required List<Contact> contacts,
  TaskItem? task,
}) {
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (_) => _TaskFormSheet(client: client, space: space, projects: projects, categories: categories, contacts: contacts, task: task),
  );
}

Future<String?> showProjectForm(
  BuildContext context, {
  required ApiClient client,
  required Space space,
  required List<Category> categories,
  required List<Contact> contacts,
  Project? project,
}) {
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (_) => _ProjectFormSheet(client: client, space: space, categories: categories, contacts: contacts, project: project),
  );
}

Future<String?> showReminderForm(BuildContext context, {required ApiClient client, required Space space, Reminder? reminder}) {
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (_) => _ReminderFormSheet(client: client, space: space, reminder: reminder),
  );
}

Future<String?> showSmsForm(
  BuildContext context, {
  required ApiClient client,
  required Space space,
  required List<Contact> contacts,
  SmsMessage? sms,
  int? presetContactId,
}) {
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (_) => _SmsFormSheet(client: client, space: space, contacts: contacts, sms: sms, presetContactId: presetContactId),
  );
}

class _SheetShell extends StatelessWidget {
  final Widget child;
  const _SheetShell({required this.child});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: Container(
        decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadius.vertical(top: Radius.circular(26))),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(18, 12, 18, 24),
          child: child,
        ),
      ),
    );
  }
}

class _DatePickerField extends StatelessWidget {
  final String label;
  final DateTime? value;
  final VoidCallback onTap;
  final VoidCallback? onClear;
  final IconData icon;
  const _DatePickerField({required this.label, required this.value, required this.onTap, this.onClear, this.icon = Icons.event_rounded});

  @override
  Widget build(BuildContext context) {
    final text = value == null ? 'انتخاب کنید' : formatJalali(value!);
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: InputDecorator(
        decoration: appInputDecoration(label, prefixIcon: Icon(icon, color: kPrimary), suffixIcon: value != null && onClear != null ? IconButton(onPressed: onClear, icon: const Icon(Icons.close_rounded, size: 18), tooltip: 'پاک کردن') : null),
        child: Text(text, style: TextStyle(color: value == null ? kMuted : kInk, fontSize: 13.5)),
      ),
    );
  }
}

class _TimePickerField extends StatelessWidget {
  final TimeOfDay value;
  final VoidCallback onTap;
  const _TimePickerField({required this.value, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: InputDecorator(
        decoration: appInputDecoration('ساعت', prefixIcon: const Icon(Icons.schedule_rounded, color: kPrimary)),
        child: Text('${faDigits(two(value.hour))}:${faDigits(two(value.minute))}', style: const TextStyle(color: kInk, fontSize: 13.5)),
      ),
    );
  }
}

/* --------------------------- Device contact picker ------------------------ */

class DeviceContactEntry {
  final String name;
  final String phone;
  const DeviceContactEntry(this.name, this.phone);
}

Future<DeviceContactEntry?> pickDeviceContact(BuildContext context) async {
  List<DeviceContactEntry> entries;
  try {
    final status = await fc.FlutterContacts.permissions.request(fc.PermissionType.read);
    if (status != fc.PermissionStatus.granted && status != fc.PermissionStatus.limited) {
      if (context.mounted) showAppSnack(context, 'برای انتخاب از مخاطبین گوشی، اجازه دسترسی به مخاطبین را بدهید.', error: true);
      return null;
    }
    final list = await fc.FlutterContacts.getAll(properties: {fc.ContactProperty.name, fc.ContactProperty.phone});
    entries = [];
    for (final c in list) {
      final name = (c.displayName ?? '').trim();
      if (name.isEmpty || c.phones.isEmpty) continue;
      final phone = c.phones.map((p) => p.number.trim()).firstWhere((n) => n.isNotEmpty, orElse: () => '');
      if (phone.isEmpty) continue;
      entries.add(DeviceContactEntry(name, toLatinDigits(phone)));
    }
    entries.sort((a, b) => a.name.compareTo(b.name));
  } catch (_) {
    if (context.mounted) showAppSnack(context, 'خواندن مخاطبین گوشی ممکن نشد. دسترسی مخاطبین را در تنظیمات اندروید بررسی کنید.', error: true);
    return null;
  }
  if (!context.mounted) return null;
  return showModalBottomSheet<DeviceContactEntry>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (_) => _DeviceContactsSheet(entries: entries),
  );
}

class _DeviceContactsSheet extends StatefulWidget {
  final List<DeviceContactEntry> entries;
  const _DeviceContactsSheet({required this.entries});
  @override
  State<_DeviceContactsSheet> createState() => _DeviceContactsSheetState();
}

class _DeviceContactsSheetState extends State<_DeviceContactsSheet> {
  String query = '';
  @override
  Widget build(BuildContext context) {
    final filtered = widget.entries.where((e) {
      if (query.trim().isEmpty) return true;
      return e.name.contains(query.trim()) || toLatinDigits(e.phone).contains(toLatinDigits(query.trim()));
    }).toList();
    return _SheetShell(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SheetHeader(title: 'انتخاب از مخاطبین گوشی', subtitle: '${faDigits(widget.entries.length)} مخاطب دارای شماره پیدا شد'),
          TextField(
            onChanged: (v) => setState(() => query = v),
            textInputAction: TextInputAction.search,
            decoration: appInputDecoration('جست‌وجو', hint: 'نام یا شماره', prefixIcon: const Icon(Icons.search_rounded)),
          ),
          const SizedBox(height: 10),
          if (filtered.isEmpty)
            const Padding(padding: EdgeInsets.symmetric(vertical: 28), child: Center(child: Text('مخاطبی پیدا نشد.', style: TextStyle(color: kMuted))))
          else
            ConstrainedBox(
              constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.5),
              child: ListView.separated(
                shrinkWrap: true,
                itemCount: filtered.length,
                separatorBuilder: (_, _) => const Divider(height: 1, color: kLine),
                itemBuilder: (context, index) {
                  final entry = filtered[index];
                  return ListTile(
                    contentPadding: const EdgeInsets.symmetric(horizontal: 2, vertical: 2),
                    leading: CircleAvatar(backgroundColor: kSoftGreen, foregroundColor: kPrimary, child: Text(entry.name.characters.first)),
                    title: Text(entry.name, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
                    subtitle: Text(faDigits(entry.phone), textDirection: TextDirection.ltr, textAlign: TextAlign.right, style: const TextStyle(fontSize: 12.5, color: kMuted)),
                    trailing: const Icon(Icons.add_circle_outline_rounded, color: kPrimary),
                    onTap: () => Navigator.pop(context, entry),
                  );
                },
              ),
            ),
        ],
      ),
    );
  }
}

/* ------------------------------- Contact form ----------------------------- */

class _ContactFormSheet extends StatefulWidget {
  final ApiClient client;
  final Space space;
  final Contact? contact;
  const _ContactFormSheet({required this.client, required this.space, this.contact});
  @override
  State<_ContactFormSheet> createState() => _ContactFormSheetState();
}

class _ContactFormSheetState extends State<_ContactFormSheet> {
  late final TextEditingController _name;
  late final TextEditingController _phone;
  late final TextEditingController _company;
  late final TextEditingController _notes;
  late final TextEditingController _tags;
  bool _saving = false;
  bool _importing = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final c = widget.contact;
    _name = TextEditingController(text: c?.name ?? '');
    _phone = TextEditingController(text: c?.phone ?? '');
    _company = TextEditingController(text: c?.companyRole ?? '');
    _notes = TextEditingController(text: c?.notes ?? '');
    _tags = TextEditingController(text: c?.tags.join('، ') ?? '');
  }

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _company.dispose();
    _notes.dispose();
    _tags.dispose();
    super.dispose();
  }

  Future<void> _importFromDevice() async {
    setState(() => _importing = true);
    final entry = await pickDeviceContact(context);
    if (!mounted) return;
    setState(() => _importing = false);
    if (entry == null) return;
    _name.text = entry.name;
    _phone.text = entry.phone;
  }

  Future<void> _save() async {
    if (_name.text.trim().isEmpty) {
      setState(() => _error = 'نام مخاطب را وارد کنید.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    final values = {
      'name': _name.text.trim(),
      'phone': toLatinDigits(_phone.text.trim()),
      'company_role': _company.text.trim(),
      'notes': _notes.text.trim(),
      'tags': parseTagInput(_tags.text),
    };
    try {
      if (widget.contact == null) {
        await widget.client.createContact(widget.space.key, values);
      } else {
        await widget.client.updateContact(widget.space.key, widget.contact!.id, values);
      }
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorText(e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _delete() async {
    final ok = await confirmDialog(context, title: 'حذف مخاطب', text: 'مخاطب «${widget.contact!.name}» حذف شود؟ کارها و پروژه‌های مرتبط باقی می‌مانند.');
    if (!ok || !mounted) return;
    try {
      await widget.client.deleteContact(widget.space.key, widget.contact!.id);
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorText(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    return _SheetShell(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SheetHeader(title: widget.contact == null ? 'مخاطب جدید' : 'ویرایش مخاطب', subtitle: 'می‌توانید اطلاعات را مستقیم از مخاطبین گوشی بیاورید.'),
          OutlinedButton.icon(
            onPressed: _importing || _saving ? null : _importFromDevice,
            icon: _importing
                ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                : const Icon(Icons.contacts_rounded, size: 19),
            label: const Text('انتخاب از مخاطبین گوشی'),
            style: OutlinedButton.styleFrom(minimumSize: const Size(double.infinity, 46), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
          ),
          const SizedBox(height: 12),
          TextField(controller: _name, decoration: appInputDecoration('نام و نام خانوادگی *', prefixIcon: const Icon(Icons.person_outline_rounded))),
          const SizedBox(height: 10),
          TextField(controller: _phone, keyboardType: TextInputType.phone, textDirection: TextDirection.ltr, decoration: appInputDecoration('شماره تلفن', hint: '09xxxxxxxxx', prefixIcon: const Icon(Icons.phone_outlined))),
          const SizedBox(height: 10),
          TextField(controller: _company, decoration: appInputDecoration('شرکت یا سمت', prefixIcon: const Icon(Icons.business_outlined))),
          const SizedBox(height: 10),
          TextField(controller: _tags, decoration: appInputDecoration('برچسب‌ها', hint: 'همکار، مشتری، دوست', helper: 'با ویرگول جدا کنید؛ حداکثر ۱۲ برچسب', prefixIcon: const Icon(Icons.sell_outlined))),
          const SizedBox(height: 10),
          TextField(controller: _notes, maxLines: 3, decoration: appInputDecoration('یادداشت', prefixIcon: const Icon(Icons.notes_rounded))),
          if (_error != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(_error!, style: const TextStyle(color: kDanger, fontSize: 12.5))),
          const SizedBox(height: 16),
          FullWidthButton(label: widget.contact == null ? 'ثبت مخاطب' : 'ذخیره تغییرات', onPressed: _save, loading: _saving),
          if (widget.contact != null) ...[
            const SizedBox(height: 8),
            Center(child: TextButton.icon(onPressed: _saving ? null : _delete, icon: const Icon(Icons.delete_outline_rounded, size: 18), label: const Text('حذف مخاطب'), style: TextButton.styleFrom(foregroundColor: kDanger))),
          ],
        ],
      ),
    );
  }
}

/* -------------------------------- Task form ------------------------------- */

class _TaskFormSheet extends StatefulWidget {
  final ApiClient client;
  final Space space;
  final List<Project> projects;
  final List<Category> categories;
  final List<Contact> contacts;
  final TaskItem? task;
  const _TaskFormSheet({required this.client, required this.space, required this.projects, required this.categories, required this.contacts, this.task});
  @override
  State<_TaskFormSheet> createState() => _TaskFormSheetState();
}

class _TaskFormSheetState extends State<_TaskFormSheet> {
  late final TextEditingController _title;
  late final TextEditingController _assignee;
  late final TextEditingController _tags;
  late final TextEditingController _smsTemplate;
  late String _status;
  int? _projectId;
  int? _categoryId;
  int? _contactId;
  DateTime? _dueDate;
  bool _notify = false;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final t = widget.task;
    _title = TextEditingController(text: t?.title ?? '');
    _assignee = TextEditingController(text: t?.assignee ?? '');
    _tags = TextEditingController(text: t?.tags.join('، ') ?? '');
    _smsTemplate = TextEditingController(text: t?.statusSmsTemplate ?? '');
    _status = t?.status ?? 'todo';
    _projectId = t?.projectId;
    _categoryId = t?.categoryId;
    _contactId = t?.contactId;
    _dueDate = parseIsoDate(t?.dueDate);
    _notify = t?.notifyOnStatusChange ?? false;
  }

  @override
  void dispose() {
    _title.dispose();
    _assignee.dispose();
    _tags.dispose();
    _smsTemplate.dispose();
    super.dispose();
  }

  Project? get _selectedProject => widget.projects.where((p) => p.id == _projectId).firstOrNull;
  Contact? get _selectedContact => widget.contacts.where((c) => c.id == _contactId).firstOrNull;

  String _preview() {
    final title = _title.text.trim().isEmpty ? 'عنوان کار' : _title.text.trim();
    final contact = _selectedContact;
    final project = _selectedProject;
    final status = taskStatusLabels[_status] ?? _status;
    final fallback = 'سلام ${contact != null ? '${contact.name} عزیز، ' : ''}وضعیت «$title»${project != null ? ' (پروژه ${project.name})' : ''} به «$status» تغییر کرد.';
    var text = _smsTemplate.text.trim().isEmpty ? fallback : _smsTemplate.text.trim();
    text = text.replaceAll('{name}', contact?.name ?? '').replaceAll('{task}', title).replaceAll('{project}', project?.name ?? '').replaceAll('{status}', status);
    return text;
  }

  Future<void> _save() async {
    if (_title.text.trim().isEmpty) {
      setState(() => _error = 'عنوان کار را وارد کنید.');
      return;
    }
    if (_notify && _selectedContact != null && _selectedContact!.phone.trim().isEmpty) {
      setState(() => _error = 'مخاطب انتخاب‌شده شماره تلفن ندارد. برای پیامک وضعیت، مخاطب دارای شماره انتخاب کنید.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    final values = <String, dynamic>{
      'title': _title.text.trim(),
      'due_date': _dueDate == null ? null : isoDate(_dueDate!),
      'contact_id': _contactId,
      'assignee': _assignee.text.trim(),
      'status': _status,
      'project_id': _projectId,
      'category_id': _categoryId,
      'tags': parseTagInput(_tags.text),
      'notify_on_status_change': _notify,
      'status_sms_template': _smsTemplate.text.trim(),
      'sms_sender': SmsSendSettings.mode == SmsSendMode.phone ? 'phone' : 'panel',
    };
    final statusSmsWithPhone = widget.task != null &&
        SmsSendSettings.mode == SmsSendMode.phone &&
        _notify &&
        _selectedContact != null &&
        _status != widget.task!.status;
    if (statusSmsWithPhone) {
      final allowed = await PhoneSms.requestPermission();
      if (!allowed) {
        if (mounted) setState(() => _error = 'برای ارسال پیامک وضعیت با گوشی خودتان، اجازه ارسال پیامک را بدهید.');
        return;
      }
    }
    try {
      if (widget.task == null) {
        await widget.client.createTask(widget.space.key, values);
        if (mounted) Navigator.pop(context, 'saved');
      } else {
        final oldStatus = widget.task!.status;
        final data = await widget.client.updateTask(widget.space.key, widget.task!.id, values);
        final queued = data['sms_queued'] != null;
        if (mounted) Navigator.pop(context, queued ? 'sms' : (oldStatus != _status ? 'status' : 'saved'));
      }
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorText(e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _delete() async {
    final ok = await confirmDialog(context, title: 'حذف کار', text: 'کار «${widget.task!.title}» حذف شود؟');
    if (!ok || !mounted) return;
    try {
      await widget.client.deleteTask(widget.space.key, widget.task!.id);
      if (mounted) Navigator.pop(context, 'deleted');
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorText(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final taskCategories = widget.categories.where((c) => c.kind == 'task').toList();
    return _SheetShell(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SheetHeader(title: widget.task == null ? 'کار جدید' : 'ویرایش کار'),
          TextField(controller: _title, onChanged: (_) => setState(() {}), decoration: appInputDecoration('عنوان کار *', prefixIcon: const Icon(Icons.task_alt_rounded))),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            initialValue: _status,
            decoration: appInputDecoration('وضعیت', prefixIcon: const Icon(Icons.flag_outlined)),
            items: taskStatusLabels.entries.map((e) => DropdownMenuItem(value: e.key, child: Text(e.value))).toList(),
            onChanged: (v) {
              if (v != null) setState(() => _status = v);
            },
          ),
          const SizedBox(height: 10),
          _DatePickerField(
            label: 'تاریخ سررسید (اختیاری)',
            value: _dueDate,
            onTap: () async {
              final picked = await showJalaliDatePicker(context, initialDate: _dueDate, title: 'تاریخ سررسید کار');
              if (picked != null && mounted) setState(() => _dueDate = picked);
            },
            onClear: () => setState(() => _dueDate = null),
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<int?>(
            initialValue: _projectId,
            isExpanded: true,
            decoration: appInputDecoration('پروژه (اختیاری)', prefixIcon: const Icon(Icons.folder_outlined)),
            items: [
              const DropdownMenuItem<int?>(value: null, child: Text('بدون پروژه')),
              ...widget.projects.map((p) => DropdownMenuItem<int?>(value: p.id, child: Text(p.name, overflow: TextOverflow.ellipsis))),
            ],
            onChanged: (v) => setState(() => _projectId = v),
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<int?>(
            initialValue: taskCategories.any((c) => c.id == _categoryId) ? _categoryId : null,
            isExpanded: true,
            decoration: appInputDecoration('دسته‌بندی کار (اختیاری)', prefixIcon: const Icon(Icons.label_outline_rounded)),
            items: [
              const DropdownMenuItem<int?>(value: null, child: Text('بدون دسته‌بندی')),
              ...taskCategories.map((c) => DropdownMenuItem<int?>(value: c.id, child: Row(children: [Container(width: 10, height: 10, decoration: BoxDecoration(color: parseHexColor(c.color), shape: BoxShape.circle)), const SizedBox(width: 8), Expanded(child: Text(c.name, overflow: TextOverflow.ellipsis))]))),
            ],
            onChanged: (v) => setState(() => _categoryId = v),
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<int?>(
            initialValue: widget.contacts.any((c) => c.id == _contactId) ? _contactId : null,
            isExpanded: true,
            decoration: appInputDecoration('مخاطب مرتبط (اختیاری)', prefixIcon: const Icon(Icons.person_outline_rounded)),
            items: [
              const DropdownMenuItem<int?>(value: null, child: Text('بدون مخاطب')),
              ...widget.contacts.map((c) => DropdownMenuItem<int?>(value: c.id, child: Text(c.name, overflow: TextOverflow.ellipsis))),
            ],
            onChanged: (v) => setState(() => _contactId = v),
          ),
          const SizedBox(height: 10),
          TextField(controller: _assignee, decoration: appInputDecoration('مسئول انجام (اختیاری)', prefixIcon: const Icon(Icons.badge_outlined))),
          const SizedBox(height: 10),
          TextField(controller: _tags, decoration: appInputDecoration('برچسب‌ها', hint: 'فوری، فروش، پیگیری', helper: 'با ویرگول جدا کنید', prefixIcon: const Icon(Icons.sell_outlined))),
          const SizedBox(height: 12),
          Container(
            decoration: BoxDecoration(color: const Color(0xFFF7FAF8), borderRadius: BorderRadius.circular(14), border: Border.all(color: kLine)),
            child: Column(
              children: [
                SwitchListTile(
                  value: _notify,
                  onChanged: (v) => setState(() => _notify = v),
                  activeThumbColor: kPrimary,
                  secondary: const Icon(Icons.sms_outlined, color: kPrimary),
                  title: const Text('پیامک هنگام تغییر وضعیت', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13.5)),
                  subtitle: Text(
                    _selectedContact == null ? 'اول مخاطب مرتبط را انتخاب کنید؛ پیامک به شماره او ارسال می‌شود.' : 'با هر تغییر وضعیت، پیامک به ${_selectedContact!.name} ارسال می‌شود.',
                    style: const TextStyle(fontSize: 11.5, color: kMuted, height: 1.5),
                  ),
                ),
                if (_notify) ...[
                  const Divider(height: 1, color: kLine),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        TextField(
                          controller: _smsTemplate,
                          maxLines: 3,
                          maxLength: 1000,
                          onChanged: (_) => setState(() {}),
                          decoration: appInputDecoration('متن پیامک وضعیت (قابل ویرایش)', hint: 'خالی بگذارید تا متن پیش‌فرض استفاده شود', helper: 'متغیرها: {name} نام مخاطب، {task} عنوان کار، {project} نام پروژه، {status} وضعیت جدید'),
                        ),
                        const SizedBox(height: 4),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(color: kSoftGreen, borderRadius: BorderRadius.circular(10)),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('پیش‌نمایش پیامک:', style: TextStyle(fontSize: 11, color: kPrimary, fontWeight: FontWeight.w700)),
                              const SizedBox(height: 4),
                              Text(_preview(), style: const TextStyle(fontSize: 12.5, color: kInk, height: 1.7)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (_error != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(_error!, style: const TextStyle(color: kDanger, fontSize: 12.5))),
          const SizedBox(height: 14),
          FullWidthButton(label: widget.task == null ? 'ثبت کار' : 'ذخیره تغییرات', onPressed: _save, loading: _saving),
          if (widget.task != null) ...[
            const SizedBox(height: 8),
            Center(child: TextButton.icon(onPressed: _saving ? null : _delete, icon: const Icon(Icons.delete_outline_rounded, size: 18), label: const Text('حذف کار'), style: TextButton.styleFrom(foregroundColor: kDanger))),
          ],
        ],
      ),
    );
  }
}

/* ------------------------------- Project form ----------------------------- */

class _ProjectFormSheet extends StatefulWidget {
  final ApiClient client;
  final Space space;
  final List<Category> categories;
  final List<Contact> contacts;
  final Project? project;
  const _ProjectFormSheet({required this.client, required this.space, required this.categories, required this.contacts, this.project});
  @override
  State<_ProjectFormSheet> createState() => _ProjectFormSheetState();
}

class _ProjectFormSheetState extends State<_ProjectFormSheet> {
  late final TextEditingController _name;
  late final TextEditingController _description;
  late final TextEditingController _tags;
  late String _status;
  int? _categoryId;
  int? _contactId;
  DateTime? _dueDate;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final p = widget.project;
    _name = TextEditingController(text: p?.name ?? '');
    _description = TextEditingController(text: p?.description ?? '');
    _tags = TextEditingController(text: p?.tags.join('، ') ?? '');
    _status = p?.status ?? 'planned';
    _categoryId = p?.categoryId;
    _contactId = p?.contactId;
    _dueDate = parseIsoDate(p?.dueDate);
  }

  @override
  void dispose() {
    _name.dispose();
    _description.dispose();
    _tags.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_name.text.trim().isEmpty) {
      setState(() => _error = 'نام پروژه را وارد کنید.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    final values = <String, dynamic>{
      'name': _name.text.trim(),
      'description': _description.text.trim(),
      'status': _status,
      'category_id': _categoryId,
      'contact_id': _contactId,
      'tags': parseTagInput(_tags.text),
      'due_date': _dueDate == null ? null : isoDate(_dueDate!),
    };
    try {
      if (widget.project == null) {
        await widget.client.createProject(widget.space.key, values);
      } else {
        await widget.client.updateProject(widget.space.key, widget.project!.id, values);
      }
      if (mounted) Navigator.pop(context, 'saved');
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorText(e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _delete() async {
    final ok = await confirmDialog(context, title: 'حذف پروژه', text: 'پروژه «${widget.project!.name}» حذف شود؟ کارهای آن باقی می‌مانند.');
    if (!ok || !mounted) return;
    try {
      await widget.client.deleteProject(widget.space.key, widget.project!.id);
      if (mounted) Navigator.pop(context, 'deleted');
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorText(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final projectCategories = widget.categories.where((c) => c.kind == 'project').toList();
    return _SheetShell(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SheetHeader(title: widget.project == null ? 'پروژه جدید' : 'ویرایش پروژه', subtitle: 'پروژه‌ها کارها را یک‌جا نگه می‌دارند.'),
          TextField(controller: _name, decoration: appInputDecoration('نام پروژه *', prefixIcon: const Icon(Icons.folder_special_outlined))),
          const SizedBox(height: 10),
          TextField(controller: _description, maxLines: 3, decoration: appInputDecoration('توضیحات', prefixIcon: const Icon(Icons.notes_rounded))),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            initialValue: _status,
            decoration: appInputDecoration('وضعیت پروژه', prefixIcon: const Icon(Icons.flag_outlined)),
            items: projectStatusLabels.entries.map((e) => DropdownMenuItem(value: e.key, child: Text(e.value))).toList(),
            onChanged: (v) {
              if (v != null) setState(() => _status = v);
            },
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<int?>(
            initialValue: projectCategories.any((c) => c.id == _categoryId) ? _categoryId : null,
            isExpanded: true,
            decoration: appInputDecoration('دسته‌بندی پروژه (اختیاری)', prefixIcon: const Icon(Icons.label_outline_rounded)),
            items: [
              const DropdownMenuItem<int?>(value: null, child: Text('بدون دسته‌بندی')),
              ...projectCategories.map((c) => DropdownMenuItem<int?>(value: c.id, child: Row(children: [Container(width: 10, height: 10, decoration: BoxDecoration(color: parseHexColor(c.color), shape: BoxShape.circle)), const SizedBox(width: 8), Expanded(child: Text(c.name, overflow: TextOverflow.ellipsis))]))),
            ],
            onChanged: (v) => setState(() => _categoryId = v),
          ),
          const SizedBox(height: 10),
          _DatePickerField(
            label: 'تاریخ پایان (اختیاری)',
            value: _dueDate,
            onTap: () async {
              final picked = await showJalaliDatePicker(context, initialDate: _dueDate, title: 'تاریخ پایان پروژه');
              if (picked != null && mounted) setState(() => _dueDate = picked);
            },
            onClear: () => setState(() => _dueDate = null),
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<int?>(
            initialValue: widget.contacts.any((c) => c.id == _contactId) ? _contactId : null,
            isExpanded: true,
            decoration: appInputDecoration('مخاطب مرتبط (اختیاری)', prefixIcon: const Icon(Icons.person_outline_rounded)),
            items: [
              const DropdownMenuItem<int?>(value: null, child: Text('بدون مخاطب')),
              ...widget.contacts.map((c) => DropdownMenuItem<int?>(value: c.id, child: Text(c.name, overflow: TextOverflow.ellipsis))),
            ],
            onChanged: (v) => setState(() => _contactId = v),
          ),
          const SizedBox(height: 10),
          TextField(controller: _tags, decoration: appInputDecoration('برچسب‌ها', hint: 'مهم، توسعه، فروش', helper: 'با ویرگول جدا کنید', prefixIcon: const Icon(Icons.sell_outlined))),
          if (_error != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(_error!, style: const TextStyle(color: kDanger, fontSize: 12.5))),
          const SizedBox(height: 14),
          FullWidthButton(label: widget.project == null ? 'ثبت پروژه' : 'ذخیره تغییرات', onPressed: _save, loading: _saving),
          if (widget.project != null) ...[
            const SizedBox(height: 8),
            Center(child: TextButton.icon(onPressed: _saving ? null : _delete, icon: const Icon(Icons.delete_outline_rounded, size: 18), label: const Text('حذف پروژه'), style: TextButton.styleFrom(foregroundColor: kDanger))),
          ],
        ],
      ),
    );
  }
}

/* ------------------------------ Reminder form ----------------------------- */

class _ReminderFormSheet extends StatefulWidget {
  final ApiClient client;
  final Space space;
  final Reminder? reminder;
  const _ReminderFormSheet({required this.client, required this.space, this.reminder});
  @override
  State<_ReminderFormSheet> createState() => _ReminderFormSheetState();
}

class _ReminderFormSheetState extends State<_ReminderFormSheet> {
  late final TextEditingController _title;
  late final TextEditingController _note;
  late DateTime _date;
  late TimeOfDay _time;
  bool _onlyMe = false;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final r = widget.reminder;
    final defaultTime = DateTime.now().add(const Duration(hours: 1));
    _title = TextEditingController(text: r?.title ?? '');
    _note = TextEditingController(text: r?.note ?? '');
    final dt = r?.remindAt ?? defaultTime;
    _date = DateTime(dt.year, dt.month, dt.day);
    _time = TimeOfDay(hour: dt.hour, minute: dt.minute);
    _onlyMe = widget.space.type == 'personal' ? true : (r?.onlyMe ?? false);
  }

  @override
  void dispose() {
    _title.dispose();
    _note.dispose();
    super.dispose();
  }

  DateTime get _dateTime => DateTime(_date.year, _date.month, _date.day, _time.hour, _time.minute);

  Future<void> _save() async {
    if (_title.text.trim().isEmpty) {
      setState(() => _error = 'عنوان یادآور را وارد کنید.');
      return;
    }
    final when = _dateTime;
    if (!when.isAfter(DateTime.now())) {
      setState(() => _error = 'زمان یادآور باید در آینده باشد.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    final values = {
      'title': _title.text.trim(),
      'note': _note.text.trim(),
      'remind_at': when.toUtc().toIso8601String(),
      'only_me': widget.space.type == 'personal' ? true : _onlyMe,
    };
    try {
      if (widget.reminder == null) {
        await widget.client.createReminder(widget.space.key, values);
      } else {
        await widget.client.updateReminder(widget.space.key, widget.reminder!.id, values);
      }
      if (mounted) Navigator.pop(context, 'saved');
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorText(e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _delete() async {
    final ok = await confirmDialog(context, title: 'حذف یادآور', text: 'یادآور «${widget.reminder!.title}» حذف شود؟');
    if (!ok || !mounted) return;
    try {
      await widget.client.deleteReminder(widget.space.key, widget.reminder!.id);
      if (mounted) Navigator.pop(context, 'deleted');
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorText(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final isTeam = widget.space.type == 'team';
    return _SheetShell(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SheetHeader(title: widget.reminder == null ? 'یادآور جدید' : 'ویرایش یادآور', subtitle: isTeam ? 'می‌توانید یادآور را برای همه اعضای تیم بفرستید.' : 'در زمان تعیین‌شده روی گوشی شما نوتیفیکیشن نمایش داده می‌شود.'),
          TextField(controller: _title, decoration: appInputDecoration('عنوان یادآور *', prefixIcon: const Icon(Icons.notifications_active_outlined))),
          const SizedBox(height: 10),
          TextField(controller: _note, maxLines: 3, decoration: appInputDecoration('توضیح (اختیاری)', prefixIcon: const Icon(Icons.notes_rounded))),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                flex: 3,
                child: _DatePickerField(
                  label: 'تاریخ',
                  value: _date,
                  onTap: () async {
                    final picked = await showJalaliDatePicker(context, initialDate: _date, title: 'تاریخ یادآور');
                    if (picked != null && mounted) setState(() => _date = picked);
                  },
                ),
              ),
              const SizedBox(width: 8),
              Expanded(flex: 2, child: _TimePickerField(value: _time, onTap: () async {
                final picked = await showTimePicker(context: context, initialTime: _time, helpText: 'ساعت یادآور');
                if (picked != null && mounted) setState(() => _time = picked);
              })),
            ],
          ),
          const SizedBox(height: 8),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(color: kSoftGreen, borderRadius: BorderRadius.circular(10)),
            child: Row(
              children: [
                const Icon(Icons.alarm_on_rounded, size: 18, color: kPrimary),
                const SizedBox(width: 7),
                Expanded(child: Text('یادآوری: ${formatJalali(_dateTime, withTime: true)}', style: const TextStyle(fontSize: 12.5, color: kPrimaryDark, fontWeight: FontWeight.w600))),
              ],
            ),
          ),
          if (isTeam) ...[
            const SizedBox(height: 10),
            Container(
              decoration: BoxDecoration(color: const Color(0xFFF7FAF8), borderRadius: BorderRadius.circular(14), border: Border.all(color: kLine)),
              child: SwitchListTile(
                value: _onlyMe,
                onChanged: (v) => setState(() => _onlyMe = v),
                activeThumbColor: kPrimary,
                secondary: Icon(_onlyMe ? Icons.person_rounded : Icons.groups_rounded, color: kPrimary),
                title: Text(_onlyMe ? 'فقط برای خودم' : 'برای همه اعضای تیم', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13.5)),
                subtitle: Text(_onlyMe ? 'فقط دستگاه‌های شما نوتیفیکیشن می‌گیرند.' : 'اعضای تیم با بازکردن یا همگام‌سازی اپ، این یادآور را روی گوشی خود می‌گیرند.', style: const TextStyle(fontSize: 11.5, color: kMuted, height: 1.5)),
              ),
            ),
          ],
          if (_error != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(_error!, style: const TextStyle(color: kDanger, fontSize: 12.5))),
          const SizedBox(height: 14),
          FullWidthButton(label: widget.reminder == null ? 'ثبت یادآور' : 'ذخیره تغییرات', onPressed: _save, loading: _saving),
          if (widget.reminder != null) ...[
            const SizedBox(height: 8),
            Center(child: TextButton.icon(onPressed: _saving ? null : _delete, icon: const Icon(Icons.delete_outline_rounded, size: 18), label: const Text('حذف یادآور'), style: TextButton.styleFrom(foregroundColor: kDanger))),
          ],
        ],
      ),
    );
  }
}

/* --------------------------------- SMS form ------------------------------- */

class _SmsFormSheet extends StatefulWidget {
  final ApiClient client;
  final Space space;
  final List<Contact> contacts;
  final SmsMessage? sms;
  final int? presetContactId;
  const _SmsFormSheet({required this.client, required this.space, required this.contacts, this.sms, this.presetContactId});
  @override
  State<_SmsFormSheet> createState() => _SmsFormSheetState();
}

class _SmsFormSheetState extends State<_SmsFormSheet> {
  late final TextEditingController _phone;
  late final TextEditingController _body;
  int? _contactId;
  late DateTime _date;
  late TimeOfDay _time;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final s = widget.sms;
    final preset = widget.contacts.where((c) => c.id == widget.presetContactId).firstOrNull;
    _contactId = s?.contactId ?? preset?.id;
    _phone = TextEditingController(text: s?.phone ?? preset?.phone ?? '');
    _body = TextEditingController(text: s?.body ?? '');
    final dt = s?.scheduledAt ?? DateTime.now().add(const Duration(minutes: 10));
    _date = DateTime(dt.year, dt.month, dt.day);
    _time = TimeOfDay(hour: dt.hour, minute: dt.minute);
  }

  @override
  void dispose() {
    _phone.dispose();
    _body.dispose();
    super.dispose();
  }

  DateTime get _dateTime => DateTime(_date.year, _date.month, _date.day, _time.hour, _time.minute);

  Future<void> _save() async {
    final phone = toLatinDigits(_phone.text.trim());
    if (phone.replaceAll(RegExp(r'\D'), '').length < 10) {
      setState(() => _error = 'شماره تلفن گیرنده را کامل وارد کنید یا مخاطب دارای شماره انتخاب کنید.');
      return;
    }
    if (_body.text.trim().isEmpty) {
      setState(() => _error = 'متن پیامک را بنویسید.');
      return;
    }
    final phoneMode = SmsSendSettings.mode == SmsSendMode.phone;
    if (phoneMode) {
      final allowed = await PhoneSms.requestPermission();
      if (!allowed) {
        if (mounted) setState(() => _error = 'اجازه ارسال پیامک داده نشد. برای ارسال با گوشی خودتان، پنجره دسترسی پیامک را تأیید کنید.');
        return;
      }
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    final values = <String, dynamic>{
      'contact_id': _contactId,
      'phone': phone,
      'body': _body.text.trim(),
      'scheduled_at': _dateTime.toUtc().toIso8601String(),
      'sender': phoneMode ? 'phone' : 'panel',
    };
    try {
      if (widget.sms == null) {
        await widget.client.createSms(widget.space.key, values);
      } else {
        await widget.client.updateSms(widget.space.key, widget.sms!.id, values);
      }
      if (mounted) Navigator.pop(context, 'saved');
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorText(e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _setNow() async {
    final now = DateTime.now().add(const Duration(seconds: 30));
    setState(() {
      _date = DateTime(now.year, now.month, now.day);
      _time = TimeOfDay(hour: now.hour, minute: now.minute);
    });
  }

  @override
  Widget build(BuildContext context) {
    return _SheetShell(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SheetHeader(
            title: widget.sms == null ? 'پیامک جدید' : 'ویرایش پیامک زمان‌بندی‌شده',
            subtitle: SmsSendSettings.mode == SmsSendMode.phone
                ? 'متن و زمان ارسال را خودتان تعیین کنید. پیامک با سیم‌کارت گوشی خودتان ارسال می‌شود؛ برنامه باید در زمان ارسال باز باشد.'
                : 'متن و زمان ارسال را خودتان تعیین کنید. پیامک در زمان مقرر از پنل پیامکی سرور ارسال می‌شود.',
          ),
          DropdownButtonFormField<int?>(
            initialValue: widget.contacts.any((c) => c.id == _contactId) ? _contactId : null,
            isExpanded: true,
            decoration: appInputDecoration('مخاطب (اختیاری)', prefixIcon: const Icon(Icons.person_outline_rounded)),
            items: [
              const DropdownMenuItem<int?>(value: null, child: Text('بدون مخاطب (شماره دستی)')),
              ...widget.contacts.map((c) => DropdownMenuItem<int?>(value: c.id, child: Text('${c.name}${c.phone.isEmpty ? ' — بدون شماره' : ' — ${faDigits(c.phone)}'}', overflow: TextOverflow.ellipsis))),
            ],
            onChanged: (v) {
              setState(() {
                _contactId = v;
                if (v != null) {
                  final c = widget.contacts.where((x) => x.id == v).firstOrNull;
                  if (c != null && c.phone.isNotEmpty) _phone.text = c.phone;
                }
              });
            },
          ),
          const SizedBox(height: 10),
          TextField(controller: _phone, keyboardType: TextInputType.phone, textDirection: TextDirection.ltr, decoration: appInputDecoration('شماره گیرنده *', hint: '09xxxxxxxxx', prefixIcon: const Icon(Icons.phone_android_rounded))),
          const SizedBox(height: 10),
          TextField(controller: _body, maxLines: 5, maxLength: 1000, decoration: appInputDecoration('متن پیامک *', hint: 'متن پیام را اینجا بنویسید…')),
          const SizedBox(height: 4),
          Row(
            children: [
              Expanded(
                flex: 3,
                child: _DatePickerField(
                  label: 'تاریخ ارسال',
                  value: _date,
                  onTap: () async {
                    final picked = await showJalaliDatePicker(context, initialDate: _date, firstDate: DateTime.now().subtract(const Duration(days: 1)), title: 'تاریخ ارسال پیامک');
                    if (picked != null && mounted) setState(() => _date = picked);
                  },
                ),
              ),
              const SizedBox(width: 8),
              Expanded(flex: 2, child: _TimePickerField(value: _time, onTap: () async {
                final picked = await showTimePicker(context: context, initialTime: _time, helpText: 'ساعت ارسال پیامک');
                if (picked != null && mounted) setState(() => _time = picked);
              })),
            ],
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              const Expanded(child: Text('اگر زمان گذشته باشد، پیامک در اولین فرصت ارسال می‌شود.', style: TextStyle(fontSize: 11.5, color: kMuted))),
              TextButton(onPressed: _setNow, child: const Text('همین حالا')),
            ],
          ),
          if (_error != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text(_error!, style: const TextStyle(color: kDanger, fontSize: 12.5))),
          const SizedBox(height: 10),
          FullWidthButton(label: widget.sms == null ? 'زمان‌بندی پیامک' : 'ذخیره تغییرات', onPressed: _save, loading: _saving, icon: Icons.send_rounded),
        ],
      ),
    );
  }
}

Future<bool> showNoteForm(BuildContext context, {required ApiClient client, required Space space, Note? note}) async {
  final result = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (_) => _NoteFormSheet(client: client, space: space, note: note),
  );
  return result == true;
}

class _NoteFormSheet extends StatefulWidget {
  final ApiClient client;
  final Space space;
  final Note? note;
  const _NoteFormSheet({required this.client, required this.space, this.note});
  @override
  State<_NoteFormSheet> createState() => _NoteFormSheetState();
}

class _NoteFormSheetState extends State<_NoteFormSheet> {
  late final TextEditingController _title;
  late final TextEditingController _content;
  late final TextEditingController _link;
  late final TextEditingController _image;
  late final TextEditingController _question;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final n = widget.note;
    _title = TextEditingController(text: n?.title ?? '');
    _content = TextEditingController(text: n?.content ?? '');
    _link = TextEditingController(text: n?.link ?? '');
    _image = TextEditingController(text: n?.image ?? '');
    _question = TextEditingController();
  }

  @override
  void dispose() {
    _title.dispose();
    _content.dispose();
    _link.dispose();
    _image.dispose();
    _question.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final title = _title.text.trim();
    final content = _content.text.trim();
    final link = _link.text.trim();
    final image = _image.text.trim();
    if (title.isEmpty && content.isEmpty && link.isEmpty && image.isEmpty) {
      setState(() => _error = 'حداقل یکی از عنوان، متن، لینک یا عکس را وارد کنید.');
      return;
    }
    if (link.isNotEmpty && !link.startsWith('http://') && !link.startsWith('https://')) {
      setState(() => _error = 'لینک باید با http:// یا https:// شروع شود.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final qa = widget.note?.aiQa ?? const [];
      final values = {
        'title': title,
        'content': content,
        'link': link,
        'image': image,
        'ai_qa': qa,
      };
      if (widget.note == null) {
        await widget.client.createNote(widget.space.key, values);
      } else {
        await widget.client.updateNote(widget.space.key, widget.note!.id, values);
      }
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) setState(() {
        _saving = false;
        _error = apiErrorText(e);
      });
    }
  }

  Future<void> _addQuestion() async {
    final q = _question.text.trim();
    if (q.isEmpty) {
      setState(() => _error = 'سوال را وارد کنید.');
      return;
    }
    if (widget.note == null) {
      setState(() => _error = 'ابتدا یادداشت را ذخیره کنید.');
      return;
    }
    try {
      final qa = List<Map<String, dynamic>>.from(widget.note!.aiQa);
      qa.add({'q': q, 'a': '', 'pending': true, 'at': DateTime.now().toIso8601String()});
      await widget.client.updateNote(widget.space.key, widget.note!.id, {'ai_qa': qa});
      _question.clear();
      if (mounted) showAppSnack(context, 'سوال ذخیره شد. برای تحلیل در چت Buffy بگویید «تحلیل یادداشت‌ها».');
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorText(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottom = MediaQuery.of(context).viewInsets.bottom;
    return Padding(
      padding: EdgeInsets.only(bottom: bottom),
      child: Container(
        decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadius.vertical(top: Radius.circular(26))),
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 24),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SheetHeader(title: widget.note == null ? 'یادداشت جدید' : 'ویرایش یادداشت'),
              const SizedBox(height: 10),
              TextField(controller: _title, decoration: appInputDecoration('عنوان (اختیاری)', hint: 'عنوان یادداشت')),
              const SizedBox(height: 10),
              TextField(controller: _content, maxLines: 6, decoration: appInputDecoration('متن', hint: 'متن یادداشت...')),
              const SizedBox(height: 10),
              TextField(controller: _link, textDirection: TextDirection.ltr, decoration: appInputDecoration('لینک (اختیاری)', hint: 'https://...')),
              const SizedBox(height: 10),
              TextField(controller: _image, textDirection: TextDirection.ltr, decoration: appInputDecoration('عکس (URL) (اختیاری)', hint: 'https://.../image.jpg')),
              if (_error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_error!, style: const TextStyle(color: kDanger, fontSize: 12.5))),
              const SizedBox(height: 12),
              FullWidthButton(label: widget.note == null ? 'ذخیره یادداشت' : 'ذخیره تغییرات', onPressed: _save, loading: _saving, icon: Icons.save_rounded),
              const SizedBox(height: 16),
              const Text('هوش مصنوعی (Buffy)', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13, color: kInk)),
              const SizedBox(height: 6),
              Row(
                children: [
                  Expanded(child: TextField(controller: _question, decoration: appInputDecoration('سوال', hint: 'مثلاً: متنش را استخراج کن / تحلیلش کن / خلاصه کن'))),
                  const SizedBox(width: 8),
                  FilledButton(onPressed: _saving ? null : _addQuestion, child: const Text('ثبت سوال')),
                ],
              ),
              const SizedBox(height: 6),
              const Text('پس از ثبت سوال، در چت Buffy بگویید «تحلیل یادداشت‌ها» تا تحلیل شود.', style: TextStyle(fontSize: 11.5, color: kMuted)),
            ],
          ),
        ),
      ),
    );
  }
}
