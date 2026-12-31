import 'dart:convert';
import 'package:http/http.dart' as http;

const String defaultServerUrl = 'https://daftarche.onrender.com';

class ApiException implements Exception {
  final String message;
  final int status;
  final Map<String, String> fields;
  ApiException(this.message, {this.status = 0, this.fields = const {}});
  @override
  String toString() => message;
}

class Space {
  final String key;
  final String type;
  final String name;
  final String role;
  final int memberCount;
  Space({required this.key, required this.type, required this.name, this.role = 'owner', this.memberCount = 1});

  factory Space.fromJson(Map<String, dynamic> json) => Space(
        key: (json['key'] ?? 'personal').toString(),
        type: (json['type'] ?? 'personal').toString(),
        name: (json['name'] ?? 'فضای شخصی').toString(),
        role: (json['role'] ?? 'owner').toString(),
        memberCount: int.tryParse('${json['member_count'] ?? 1}') ?? 1,
      );
  Map<String, dynamic> toJson() => {'key': key, 'type': type, 'name': name, 'role': role, 'member_count': memberCount};
}

List<String> _strings(dynamic raw) {
  if (raw is List) return raw.map((e) => e.toString()).toList();
  return const [];
}

int? _intOrNull(dynamic value) {
  if (value == null) return null;
  return int.tryParse(value.toString());
}

class Contact {
  final int id;
  final String name;
  final String phone;
  final String companyRole;
  final String notes;
  final List<String> tags;
  Contact({required this.id, required this.name, this.phone = '', this.companyRole = '', this.notes = '', this.tags = const []});

  factory Contact.fromJson(Map<String, dynamic> json) => Contact(
        id: _intOrNull(json['id']) ?? 0,
        name: (json['name'] ?? '').toString(),
        phone: (json['phone'] ?? '').toString(),
        companyRole: (json['company_role'] ?? '').toString(),
        notes: (json['notes'] ?? '').toString(),
        tags: _strings(json['tags']),
      );
}

class Category {
  final int id;
  final String kind;
  final String name;
  final String color;
  Category({required this.id, required this.kind, required this.name, required this.color});
  factory Category.fromJson(Map<String, dynamic> json) => Category(
        id: _intOrNull(json['id']) ?? 0,
        kind: (json['kind'] ?? 'task').toString(),
        name: (json['name'] ?? '').toString(),
        color: (json['color'] ?? '#167a63').toString(),
      );
}

class Project {
  final int id;
  final String name;
  final String description;
  final String status;
  final int? categoryId;
  final String? categoryName;
  final String? categoryColor;
  final List<String> tags;
  final String? dueDate;
  final int? contactId;
  final String? contactName;
  final int taskTotal;
  final int taskDone;

  Project({
    required this.id,
    required this.name,
    this.description = '',
    this.status = 'planned',
    this.categoryId,
    this.categoryName,
    this.categoryColor,
    this.tags = const [],
    this.dueDate,
    this.contactId,
    this.contactName,
    this.taskTotal = 0,
    this.taskDone = 0,
  });

  factory Project.fromJson(Map<String, dynamic> json) => Project(
        id: _intOrNull(json['id']) ?? 0,
        name: (json['name'] ?? '').toString(),
        description: (json['description'] ?? '').toString(),
        status: (json['status'] ?? 'planned').toString(),
        categoryId: _intOrNull(json['category_id']),
        categoryName: json['category_name']?.toString(),
        categoryColor: json['category_color']?.toString(),
        tags: _strings(json['tags']),
        dueDate: json['due_date']?.toString(),
        contactId: _intOrNull(json['contact_id']),
        contactName: json['contact_name']?.toString(),
        taskTotal: _intOrNull(json['task_total']) ?? 0,
        taskDone: _intOrNull(json['task_done']) ?? 0,
      );
}

class TaskItem {
  final int id;
  final String title;
  final String? dueDate;
  final int? contactId;
  final String? contactName;
  final String? contactPhone;
  final String assignee;
  final bool completed;
  final String status;
  final int? projectId;
  final String? projectName;
  final int? categoryId;
  final String? categoryName;
  final String? categoryColor;
  final List<String> tags;
  final bool notifyOnStatusChange;
  final String statusSmsTemplate;
  final String statusSmsDefault;

  TaskItem({
    required this.id,
    required this.title,
    this.dueDate,
    this.contactId,
    this.contactName,
    this.contactPhone,
    this.assignee = '',
    this.completed = false,
    this.status = 'todo',
    this.projectId,
    this.projectName,
    this.categoryId,
    this.categoryName,
    this.categoryColor,
    this.tags = const [],
    this.notifyOnStatusChange = false,
    this.statusSmsTemplate = '',
    this.statusSmsDefault = '',
  });

  factory TaskItem.fromJson(Map<String, dynamic> json) => TaskItem(
        id: _intOrNull(json['id']) ?? 0,
        title: (json['title'] ?? '').toString(),
        dueDate: json['due_date']?.toString(),
        contactId: _intOrNull(json['contact_id']),
        contactName: json['contact_name']?.toString(),
        contactPhone: json['contact_phone']?.toString(),
        assignee: (json['assignee'] ?? '').toString(),
        completed: json['completed'] == true,
        status: (json['status'] ?? (json['completed'] == true ? 'done' : 'todo')).toString(),
        projectId: _intOrNull(json['project_id']),
        projectName: json['project_name']?.toString(),
        categoryId: _intOrNull(json['category_id']),
        categoryName: json['category_name']?.toString(),
        categoryColor: json['category_color']?.toString(),
        tags: _strings(json['tags']),
        notifyOnStatusChange: json['notify_on_status_change'] == true,
        statusSmsTemplate: (json['status_sms_template'] ?? '').toString(),
        statusSmsDefault: (json['status_sms_default'] ?? '').toString(),
      );
}

class Reminder {
  final int id;
  final String title;
  final String note;
  final DateTime remindAt;
  final bool onlyMe;
  final bool done;
  final int createdBy;
  final String createdByName;

  Reminder({
    required this.id,
    required this.title,
    this.note = '',
    required this.remindAt,
    this.onlyMe = false,
    this.done = false,
    this.createdBy = 0,
    this.createdByName = '',
  });

  factory Reminder.fromJson(Map<String, dynamic> json) => Reminder(
        id: _intOrNull(json['id']) ?? 0,
        title: (json['title'] ?? '').toString(),
        note: (json['note'] ?? '').toString(),
        remindAt: DateTime.tryParse((json['remind_at'] ?? '').toString())?.toLocal() ?? DateTime.now(),
        onlyMe: json['only_me'] == true,
        done: json['done'] == true,
        createdBy: _intOrNull(json['created_by']) ?? 0,
        createdByName: (json['created_by_name'] ?? '').toString(),
      );
}

class SmsMessage {
  final int id;
  final String kind;
  final String sender;
  final String phone;
  final String body;
  final DateTime scheduledAt;
  final String status;
  final String error;
  final DateTime? sentAt;
  final int? contactId;
  final String? contactName;
  final int? taskId;
  final String? taskTitle;

  SmsMessage({
    required this.id,
    this.kind = 'manual',
    this.sender = 'panel',
    required this.phone,
    required this.body,
    required this.scheduledAt,
    required this.status,
    this.error = '',
    this.sentAt,
    this.contactId,
    this.contactName,
    this.taskId,
    this.taskTitle,
  });

  factory SmsMessage.fromJson(Map<String, dynamic> json) => SmsMessage(
        id: _intOrNull(json['id']) ?? 0,
        kind: (json['kind'] ?? 'manual').toString(),
        sender: (json['sender'] ?? 'panel').toString(),
        phone: (json['phone'] ?? '').toString(),
        body: (json['body'] ?? '').toString(),
        scheduledAt: DateTime.tryParse((json['scheduled_at'] ?? '').toString())?.toLocal() ?? DateTime.now(),
        status: (json['status'] ?? 'scheduled').toString(),
        error: (json['error'] ?? '').toString(),
        sentAt: DateTime.tryParse((json['sent_at'] ?? '').toString())?.toLocal(),
        contactId: _intOrNull(json['contact_id']),
        contactName: json['contact_name']?.toString(),
        taskId: _intOrNull(json['task_id']),
        taskTitle: json['task_title']?.toString(),
      );
}

class SmsResult {
  final List<SmsMessage> messages;
  final bool configured;
  final String provider;
  SmsResult(this.messages, {this.configured = false, this.provider = 'none'});
}

class Note {
  final int id;
  final String title;
  final String content;
  final String link;
  final String image;
  final List<Map<String, dynamic>> aiQa;
  final DateTime createdAt;
  final DateTime updatedAt;

  Note({
    required this.id,
    this.title = '',
    this.content = '',
    this.link = '',
    this.image = '',
    this.aiQa = const [],
    required this.createdAt,
    required this.updatedAt,
  });

  factory Note.fromJson(Map<String, dynamic> json) => Note(
        id: _intOrNull(json['id']) ?? 0,
        title: (json['title'] ?? '').toString(),
        content: (json['content'] ?? '').toString(),
        link: (json['link'] ?? '').toString(),
        image: (json['image'] ?? '').toString(),
        aiQa: (json['ai_qa'] as List? ?? []).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList(),
        createdAt: DateTime.tryParse((json['created_at'] ?? '').toString())?.toLocal() ?? DateTime.now(),
        updatedAt: DateTime.tryParse((json['updated_at'] ?? '').toString())?.toLocal() ?? DateTime.now(),
      );
}

class ApiClient {
  String serverUrl;
  final String mode; // cookie | token
  final String credential;
  final http.Client _http = http.Client();

  ApiClient({required String serverUrl, required this.mode, required this.credential})
      : serverUrl = serverUrl.replaceAll(RegExp(r'/+$'), '');

  String get _apiBase => mode == 'token' ? '$serverUrl/api/v1' : '$serverUrl/api';

  Map<String, String> _headers({bool json = false}) {
    final headers = <String, String>{'Accept': 'application/json'};
    if (json) headers['Content-Type'] = 'application/json; charset=utf-8';
    if (mode == 'token') {
      headers['Authorization'] = 'Bearer $credential';
    } else {
      headers['Cookie'] = credential;
    }
    return headers;
  }

  Future<Map<String, dynamic>> _send(String method, Uri uri, {Map<String, dynamic>? body, Map<String, String>? headers, int timeout = 25}) async {
    try {
      http.Response res;
      final h = headers ?? _headers(json: body != null);
      switch (method) {
        case 'POST':
          res = await _http.post(uri, headers: h, body: body == null ? null : jsonEncode(body)).timeout(Duration(seconds: timeout));
          break;
        case 'PATCH':
          res = await _http.patch(uri, headers: h, body: body == null ? null : jsonEncode(body)).timeout(Duration(seconds: timeout));
          break;
        case 'DELETE':
          res = await _http.delete(uri, headers: h).timeout(Duration(seconds: timeout));
          break;
        default:
          res = await _http.get(uri, headers: h).timeout(Duration(seconds: timeout));
      }
      dynamic parsed;
      if (res.body.isNotEmpty) {
        try {
          parsed = jsonDecode(utf8.decode(res.bodyBytes));
        } catch (_) {
          parsed = null;
        }
      }
      if (res.statusCode < 200 || res.statusCode >= 300) {
        final map = parsed is Map ? Map<String, dynamic>.from(parsed) : <String, dynamic>{};
        final fields = <String, String>{};
        if (map['fields'] is Map) {
          (map['fields'] as Map).forEach((key, value) => fields[key.toString()] = value.toString());
        }
        throw ApiException((map['error'] ?? 'خطای سرور (${res.statusCode})').toString(), status: res.statusCode, fields: fields);
      }
      if (parsed is Map) return Map<String, dynamic>.from(parsed);
      return <String, dynamic>{};
    } on ApiException {
      rethrow;
    } catch (error) {
      final text = error.toString();
      if (text.contains('TimeoutException')) throw ApiException('اتصال به سرور طول کشید. اینترنت را بررسی کنید و دوباره تلاش کنید.');
      throw ApiException('اتصال به سرور برقرار نشد. آدرس سرور و اینترنت را بررسی کنید.');
    }
  }

  Uri _uri(String path, String? space, [Map<String, String>? extra]) {
    final query = <String, String>{};
    if (space != null) query['space'] = space;
    if (extra != null) query.addAll(extra);
    return Uri.parse('$_apiBase$path').replace(queryParameters: query.isEmpty ? null : query);
  }

  static Future<ApiClient> login(String serverUrl, String email, String password) async {
    final client = ApiClient(serverUrl: serverUrl, mode: 'cookie', credential: '');
    final uri = Uri.parse('${client.serverUrl}/api/auth/login');
    final res = await client._http.post(uri, headers: {'Accept': 'application/json', 'Content-Type': 'application/json; charset=utf-8'}, body: jsonEncode({'email': email.trim(), 'password': password})).timeout(const Duration(seconds: 25));
    dynamic parsed;
    try {
      parsed = jsonDecode(utf8.decode(res.bodyBytes));
    } catch (_) {
      parsed = null;
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      final map = parsed is Map ? Map<String, dynamic>.from(parsed) : <String, dynamic>{};
      throw ApiException((map['error'] ?? 'ورود ناموفق بود.').toString(), status: res.statusCode);
    }
    final cookie = _extractSessionCookie(res);
    if (cookie.isEmpty) throw ApiException('نشست ورود دریافت نشد. دوباره تلاش کنید.');
    return ApiClient(serverUrl: serverUrl, mode: 'cookie', credential: cookie);
  }

  static Future<ApiClient> register(String serverUrl, String name, String email, String password) async {
    final client = ApiClient(serverUrl: serverUrl, mode: 'cookie', credential: '');
    final uri = Uri.parse('${client.serverUrl}/api/auth/register');
    final res = await client._http.post(uri, headers: {'Accept': 'application/json', 'Content-Type': 'application/json; charset=utf-8'}, body: jsonEncode({'name': name.trim(), 'email': email.trim(), 'password': password})).timeout(const Duration(seconds: 25));
    dynamic parsed;
    try {
      parsed = jsonDecode(utf8.decode(res.bodyBytes));
    } catch (_) {
      parsed = null;
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      final map = parsed is Map ? Map<String, dynamic>.from(parsed) : <String, dynamic>{};
      final fields = <String, String>{};
      if (map['fields'] is Map) (map['fields'] as Map).forEach((k, v) => fields[k.toString()] = v.toString());
      throw ApiException((map['error'] ?? 'ثبت‌نام ناموفق بود.').toString(), status: res.statusCode, fields: fields);
    }
    final cookie = _extractSessionCookie(res);
    if (cookie.isEmpty) throw ApiException('نشست ثبت‌نام دریافت نشد. دوباره تلاش کنید.');
    return ApiClient(serverUrl: serverUrl, mode: 'cookie', credential: cookie);
  }

  static String _extractSessionCookie(http.Response res) {
    final raw = res.headers['set-cookie'] ?? '';
    final match = RegExp(r'af_session=([^;,\s]+)').firstMatch(raw);
    return match == null ? '' : 'af_session=${match.group(1)}';
  }

  Future<Map<String, dynamic>> fetchSession() async {
    if (mode == 'token') {
      return _send('GET', _uri('/me', null));
    }
    return _send('GET', Uri.parse('$serverUrl/api/bootstrap'));
  }

  Future<void> logout() async {
    if (mode == 'token') return;
    try {
      await _send('POST', Uri.parse('$serverUrl/api/auth/logout'));
    } catch (_) {
      // Local logout still proceeds when the network is down.
    }
  }

  Future<List<Contact>> listContacts(String space) async {
    final data = await _send('GET', _uri('/contacts', space));
    return (data['contacts'] as List? ?? []).whereType<Map>().map((e) => Contact.fromJson(Map<String, dynamic>.from(e))).toList();
  }

  Future<Contact> createContact(String space, Map<String, dynamic> values) async {
    final data = await _send('POST', _uri('/contacts', space), body: values);
    return Contact.fromJson(Map<String, dynamic>.from(data['contact'] as Map));
  }

  Future<Contact> updateContact(String space, int id, Map<String, dynamic> values) async {
    final data = await _send('PATCH', _uri('/contacts/$id', space), body: values);
    return Contact.fromJson(Map<String, dynamic>.from(data['contact'] as Map));
  }

  Future<void> deleteContact(String space, int id) async => _send('DELETE', _uri('/contacts/$id', space));

  Future<List<Category>> listCategories(String space) async {
    final data = await _send('GET', _uri('/categories', space));
    return (data['categories'] as List? ?? []).whereType<Map>().map((e) => Category.fromJson(Map<String, dynamic>.from(e))).toList();
  }

  Future<void> createCategory(String space, Map<String, dynamic> values) async => _send('POST', _uri('/categories', space), body: values);
  Future<void> updateCategory(String space, int id, Map<String, dynamic> values) async => _send('PATCH', _uri('/categories/$id', space), body: values);
  Future<void> deleteCategory(String space, int id) async => _send('DELETE', _uri('/categories/$id', space));

  Future<List<Project>> listProjects(String space) async {
    final data = await _send('GET', _uri('/projects', space));
    return (data['projects'] as List? ?? []).whereType<Map>().map((e) => Project.fromJson(Map<String, dynamic>.from(e))).toList();
  }

  Future<Project> createProject(String space, Map<String, dynamic> values) async {
    final data = await _send('POST', _uri('/projects', space), body: values);
    return Project.fromJson(Map<String, dynamic>.from(data['project'] as Map));
  }

  Future<Project> updateProject(String space, int id, Map<String, dynamic> values) async {
    final data = await _send('PATCH', _uri('/projects/$id', space), body: values);
    return Project.fromJson(Map<String, dynamic>.from(data['project'] as Map));
  }

  Future<void> deleteProject(String space, int id) async => _send('DELETE', _uri('/projects/$id', space));

  Future<List<TaskItem>> listTasks(String space) async {
    final data = await _send('GET', _uri('/tasks', space));
    return (data['tasks'] as List? ?? []).whereType<Map>().map((e) => TaskItem.fromJson(Map<String, dynamic>.from(e))).toList();
  }

  Future<Map<String, dynamic>> createTask(String space, Map<String, dynamic> values) async {
    return _send('POST', _uri('/tasks', space), body: values);
  }

  Future<Map<String, dynamic>> updateTask(String space, int id, Map<String, dynamic> values) async {
    return _send('PATCH', _uri('/tasks/$id', space), body: values);
  }

  Future<void> deleteTask(String space, int id) async => _send('DELETE', _uri('/tasks/$id', space));

  Future<List<Reminder>> listReminders(String space) async {
    final data = await _send('GET', _uri('/reminders', space));
    return (data['reminders'] as List? ?? []).whereType<Map>().map((e) => Reminder.fromJson(Map<String, dynamic>.from(e))).toList();
  }

  Future<Reminder> createReminder(String space, Map<String, dynamic> values) async {
    final data = await _send('POST', _uri('/reminders', space), body: values);
    return Reminder.fromJson(Map<String, dynamic>.from(data['reminder'] as Map));
  }

  Future<Reminder> updateReminder(String space, int id, Map<String, dynamic> values) async {
    final data = await _send('PATCH', _uri('/reminders/$id', space), body: values);
    return Reminder.fromJson(Map<String, dynamic>.from(data['reminder'] as Map));
  }

  Future<void> deleteReminder(String space, int id) async => _send('DELETE', _uri('/reminders/$id', space));

  Future<SmsResult> listSms(String space) async {
    final data = await _send('GET', _uri('/sms', space));
    final messages = (data['messages'] as List? ?? []).whereType<Map>().map((e) => SmsMessage.fromJson(Map<String, dynamic>.from(e))).toList();
    final cfg = data['sms'] is Map ? Map<String, dynamic>.from(data['sms'] as Map) : <String, dynamic>{};
    return SmsResult(messages, configured: cfg['configured'] == true, provider: (cfg['provider'] ?? 'none').toString());
  }

  Future<Map<String, dynamic>> createSms(String space, Map<String, dynamic> values) async => _send('POST', _uri('/sms', space), body: values);

  Future<Map<String, dynamic>> updateSms(String space, int id, Map<String, dynamic> values) async => _send('PATCH', _uri('/sms/$id', space), body: values);

  Future<void> cancelSms(String space, int id) async => _send('POST', _uri('/sms/$id/cancel', space));
  Future<void> retrySms(String space, int id) async => _send('POST', _uri('/sms/$id/retry', space));
  Future<Map<String, dynamic>> markSmsSent(String space, int id, {String providerId = 'phone'}) async =>
      _send('POST', _uri('/sms/$id/sent', space), body: {'provider_id': providerId});
  Future<Map<String, dynamic>> markSmsFailed(String space, int id, String error) async =>
      _send('POST', _uri('/sms/$id/failed', space), body: {'error': error});
  Future<void> deleteSms(String space, int id) async => _send('DELETE', _uri('/sms/$id', space));

  Future<List<Note>> listNotes(String space) async {
    final data = await _send('GET', _uri('/notes', space));
    return (data['notes'] as List? ?? []).whereType<Map>().map((e) => Note.fromJson(Map<String, dynamic>.from(e))).toList();
  }

  Future<Note> createNote(String space, Map<String, dynamic> values) async {
    final data = await _send('POST', _uri('/notes', space), body: values);
    return Note.fromJson(Map<String, dynamic>.from(data['note'] as Map));
  }

  Future<Note> updateNote(String space, int id, Map<String, dynamic> values) async {
    final data = await _send('PATCH', _uri('/notes/$id', space), body: values);
    return Note.fromJson(Map<String, dynamic>.from(data['note'] as Map));
  }

  Future<void> deleteNote(String space, int id) async => _send('DELETE', _uri('/notes/$id', space));
}

String apiErrorText(Object error) {
  if (error is ApiException) {
    if (error.fields.isNotEmpty) return error.fields.values.first;
    return error.message;
  }
  return 'خطای نامنتظره‌ای رخ داد.';
}
