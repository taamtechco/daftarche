import 'dart:async';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'api.dart';
import 'notifications.dart';
import 'screens.dart';
import 'sheets.dart';
import 'sms_sender.dart';
import 'utils.dart';
import 'widgets.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    await NotificationService.init(askPermissions: false);
  } catch (_) {
    // A notification plugin problem must never stop the app from opening.
  }
  runApp(const DaftarcheApp());
}

/* ================================== App =================================== */

class DaftarcheApp extends StatefulWidget {
  const DaftarcheApp({super.key});
  @override
  State<DaftarcheApp> createState() => _DaftarcheAppState();
}

class _DaftarcheAppState extends State<DaftarcheApp> {
  bool _loading = true;
  ApiClient? _client;
  Map<String, dynamic>? _user;
  List<Space> _spaces = [];

  @override
  void initState() {
    super.initState();
    _restore();
  }

  Future<void> _restore() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final server = prefs.getString('dc_server') ?? '';
      final mode = prefs.getString('dc_mode') ?? '';
      final cred = prefs.getString('dc_cred') ?? '';
      if (server.isNotEmpty && mode.isNotEmpty && cred.isNotEmpty) {
        final client = ApiClient(serverUrl: server, mode: mode, credential: cred);
        final session = await client.fetchSession();
        final user = Map<String, dynamic>.from(session['user'] as Map);
        final spaces = _parseSpaces(session['spaces']);
        if (!mounted) return;
        setState(() {
          _client = client;
          _user = user;
          _spaces = spaces;
          _loading = false;
        });
        return;
      }
    } catch (_) {
      // Saved session is invalid or offline; show the login screen.
    }
    if (mounted) setState(() => _loading = false);
  }

  List<Space> _parseSpaces(dynamic raw) {
    final spaces = (raw as List? ?? []).whereType<Map>().map((e) => Space.fromJson(Map<String, dynamic>.from(e))).toList();
    if (spaces.isEmpty) spaces.add(Space(key: 'personal', type: 'personal', name: 'فضای شخصی'));
    return spaces;
  }

  Future<void> _onAuthenticated(ApiClient client, Map<String, dynamic> session) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('dc_server', client.serverUrl);
    await prefs.setString('dc_mode', client.mode);
    await prefs.setString('dc_cred', client.credential);
    if (!mounted) return;
    setState(() {
      _client = client;
      _user = Map<String, dynamic>.from(session['user'] as Map);
      _spaces = _parseSpaces(session['spaces']);
    });
  }

  Future<void> _logout() async {
    final client = _client;
    await NotificationService.cancelAllReminderSlots();
    await PhoneSms.clearSchedule();
    if (client != null) await client.logout();
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('dc_mode');
    await prefs.remove('dc_cred');
    if (!mounted) return;
    setState(() {
      _client = null;
      _user = null;
      _spaces = [];
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = ThemeData(
      useMaterial3: true,
      fontFamily: 'Vazirmatn',
      colorScheme: ColorScheme.fromSeed(seedColor: kPrimary, brightness: Brightness.light, surface: Colors.white),
      scaffoldBackgroundColor: kBg,
      splashFactory: InkSparkle.splashFactory,
      appBarTheme: const AppBarTheme(
        backgroundColor: kBg,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        centerTitle: false,
        iconTheme: IconThemeData(color: kInk),
        titleTextStyle: TextStyle(fontFamily: 'Vazirmatn', fontSize: 18, fontWeight: FontWeight.w700, color: kInk),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: Colors.white,
        surfaceTintColor: Colors.white,
        indicatorColor: kSoftGreen,
        height: 68,
        elevation: 3,
        labelTextStyle: WidgetStateProperty.resolveWith((states) => TextStyle(fontFamily: 'Vazirmatn', fontSize: 10.5, fontWeight: states.contains(WidgetState.selected) ? FontWeight.w700 : FontWeight.w500, color: states.contains(WidgetState.selected) ? kPrimary : kMuted)),
        iconTheme: WidgetStateProperty.resolveWith((states) => IconThemeData(color: states.contains(WidgetState.selected) ? kPrimary : kMuted, size: 23)),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: kPrimary,
          foregroundColor: Colors.white,
          textStyle: const TextStyle(fontFamily: 'Vazirmatn', fontWeight: FontWeight.w700),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        ),
      ),
      textButtonTheme: TextButtonThemeData(style: TextButton.styleFrom(textStyle: const TextStyle(fontFamily: 'Vazirmatn', fontWeight: FontWeight.w600))),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(foregroundColor: kPrimary, side: const BorderSide(color: Color(0xFFBFD9D1)), textStyle: const TextStyle(fontFamily: 'Vazirmatn', fontWeight: FontWeight.w600)),
      ),
      floatingActionButtonTheme: const FloatingActionButtonThemeData(backgroundColor: kPrimary, foregroundColor: Colors.white, elevation: 4),
      snackBarTheme: const SnackBarThemeData(contentTextStyle: TextStyle(fontFamily: 'Vazirmatn', color: Colors.white)),
      dividerTheme: const DividerThemeData(color: kLine, thickness: 1),
    );
    return MaterialApp(
      title: 'دفترچه',
      debugShowCheckedModeBanner: false,
      theme: theme,
      locale: const Locale('fa'),
      supportedLocales: const [Locale('fa'), Locale('en')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      home: _loading
          ? const _SplashScreen()
          : _client == null
              ? AuthScreen(onAuthenticated: _onAuthenticated)
              : HomeShell(client: _client!, user: _user!, spaces: _spaces, onLogout: _logout),
    );
  }
}

class _SplashScreen extends StatelessWidget {
  const _SplashScreen();
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const _BrandMark(size: 72),
            const SizedBox(height: 14),
            const Text('دفترچه', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w700, color: kInk)),
            const SizedBox(height: 16),
            const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2.5)),
            const SizedBox(height: 10),
            const Text('در حال بارگذاری…', style: TextStyle(fontSize: 12.5, color: kMuted)),
          ],
        ),
      ),
    );
  }
}

class _BrandMark extends StatelessWidget {
  final double size;
  const _BrandMark({this.size = 40});
  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        gradient: const LinearGradient(colors: [kPrimary, kPrimaryDark], begin: Alignment.topRight, end: Alignment.bottomLeft),
        borderRadius: BorderRadius.circular(size * 0.3),
        boxShadow: [BoxShadow(color: kPrimary.withValues(alpha: 0.25), blurRadius: size * 0.3, offset: Offset(0, size * 0.1))],
      ),
      child: Icon(Icons.menu_book_rounded, color: Colors.white, size: size * 0.56),
    );
  }
}

/* ================================== Auth ================================== */

class AuthScreen extends StatefulWidget {
  final Future<void> Function(ApiClient client, Map<String, dynamic> session) onAuthenticated;
  const AuthScreen({super.key, required this.onAuthenticated});
  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _server = TextEditingController(text: defaultServerUrl);
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _token = TextEditingController();
  String _mode = 'login';
  bool _loading = false;
  bool _obscure = true;
  String? _error;

  @override
  void dispose() {
    _server.dispose();
    _name.dispose();
    _email.dispose();
    _password.dispose();
    _token.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    FocusManager.instance.primaryFocus?.unfocus();
    final server = _server.text.trim().replaceAll(RegExp(r'/+$'), '');
    if (!server.startsWith('http://') && !server.startsWith('https://')) {
      setState(() => _error = 'آدرس سرور باید با http:// یا https:// شروع شود.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      late ApiClient client;
      late Map<String, dynamic> session;
      if (_mode == 'token') {
        final token = _token.text.trim();
        if (token.isEmpty) throw ApiException('توکن API را وارد کنید.');
        client = ApiClient(serverUrl: server, mode: 'token', credential: token);
        session = await client.fetchSession();
      } else {
        final email = _email.text.trim();
        final password = _password.text;
        if (email.isEmpty || !email.contains('@')) throw ApiException('ایمیل معتبر وارد کنید.');
        if (password.length < 8) throw ApiException('رمز عبور باید حداقل ۸ کاراکتر باشد.');
        if (_mode == 'login') {
          client = await ApiClient.login(server, email, password);
        } else {
          if (_name.text.trim().isEmpty) throw ApiException('نام خود را وارد کنید.');
          client = await ApiClient.register(server, _name.text.trim(), email, password);
        }
        session = await client.fetchSession();
      }
      await widget.onAuthenticated(client, session);
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorText(e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(22, 24, 22, 30),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Center(child: _BrandMark(size: 68)),
                  const SizedBox(height: 12),
                  const Text('دفترچه', textAlign: TextAlign.center, style: TextStyle(fontSize: 27, fontWeight: FontWeight.w700, color: kInk)),
                  const SizedBox(height: 4),
                  const Text('مخاطبان، پروژه‌ها، کارها و یادآورها — ساده و همیشه همراه', textAlign: TextAlign.center, style: TextStyle(fontSize: 12.5, color: kMuted, height: 1.7)),
                  const SizedBox(height: 22),
                  Container(
                    padding: const EdgeInsets.all(18),
                    decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24), border: Border.all(color: kLine), boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.03), blurRadius: 18, offset: const Offset(0, 6))]),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        ChoiceChipBar(
                          selected: _mode,
                          onSelected: (v) => setState(() {
                            _mode = v;
                            _error = null;
                          }),
                          options: const [(value: 'login', label: 'ورود'), (value: 'register', label: 'ثبت‌نام'), (value: 'token', label: 'توکن API')],
                        ),
                        const SizedBox(height: 16),
                        if (_mode == 'register') ...[
                          TextField(controller: _name, textInputAction: TextInputAction.next, decoration: appInputDecoration('نام', prefixIcon: const Icon(Icons.person_outline_rounded))),
                          const SizedBox(height: 10),
                        ],
                        if (_mode != 'token') ...[
                          TextField(controller: _email, keyboardType: TextInputType.emailAddress, textDirection: TextDirection.ltr, textInputAction: TextInputAction.next, decoration: appInputDecoration('ایمیل', hint: 'name@example.com', prefixIcon: const Icon(Icons.alternate_email_rounded))),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _password,
                            obscureText: _obscure,
                            textDirection: TextDirection.ltr,
                            textInputAction: TextInputAction.done,
                            onSubmitted: (_) => _submit(),
                            decoration: appInputDecoration('رمز عبور', prefixIcon: const Icon(Icons.lock_outline_rounded), suffixIcon: IconButton(onPressed: () => setState(() => _obscure = !_obscure), icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined))),
                          ),
                        ] else ...[
                          TextField(controller: _token, obscureText: true, textDirection: TextDirection.ltr, decoration: appInputDecoration('توکن API', hint: 'af_…', helper: 'توکن Buffy یا توکن ساخته‌شده در تنظیمات نسخه وب', prefixIcon: const Icon(Icons.key_rounded))),
                        ],
                        const SizedBox(height: 12),
                        ExpansionTile(
                          tilePadding: EdgeInsets.zero,
                          childrenPadding: const EdgeInsets.only(top: 4),
                          shape: const Border(),
                          collapsedShape: const Border(),
                          title: const Text('آدرس سرور', style: TextStyle(fontSize: 12.5, color: kMuted, fontWeight: FontWeight.w500)),
                          children: [
                            TextField(controller: _server, textDirection: TextDirection.ltr, keyboardType: TextInputType.url, decoration: appInputDecoration('آدرس سرور', prefixIcon: const Icon(Icons.dns_outlined))),
                          ],
                        ),
                        if (_error != null)
                          Container(
                            margin: const EdgeInsets.only(top: 4, bottom: 8),
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(color: const Color(0xFFFDECEC), borderRadius: BorderRadius.circular(12)),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Icon(Icons.error_outline_rounded, color: kDanger, size: 18),
                                const SizedBox(width: 7),
                                Expanded(child: Text(_error!, style: const TextStyle(color: kDanger, fontSize: 12.5, height: 1.6))),
                              ],
                            ),
                          ),
                        const SizedBox(height: 8),
                        FullWidthButton(label: _mode == 'login' ? 'ورود به دفترچه' : (_mode == 'register' ? 'ساخت حساب' : 'ورود با توکن'), onPressed: _submit, loading: _loading, icon: Icons.login_rounded),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  const Text('اطلاعات هر حساب فقط برای خودتان است. تیم‌ها فضای جداگانه دارند.', textAlign: TextAlign.center, style: TextStyle(fontSize: 11.5, color: kMuted, height: 1.7)),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/* ================================ Home shell =============================== */

class HomeShell extends StatefulWidget {
  final ApiClient client;
  final Map<String, dynamic> user;
  final List<Space> spaces;
  final Future<void> Function() onLogout;
  const HomeShell({super.key, required this.client, required this.user, required this.spaces, required this.onLogout});
  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  late Space _space;
  int _tab = 0;
  bool _loading = true;
  bool _refreshing = false;
  String? _error;
  List<Contact> _contacts = [];
  List<TaskItem> _tasks = [];
  List<Project> _projects = [];
  List<Category> _categories = [];
  List<Reminder> _reminders = [];
  List<SmsMessage> _sms = [];
  List<Note> _notes = [];
  bool _smsConfigured = false;
  bool _afterFirstLoad = false;
  bool _smsDispatchBusy = false;
  Timer? _smsTimer;

  int? get _myUserId => int.tryParse('${widget.user['id']}');
  String get _myName => (widget.user['name'] ?? '').toString();

  @override
  void initState() {
    super.initState();
    _space = widget.spaces.firstWhere((s) => s.key == 'personal', orElse: () => widget.spaces.first);
    SmsSendSettings.load();
    _smsTimer = Timer.periodic(const Duration(seconds: 20), (_) => _dispatchPhoneSms());
    _reload(initial: true);
  }

  @override
  void dispose() {
    _smsTimer?.cancel();
    super.dispose();
  }

  Future<void> _dispatchPhoneSms() async {
    if (_smsDispatchBusy || !mounted || SmsSendSettings.mode != SmsSendMode.phone) return;
    final threshold = DateTime.now().add(const Duration(seconds: 5));
    final hasDue = _sms.any((m) => m.sender == 'phone' && m.status == 'scheduled' && !m.scheduledAt.isAfter(threshold));
    if (!hasDue) return;
    _smsDispatchBusy = true;
    try {
      final result = await PhoneSmsDispatcher.dispatchDue(client: widget.client, spaceKey: _space.key, messages: _sms);
      if (result.changed && mounted) {
        final sent = result.sent;
        await _reload();
        if (mounted) {
          showAppSnack(context, sent > 0 ? 'پیامک با گوشی شما ارسال شد.' : 'ارسال پیامک با گوشی ناموفق بود.', error: sent == 0);
        }
      }
    } finally {
      _smsDispatchBusy = false;
    }
  }

  Future<void> _reload({bool initial = false}) async {
    final key = _space.key;
    if (!initial && mounted) setState(() => _refreshing = true);
    try {
      final results = await Future.wait<dynamic>([
        widget.client.listContacts(key),
        widget.client.listTasks(key),
        widget.client.listProjects(key),
        widget.client.listCategories(key),
        widget.client.listReminders(key),
        widget.client.listSms(key),
        widget.client.listNotes(key),
      ]);
      if (!mounted || key != _space.key) return;
      final reminders = (results[4] as List<Reminder>)..sort((a, b) => a.remindAt.compareTo(b.remindAt));
      final smsResult = results[5] as SmsResult;
      final notes = results[6] as List<Note>;
      setState(() {
        _contacts = results[0] as List<Contact>;
        _tasks = results[1] as List<TaskItem>;
        _projects = results[2] as List<Project>;
        _categories = results[3] as List<Category>;
        _reminders = reminders;
        _sms = smsResult.messages;
        _notes = notes;
        _smsConfigured = smsResult.configured;
        _error = null;
        _loading = false;
        _refreshing = false;
      });
      await NotificationService.syncReminders(_space, reminders, _myUserId);
      await PhoneSms.syncSchedule(smsResult.messages, spaceKey: key);
      if (!_afterFirstLoad) {
        _afterFirstLoad = true;
        await NotificationService.init(askPermissions: true);
        await NotificationService.registerBackgroundSync();
        // Resync after permission is granted on first launch.
        await NotificationService.syncReminders(_space, reminders, _myUserId);
      }
      if (SmsSendSettings.mode == SmsSendMode.phone) unawaited(_dispatchPhoneSms());
    } on ApiException catch (e) {
      if (!mounted) return;
      if (e.status == 401) {
        await widget.onLogout();
        return;
      }
      setState(() {
        _error = e.message;
        _loading = false;
        _refreshing = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = apiErrorText(e);
        _loading = false;
        _refreshing = false;
      });
    }
  }

  Future<void> _switchSpace(Space space) async {
    if (space.key == _space.key) return;
    setState(() {
      _space = space;
      _loading = true;
      _error = null;
      _contacts = [];
      _tasks = [];
      _projects = [];
      _categories = [];
      _reminders = [];
      _sms = [];
      _notes = [];
      _tab = 0;
    });
    await _reload(initial: true);
  }

  Future<void> _showSpaces() async {
    final chosen = await showModalBottomSheet<Space>(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (ctx) => Container(
        decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadius.vertical(top: Radius.circular(26))),
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SheetHeader(title: 'انتخاب فضا', subtitle: 'فضای شخصی خصوصی است. فضای تیمی بین اعضای تیم مشترک است.'),
            ...widget.spaces.map((s) => Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: AppCard(
                    color: s.key == _space.key ? kSoftGreen : Colors.white,
                    onTap: () => Navigator.pop(ctx, s),
                    child: Row(
                      children: [
                        Icon(s.type == 'team' ? Icons.groups_rounded : Icons.lock_rounded, color: s.type == 'team' ? const Color(0xFF2563EB) : kPrimary),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(s.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14, color: kInk)),
                              Text(s.type == 'team' ? 'فضای تیمی • ${faDigits(s.memberCount)} عضو' : 'فقط خودتان', style: const TextStyle(fontSize: 11.5, color: kMuted)),
                            ],
                          ),
                        ),
                        if (s.key == _space.key) const Icon(Icons.check_circle_rounded, color: kPrimary),
                      ],
                    ),
                  ),
                )),
            const SizedBox(height: 2),
            const Text('برای ساخت تیم جدید یا دعوت همکاران، از بخش تیم‌ها در نسخه وب دفترچه استفاده کنید. فضاهای تیمی که در آن‌ها عضو هستید اینجا نمایش داده می‌شوند.', style: TextStyle(fontSize: 11.5, color: kMuted, height: 1.7)),
          ],
        ),
      ),
    );
    if (chosen != null) await _switchSpace(chosen);
  }

  /* ----------------------------- actions ------------------------------ */

  Future<void> _addContact() async {
    final ok = await showContactForm(context, client: widget.client, space: _space);
    if (ok == true) {
      await _reload();
      if (mounted) showAppSnack(context, 'مخاطب ثبت شد.');
    }
  }

  Future<void> _editContact(Contact contact) async {
    final ok = await showContactForm(context, client: widget.client, space: _space, contact: contact);
    if (ok == true) await _reload();
  }

  Future<void> _addTask() async {
    final result = await showTaskForm(context, client: widget.client, space: _space, projects: _projects, categories: _categories, contacts: _contacts);
    if (result != null) {
      await _reload();
      if (mounted) showAppSnack(context, 'کار ثبت شد.');
    }
  }

  Future<void> _editTask(TaskItem task) async {
    final result = await showTaskForm(context, client: widget.client, space: _space, projects: _projects, categories: _categories, contacts: _contacts, task: task);
    if (result == null) return;
    await _reload();
    if (!mounted) return;
    if (result == 'sms') {
      showAppSnack(context, 'وضعیت تغییر کرد و پیامک برای مخاطب زمان‌بندی شد.');
    } else if (result == 'deleted') {
      showAppSnack(context, 'کار حذف شد.');
    } else if (result == 'status') {
      showAppSnack(context, 'وضعیت کار تغییر کرد.');
    }
  }

  Future<void> _quickToggleTask(TaskItem task) async {
    if (task.status == 'cancelled') {
      showAppSnack(context, 'این کار لغو شده است. برای انجام دوباره، وضعیت آن را در ویرایش کار تغییر دهید.');
      return;
    }
    final next = task.completed ? 'todo' : 'done';
    final phoneMode = SmsSendSettings.mode == SmsSendMode.phone;
    try {
      final data = await widget.client.updateTask(_space.key, task.id, {
        'status': next,
        'sms_sender': phoneMode ? 'phone' : 'panel',
      });
      await _reload();
      if (!mounted) return;
      if (data['sms_queued'] != null && phoneMode) {
        final allowed = await PhoneSms.requestPermission();
        if (allowed) {
          await PhoneSmsDispatcher.dispatchDue(client: widget.client, spaceKey: _space.key, messages: _sms);
          await _reload();
        }
        if (!mounted) return;
        showAppSnack(context, allowed ? 'وضعیت تغییر کرد و پیامک با گوشی شما ارسال شد.' : 'وضعیت تغییر کرد؛ برای ارسال پیامک با گوشی اجازه پیامک را بدهید.', error: !allowed);
      } else if (data['sms_queued'] != null) {
        showAppSnack(context, 'وضعیت تغییر کرد و پیامک برای ${task.contactName ?? 'مخاطب'} زمان‌بندی شد.');
      } else {
        showAppSnack(context, next == 'done' ? 'کار انجام شد.' : 'کار به حالت باز برگشت.');
      }
    } catch (e) {
      if (mounted) showAppSnack(context, apiErrorText(e), error: true);
    }
  }

  Future<void> _addProject() async {
    final result = await showProjectForm(context, client: widget.client, space: _space, categories: _categories, contacts: _contacts);
    if (result != null) {
      await _reload();
      if (mounted) showAppSnack(context, 'پروژه ثبت شد.');
    }
  }

  Future<void> _editProject(Project project) async {
    final result = await showProjectForm(context, client: widget.client, space: _space, categories: _categories, contacts: _contacts, project: project);
    if (result == null) return;
    await _reload();
    if (mounted && result == 'deleted') showAppSnack(context, 'پروژه حذف شد.');
  }

  Future<void> _addNote() async {
    final result = await showNoteForm(context, client: widget.client, space: _space);
    if (result == true) {
      await _reload();
      if (mounted) showAppSnack(context, 'یادداشت ثبت شد.');
    }
  }

  Future<void> _editNote(Note note) async {
    final result = await showNoteForm(context, client: widget.client, space: _space, note: note);
    if (result == true) await _reload();
  }

  Future<void> _addReminder() async {
    final result = await showReminderForm(context, client: widget.client, space: _space);
    if (result != null) {
      await _reload();
      if (mounted) showAppSnack(context, _space.type == 'team' ? 'یادآور ثبت شد و برای اعضای تیم در دسترس است.' : 'یادآور ثبت شد و نوتیفیکیشن آن زمان‌بندی شد.');
    }
  }

  Future<void> _editReminder(Reminder reminder) async {
    final result = await showReminderForm(context, client: widget.client, space: _space, reminder: reminder);
    if (result != null) await _reload();
  }

  Future<void> _toggleReminder(Reminder reminder) async {
    try {
      await widget.client.updateReminder(_space.key, reminder.id, {'done': !reminder.done});
      await _reload();
    } catch (e) {
      if (mounted) showAppSnack(context, apiErrorText(e), error: true);
    }
  }

  Future<void> _deleteReminder(Reminder reminder) async {
    final ok = await confirmDialog(context, title: 'حذف یادآور', text: 'یادآور «${reminder.title}» حذف شود؟');
    if (!ok) return;
    try {
      await widget.client.deleteReminder(_space.key, reminder.id);
      await _reload();
    } catch (e) {
      if (mounted) showAppSnack(context, apiErrorText(e), error: true);
    }
  }

  Future<void> _openReminders() async {
    await Navigator.of(context).push(MaterialPageRoute(builder: (_) => RemindersScreen(client: widget.client, space: _space, myUserId: _myUserId)));
    if (mounted) await _reload();
  }

  Future<void> _openSms([int? contactId]) async {
    await Navigator.of(context).push(MaterialPageRoute(builder: (_) => SmsScreen(client: widget.client, space: _space, presetContactId: contactId)));
    if (mounted) await _reload();
  }

  Future<void> _openCategories() async {
    await Navigator.of(context).push(MaterialPageRoute(builder: (_) => CategoriesScreen(client: widget.client, space: _space)));
    if (mounted) await _reload();
  }

  Future<void> _logout() async {
    final ok = await confirmDialog(context, title: 'خروج از حساب', text: 'از حساب «$_myName» خارج شوید؟', confirm: 'خروج', destructive: true);
    if (ok) await widget.onLogout();
  }

  Widget _buildFab() {
    if (_tab == 1) return FloatingActionButton.extended(onPressed: _addTask, icon: const Icon(Icons.add_task_rounded), label: const Text('کار جدید'));
    if (_tab == 2) return FloatingActionButton.extended(onPressed: _addProject, icon: const Icon(Icons.create_new_folder_rounded), label: const Text('پروژه جدید'));
    if (_tab == 3) return FloatingActionButton.extended(onPressed: _addContact, icon: const Icon(Icons.person_add_alt_1_rounded), label: const Text('مخاطب جدید'));
    if (_tab == 4) return FloatingActionButton.extended(onPressed: _addNote, icon: const Icon(Icons.sticky_note_2_rounded), label: const Text('یادداشت جدید'));
    return const SizedBox.shrink();
  }

  @override
  Widget build(BuildContext context) {
    final pendingReminders = _reminders.where((r) => !r.done && r.remindAt.isAfter(DateTime.now())).toList();
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 16,
        title: Row(
          children: [
            const _BrandMark(size: 36),
            const SizedBox(width: 9),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text('دفترچه', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: kInk, height: 1.4)),
                  Text(_space.type == 'team' ? 'تیم • ${_space.name}' : 'فضای شخصی', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 10.5, color: _space.type == 'team' ? const Color(0xFF2563EB) : kPrimary, fontWeight: FontWeight.w600, height: 1.4)),
                ],
              ),
            ),
          ],
        ),
        actions: [
          IconButton(tooltip: 'تغییر فضا', onPressed: _showSpaces, icon: Icon(_space.type == 'team' ? Icons.groups_rounded : Icons.swap_horiz_rounded)),
          IconButton(tooltip: 'به‌روزرسانی', onPressed: _loading ? null : () => _reload(), icon: _refreshing ? const SizedBox(width: 19, height: 19, child: CircularProgressIndicator(strokeWidth: 2.2)) : const Icon(Icons.refresh_rounded)),
          const SizedBox(width: 4),
        ],
      ),
      floatingActionButton: _loading ? null : _buildFab(),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.wb_sunny_outlined), selectedIcon: Icon(Icons.wb_sunny_rounded), label: 'امروز'),
          NavigationDestination(icon: Icon(Icons.task_alt_outlined), selectedIcon: Icon(Icons.task_alt_rounded), label: 'کارها'),
          NavigationDestination(icon: Icon(Icons.folder_outlined), selectedIcon: Icon(Icons.folder_rounded), label: 'پروژه‌ها'),
          NavigationDestination(icon: Icon(Icons.contacts_outlined), selectedIcon: Icon(Icons.contacts_rounded), label: 'مخاطبان'),
          NavigationDestination(icon: Icon(Icons.sticky_note_2_outlined), selectedIcon: Icon(Icons.sticky_note_2_rounded), label: 'یادداشت‌ها'),
          NavigationDestination(icon: Icon(Icons.more_horiz_rounded), selectedIcon: Icon(Icons.more_horiz_rounded), label: 'بیشتر'),
        ],
      ),
      body: Column(
        children: [
          if (_refreshing) const LinearProgressIndicator(minHeight: 2, color: kPrimary, backgroundColor: kSoftGreen),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _error != null && _contacts.isEmpty && _tasks.isEmpty && _projects.isEmpty && _reminders.isEmpty
                    ? Center(
                        child: Padding(
                          padding: const EdgeInsets.all(24),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(Icons.cloud_off_rounded, size: 50, color: kMuted),
                              const SizedBox(height: 12),
                              Text(_error!, textAlign: TextAlign.center, style: const TextStyle(color: kDanger, height: 1.7)),
                              const SizedBox(height: 14),
                              FilledButton.icon(onPressed: () => _reload(initial: true), icon: const Icon(Icons.refresh_rounded), label: const Text('تلاش دوباره')),
                            ],
                          ),
                        ),
                      )
                    : IndexedStack(
                        index: _tab,
                        children: [
                          HomeTab(
                            space: _space,
                            userName: _myName,
                            tasks: _tasks,
                            projects: _projects,
                            reminders: _reminders,
                            contacts: _contacts,
                            refreshing: _refreshing,
                            onRefresh: _reload,
                            onAddTask: _addTask,
                            onAddReminder: _addReminder,
                            onAddContact: _addContact,
                            onOpenSms: () => _openSms(),
                            onOpenReminders: _openReminders,
                            onEditReminder: _editReminder,
                            onToggleReminder: _toggleReminder,
                            onDeleteReminder: _deleteReminder,
                            onEditTask: _editTask,
                            onToggleTask: _quickToggleTask,
                            onGoTab: (i) => setState(() => _tab = i),
                            pendingCount: pendingReminders.length,
                          ),
                          TasksTab(
                            tasks: _tasks,
                            projects: _projects,
                            categories: _categories,
                            onAdd: _addTask,
                            onEdit: _editTask,
                            onToggle: _quickToggleTask,
                            onAddProject: _addProject,
                            onAddCategory: _openCategories,
                          ),
                          ProjectsTab(projects: _projects, tasks: _tasks, onAdd: _addProject, onEdit: _editProject),
                          ContactsTab(contacts: _contacts, onAdd: _addContact, onEdit: _editContact, onSms: (c) => _openSms(c.id)),
                          NotesScreen(client: widget.client, space: _space),
                          MoreTab(
                            userName: _myName,
                            userEmail: (widget.user['email'] ?? '').toString(),
                            space: _space,
                            serverUrl: widget.client.serverUrl,
                            smsCount: _sms.length,
                            scheduledSmsCount: _sms.where((m) => m.status == 'scheduled').length,
                            smsConfigured: _smsConfigured,
                            remindersCount: pendingReminders.length,
                            onOpenSms: () => _openSms(),
                            onOpenReminders: _openReminders,
                            onOpenCategories: _openCategories,
                            onOpenSpaces: _showSpaces,
                            onLogout: _logout,
                          ),
                        ],
                      ),
          ),
        ],
      ),
    );
  }
}

/* ================================== Tabs ================================== */

class HomeTab extends StatelessWidget {
  final Space space;
  final String userName;
  final List<TaskItem> tasks;
  final List<Project> projects;
  final List<Reminder> reminders;
  final List<Contact> contacts;
  final bool refreshing;
  final int pendingCount;
  final Future<void> Function() onRefresh;
  final VoidCallback onAddTask;
  final VoidCallback onAddReminder;
  final VoidCallback onAddContact;
  final VoidCallback onOpenSms;
  final VoidCallback onOpenReminders;
  final void Function(Reminder) onEditReminder;
  final void Function(Reminder) onToggleReminder;
  final void Function(Reminder) onDeleteReminder;
  final void Function(TaskItem) onEditTask;
  final void Function(TaskItem) onToggleTask;
  final void Function(int) onGoTab;

  const HomeTab({
    super.key,
    required this.space,
    required this.userName,
    required this.tasks,
    required this.projects,
    required this.reminders,
    required this.contacts,
    required this.refreshing,
    required this.pendingCount,
    required this.onRefresh,
    required this.onAddTask,
    required this.onAddReminder,
    required this.onAddContact,
    required this.onOpenSms,
    required this.onOpenReminders,
    required this.onEditReminder,
    required this.onToggleReminder,
    required this.onDeleteReminder,
    required this.onEditTask,
    required this.onToggleTask,
    required this.onGoTab,
  });

  @override
  Widget build(BuildContext context) {
    final now = DateTime.now();
    final today = todayIso();
    final pendingTasks = tasks.where((t) => !t.completed && t.status != 'cancelled').toList();
    final activeProjects = projects.where((p) => p.status == 'active' || p.status == 'planned').toList();
    final upcomingReminders = reminders.where((r) => !r.done && r.remindAt.isAfter(now)).take(4).toList();
    final dueToday = pendingTasks.where((t) => t.dueDate != null && t.dueDate!.compareTo(today) <= 0).toList()
      ..sort((a, b) => (a.dueDate ?? '').compareTo(b.dueDate ?? ''));
    final firstName = userName.trim().isEmpty ? '' : userName.trim().split(RegExp(r'\s+')).first;
    return RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 6, 16, 110),
        children: [
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [kPrimary, kPrimaryDark], begin: Alignment.topRight, end: Alignment.bottomLeft),
              borderRadius: BorderRadius.circular(24),
              boxShadow: [BoxShadow(color: kPrimary.withValues(alpha: 0.25), blurRadius: 20, offset: const Offset(0, 8))],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('سلام${firstName.isNotEmpty ? '، $firstName' : ''} 👋', style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w700, height: 1.5)),
                const SizedBox(height: 3),
                Text('${weekdayName(now)}، ${formatJalali(now)}', style: TextStyle(color: Colors.white.withValues(alpha: 0.86), fontSize: 12.5, height: 1.7)),
                const SizedBox(height: 15),
                Row(
                  children: [
                    Expanded(child: _StatBox(label: 'کار باز', value: faDigits(pendingTasks.length), icon: Icons.task_alt_rounded)),
                    const SizedBox(width: 8),
                    Expanded(child: _StatBox(label: 'پروژه فعال', value: faDigits(activeProjects.length), icon: Icons.folder_open_rounded)),
                    const SizedBox(width: 8),
                    Expanded(child: _StatBox(label: 'یادآور پیش‌رو', value: faDigits(pendingCount), icon: Icons.alarm_on_rounded)),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(child: _QuickAction(icon: Icons.add_task_rounded, label: 'کار جدید', color: kPrimary, onTap: onAddTask)),
              const SizedBox(width: 8),
              Expanded(child: _QuickAction(icon: Icons.add_alarm_rounded, label: 'یادآور', color: const Color(0xFFD97706), onTap: onAddReminder)),
              const SizedBox(width: 8),
              Expanded(child: _QuickAction(icon: Icons.person_add_alt_1_rounded, label: 'مخاطب', color: const Color(0xFF2563EB), onTap: onAddContact)),
              const SizedBox(width: 8),
              Expanded(child: _QuickAction(icon: Icons.sms_rounded, label: 'پیامک', color: const Color(0xFF7C3AED), onTap: onOpenSms)),
            ],
          ),
          SectionTitle(title: 'یادآورهای نزدیک', subtitle: upcomingReminders.isEmpty ? null : '${faDigits(upcomingReminders.length)} یادآور پیش‌رو', actionLabel: 'همه', onAction: onOpenReminders),
          if (upcomingReminders.isEmpty)
            AppCard(
              onTap: onAddReminder,
              child: const Row(
                children: [
                  Icon(Icons.alarm_add_rounded, color: Color(0xFFD97706)),
                  SizedBox(width: 10),
                  Expanded(child: Text('یادآوری ندارید. یک یادآور بسازید تا سر وقت به شما اطلاع بدهد.', style: TextStyle(fontSize: 12.5, color: kMuted, height: 1.7))),
                  Icon(Icons.add_circle_outline_rounded, color: kPrimary),
                ],
              ),
            )
          else
            ...upcomingReminders.map((r) => Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: ReminderTile(reminder: r, space: space, onTap: () => onEditReminder(r), onToggle: () => onToggleReminder(r), onDelete: () => onDeleteReminder(r)),
                )),
          SectionTitle(title: 'کارهای امروز و عقب‌افتاده', subtitle: dueToday.isEmpty ? null : '${faDigits(dueToday.length)} کار نیاز به توجه دارد', actionLabel: 'همه کارها', onAction: () => onGoTab(1)),
          if (dueToday.isEmpty)
            AppCard(
              child: Row(
                children: [
                  const Icon(Icons.check_circle_outline_rounded, color: kPrimary),
                  const SizedBox(width: 10),
                  Expanded(child: Text(pendingTasks.isEmpty ? 'کار بازی ندارید. یک کار جدید بسازید.' : 'برای امروز کار سررسیدشده‌ای ندارید. کارهای بعدی را در بخش کارها ببینید.', style: const TextStyle(fontSize: 12.5, color: kMuted, height: 1.7))),
                ],
              ),
            )
          else
            ...dueToday.take(5).map((t) => Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: TaskTile(task: t, onTap: () => onEditTask(t), onToggleDone: () => onToggleTask(t)),
                )),
          SectionTitle(title: 'پروژه‌های فعال', actionLabel: 'همه پروژه‌ها', onAction: () => onGoTab(2)),
          if (activeProjects.isEmpty)
            AppCard(
              onTap: () => onGoTab(2),
              child: const Row(
                children: [
                  Icon(Icons.folder_special_outlined, color: Color(0xFF7C3AED)),
                  SizedBox(width: 10),
                  Expanded(child: Text('هنوز پروژه فعالی ندارید. پروژه بسازید و کارها را زیر آن جمع کنید.', style: TextStyle(fontSize: 12.5, color: kMuted, height: 1.7))),
                  Icon(Icons.chevron_left_rounded, color: kMuted),
                ],
              ),
            )
          else
            ...activeProjects.take(3).map((p) => Padding(padding: const EdgeInsets.only(bottom: 8), child: _ProjectMiniCard(project: p, onTap: () => onGoTab(2)))),
        ],
      ),
    );
  }
}

class _StatBox extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  const _StatBox({required this.label, required this.value, required this.icon});
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.14), borderRadius: BorderRadius.circular(14)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: Colors.white.withValues(alpha: 0.9), size: 17),
          const SizedBox(height: 5),
          Text(value, style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w700, height: 1.2)),
          Text(label, style: TextStyle(color: Colors.white.withValues(alpha: 0.84), fontSize: 10.5)),
        ],
      ),
    );
  }
}

class _QuickAction extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback onTap;
  const _QuickAction({required this.icon, required this.label, required this.color, required this.onTap});
  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 11, horizontal: 4),
          decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: kLine)),
          child: Column(
            children: [
              Container(padding: const EdgeInsets.all(7), decoration: BoxDecoration(color: color.withValues(alpha: 0.11), shape: BoxShape.circle), child: Icon(icon, color: color, size: 19)),
              const SizedBox(height: 5),
              Text(label, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: kInk)),
            ],
          ),
        ),
      ),
    );
  }
}

class _ProjectMiniCard extends StatelessWidget {
  final Project project;
  final VoidCallback onTap;
  const _ProjectMiniCard({required this.project, required this.onTap});
  @override
  Widget build(BuildContext context) {
    final progress = project.taskTotal == 0 ? 0.0 : project.taskDone / project.taskTotal;
    final color = parseHexColor(project.categoryColor, fallback: const Color(0xFF7C3AED));
    return AppCard(
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(width: 10, height: 10, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
              const SizedBox(width: 8),
              Expanded(child: Text(project.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14, color: kInk))),
              StatusPill(label: statusLabel('project', project.status), color: statusColor(project.status), small: true),
            ],
          ),
          const SizedBox(height: 10),
          ClipRRect(borderRadius: BorderRadius.circular(99), child: LinearProgressIndicator(value: progress, minHeight: 6, backgroundColor: const Color(0xFFEDF2EF), color: color)),
          const SizedBox(height: 6),
          Text('${faDigits(project.taskDone)} از ${faDigits(project.taskTotal)} کار انجام شده', style: const TextStyle(fontSize: 11.5, color: kMuted)),
        ],
      ),
    );
  }
}

/* -------------------------------- Contacts -------------------------------- */

String _norm(String value) {
  return enDigits(value)
      .toLowerCase()
      .replaceAll('ي', 'ی')
      .replaceAll('ك', 'ک')
      .replaceAll('ى', 'ی')
      .replaceAll(RegExp(r'[\u064B-\u065F\u200c]'), '')
      .trim();
}

class ContactsTab extends StatefulWidget {
  final List<Contact> contacts;
  final VoidCallback onAdd;
  final void Function(Contact) onEdit;
  final void Function(Contact) onSms;
  const ContactsTab({super.key, required this.contacts, required this.onAdd, required this.onEdit, required this.onSms});
  @override
  State<ContactsTab> createState() => _ContactsTabState();
}

class _ContactsTabState extends State<ContactsTab> {
  final _search = TextEditingController();

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final q = _norm(_search.text);
    final shown = widget.contacts.where((c) {
      if (q.isEmpty) return true;
      return _norm([c.name, c.phone, c.companyRole, c.notes, c.tags.join(' ')].join(' ')).contains(q);
    }).toList();
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
          child: Row(
            children: [
              Expanded(child: Text('${faDigits(shown.length)} مخاطب', style: const TextStyle(fontSize: 12.5, color: kMuted))),
              TextButton.icon(onPressed: widget.onAdd, icon: const Icon(Icons.person_add_alt_1_rounded, size: 17), label: const Text('مخاطب جدید')),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
          child: TextField(
            controller: _search,
            onChanged: (_) => setState(() {}),
            decoration: appInputDecoration('جست‌وجوی مخاطب', hint: 'نام، شماره، شرکت یا برچسب', prefixIcon: const Icon(Icons.search_rounded, color: kMuted), suffixIcon: _search.text.isEmpty ? null : IconButton(onPressed: () => setState(_search.clear), icon: const Icon(Icons.close_rounded, size: 18))),
          ),
        ),
        Expanded(
          child: shown.isEmpty
              ? ListView(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 110),
                  children: [
                    EmptyState(
                      icon: Icons.person_search_rounded,
                      title: q.isEmpty ? 'هنوز مخاطبی ندارید' : 'مخاطبی پیدا نشد',
                      text: q.isEmpty ? 'مخاطب جدید بسازید یا او را از مخاطبین گوشی‌تان اضافه کنید.' : 'عبارت دیگری را جست‌وجو کنید.',
                      buttonLabel: q.isEmpty ? 'مخاطب جدید' : null,
                      onPressed: widget.onAdd,
                    ),
                  ],
                )
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(16, 2, 16, 110),
                  itemCount: shown.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 8),
                  itemBuilder: (context, index) {
                    final c = shown[index];
                    return AppCard(
                      onTap: () => widget.onEdit(c),
                      padding: const EdgeInsets.fromLTRB(12, 11, 8, 11),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          CircleAvatar(radius: 21, backgroundColor: kSoftGreen, foregroundColor: kPrimary, child: Text(c.name.trim().isEmpty ? '؟' : c.name.trim().characters.first, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16))),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(c.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14.5, color: kInk)),
                                if (c.phone.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 2), child: Text(faDigits(c.phone), textDirection: TextDirection.ltr, textAlign: TextAlign.right, style: const TextStyle(fontSize: 12.5, color: kMuted))),
                                if (c.companyRole.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 2), child: Text(c.companyRole, style: const TextStyle(fontSize: 12, color: kMuted))),
                                if (c.tags.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Wrap(spacing: 5, runSpacing: 5, children: c.tags.map((t) => TagPill(t)).toList())),
                              ],
                            ),
                          ),
                          IconButton(onPressed: c.phone.isEmpty ? null : () => widget.onSms(c), tooltip: 'ارسال پیامک', icon: Icon(Icons.sms_outlined, color: c.phone.isEmpty ? const Color(0xFFCBD5D1) : const Color(0xFF7C3AED), size: 21)),
                        ],
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}

/* --------------------------------- Tasks ---------------------------------- */

class TasksTab extends StatefulWidget {
  final List<TaskItem> tasks;
  final List<Project> projects;
  final List<Category> categories;
  final VoidCallback onAdd;
  final void Function(TaskItem) onEdit;
  final void Function(TaskItem) onToggle;
  final VoidCallback onAddProject;
  final VoidCallback onAddCategory;
  const TasksTab({super.key, required this.tasks, required this.projects, required this.categories, required this.onAdd, required this.onEdit, required this.onToggle, required this.onAddProject, required this.onAddCategory});
  @override
  State<TasksTab> createState() => _TasksTabState();
}

class _TasksTabState extends State<TasksTab> {
  String _status = 'open';
  int? _projectId;
  int? _categoryId;
  String? _tag;
  final _search = TextEditingController();

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  int get _activeFilters => (_projectId != null ? 1 : 0) + (_categoryId != null ? 1 : 0) + (_tag != null ? 1 : 0);

  List<String> get _allTags {
    final tags = <String>[];
    for (final t in widget.tasks) {
      for (final tag in t.tags) {
        if (!tags.contains(tag)) tags.add(tag);
      }
    }
    return tags;
  }

  List<TaskItem> _filtered() {
    final q = _norm(_search.text);
    return widget.tasks.where((t) {
      if (_status == 'open' && (t.completed || t.status == 'cancelled')) return false;
      if (_status == 'done' && !t.completed) return false;
      if (_status != 'all' && _status != 'open' && _status != 'done' && t.status != _status) return false;
      if (_projectId != null && t.projectId != _projectId) return false;
      if (_categoryId != null && t.categoryId != _categoryId) return false;
      if (_tag != null && !t.tags.any((tag) => tag.toLowerCase() == _tag!.toLowerCase())) return false;
      if (q.isNotEmpty && !_norm([t.title, t.assignee, t.contactName ?? '', t.projectName ?? '', t.categoryName ?? '', t.tags.join(' ')].join(' ')).contains(q)) return false;
      return true;
    }).toList();
  }

  Future<void> _openFilters() async {
    var projectId = _projectId;
    var categoryId = _categoryId;
    var tag = _tag;
    final result = await showModalBottomSheet<bool>(
      context: context,
      useSafeArea: true,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Container(
          decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadius.vertical(top: Radius.circular(26))),
          padding: const EdgeInsets.fromLTRB(18, 12, 18, 24),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SheetHeader(title: 'فیلتر کارها', subtitle: 'کارها را بر اساس پروژه، دسته‌بندی یا برچسب محدود کنید.'),
                DropdownButtonFormField<int?>(
                  initialValue: widget.projects.any((p) => p.id == projectId) ? projectId : null,
                  isExpanded: true,
                  decoration: appInputDecoration('پروژه', prefixIcon: const Icon(Icons.folder_outlined)),
                  items: [
                    const DropdownMenuItem<int?>(value: null, child: Text('همه پروژه‌ها')),
                    ...widget.projects.map((p) => DropdownMenuItem<int?>(value: p.id, child: Text(p.name, overflow: TextOverflow.ellipsis))),
                  ],
                  onChanged: (v) => setSheet(() => projectId = v),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<int?>(
                  initialValue: widget.categories.where((c) => c.kind == 'task').any((c) => c.id == categoryId) ? categoryId : null,
                  isExpanded: true,
                  decoration: appInputDecoration('دسته‌بندی', prefixIcon: const Icon(Icons.label_outline_rounded)),
                  items: [
                    const DropdownMenuItem<int?>(value: null, child: Text('همه دسته‌بندی‌ها')),
                    ...widget.categories.where((c) => c.kind == 'task').map((c) => DropdownMenuItem<int?>(value: c.id, child: Text(c.name, overflow: TextOverflow.ellipsis))),
                  ],
                  onChanged: (v) => setSheet(() => categoryId = v),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String?>(
                  initialValue: _allTags.contains(tag) ? tag : null,
                  isExpanded: true,
                  decoration: appInputDecoration('برچسب', prefixIcon: const Icon(Icons.sell_outlined)),
                  items: [
                    const DropdownMenuItem<String?>(value: null, child: Text('همه برچسب‌ها')),
                    ..._allTags.map((t) => DropdownMenuItem<String?>(value: t, child: Text('#$t'))),
                  ],
                  onChanged: (v) => setSheet(() => tag = v),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () {
                          setSheet(() {
                            projectId = null;
                            categoryId = null;
                            tag = null;
                          });
                        },
                        style: OutlinedButton.styleFrom(minimumSize: const Size(0, 48), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
                        child: const Text('پاک کردن فیلترها'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: FilledButton(
                        onPressed: () {
                          setState(() {
                            _projectId = projectId;
                            _categoryId = categoryId;
                            _tag = tag;
                          });
                          Navigator.pop(ctx, true);
                        },
                        style: FilledButton.styleFrom(minimumSize: const Size(0, 48), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
                        child: const Text('اعمال فیلتر'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
    if (result != true && mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final shown = _filtered();
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
          child: TextField(
            controller: _search,
            onChanged: (_) => setState(() {}),
            decoration: appInputDecoration('جست‌وجوی کار', hint: 'عنوان، پروژه، مسئول یا برچسب', prefixIcon: const Icon(Icons.search_rounded, color: kMuted), suffixIcon: _search.text.isEmpty ? null : IconButton(onPressed: () => setState(_search.clear), icon: const Icon(Icons.close_rounded, size: 18))),
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: ChoiceChipBar(
            selected: _status,
            onSelected: (v) => setState(() => _status = v),
            options: const [
              (value: 'open', label: 'باز'),
              (value: 'all', label: 'همه'),
              (value: 'todo', label: 'برای انجام'),
              (value: 'in_progress', label: 'در حال انجام'),
              (value: 'waiting', label: 'در انتظار'),
              (value: 'done', label: 'انجام‌شده'),
              (value: 'cancelled', label: 'لغو شده'),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 6),
          child: Row(
            children: [
              Expanded(child: Text('${faDigits(shown.length)} کار', style: const TextStyle(fontSize: 12.5, color: kMuted))),
              if (_activeFilters > 0)
                TextButton(onPressed: () => setState(() {
                  _projectId = null;
                  _categoryId = null;
                  _tag = null;
                }), child: const Text('حذف فیلترها')),
              TextButton.icon(
                onPressed: _openFilters,
                icon: Badge(label: _activeFilters > 0 ? Text(faDigits(_activeFilters)) : null, isLabelVisible: _activeFilters > 0, child: const Icon(Icons.tune_rounded, size: 18)),
                label: const Text('فیلتر'),
              ),
            ],
          ),
        ),
        Expanded(
          child: shown.isEmpty
              ? ListView(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 110),
                  children: [
                    EmptyState(
                      icon: Icons.task_alt_rounded,
                      title: _status == 'open' && _activeFilters == 0 ? 'کار بازی ندارید' : 'کاری با این فیلترها پیدا نشد',
                      text: 'کار جدید بسازید، وضعیت و دسته‌بندی و پروژه و برچسب بگذارید و در صورت نیاز پیامک تغییر وضعیت را فعال کنید.',
                      buttonLabel: 'کار جدید',
                      onPressed: widget.onAdd,
                    ),
                  ],
                )
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(16, 2, 16, 110),
                  itemCount: shown.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 8),
                  itemBuilder: (context, index) {
                    final task = shown[index];
                    return TaskTile(task: task, onTap: () => widget.onEdit(task), onToggleDone: () => widget.onToggle(task));
                  },
                ),
        ),
      ],
    );
  }
}

/* -------------------------------- Projects -------------------------------- */

class ProjectsTab extends StatefulWidget {
  final List<Project> projects;
  final List<TaskItem> tasks;
  final VoidCallback onAdd;
  final void Function(Project) onEdit;
  const ProjectsTab({super.key, required this.projects, required this.tasks, required this.onAdd, required this.onEdit});
  @override
  State<ProjectsTab> createState() => _ProjectsTabState();
}

class _ProjectsTabState extends State<ProjectsTab> {
  String _status = 'all';
  final _search = TextEditingController();

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final q = _norm(_search.text);
    final shown = widget.projects.where((p) {
      if (_status == 'open' && p.status == 'done') return false;
      if (_status != 'all' && _status != 'open' && p.status != _status) return false;
      if (q.isNotEmpty && !_norm([p.name, p.description, p.categoryName ?? '', p.tags.join(' '), p.contactName ?? ''].join(' ')).contains(q)) return false;
      return true;
    }).toList();
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
          child: TextField(
            controller: _search,
            onChanged: (_) => setState(() {}),
            decoration: appInputDecoration('جست‌وجوی پروژه', hint: 'نام، توضیحات یا برچسب', prefixIcon: const Icon(Icons.search_rounded, color: kMuted), suffixIcon: _search.text.isEmpty ? null : IconButton(onPressed: () => setState(_search.clear), icon: const Icon(Icons.close_rounded, size: 18))),
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: ChoiceChipBar(
            selected: _status,
            onSelected: (v) => setState(() => _status = v),
            options: const [
              (value: 'all', label: 'همه'),
              (value: 'open', label: 'باز'),
              (value: 'planned', label: 'برنامه‌ریزی‌شده'),
              (value: 'active', label: 'فعال'),
              (value: 'on_hold', label: 'متوقف‌شده'),
              (value: 'done', label: 'تمام‌شده'),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 9, 16, 6),
          child: Align(alignment: Alignment.centerRight, child: Text('${faDigits(shown.length)} پروژه', style: const TextStyle(fontSize: 12.5, color: kMuted))),
        ),
        Expanded(
          child: shown.isEmpty
              ? ListView(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 110),
                  children: [
                    EmptyState(
                      icon: Icons.folder_special_rounded,
                      title: widget.projects.isEmpty ? 'هنوز پروژه‌ای ندارید' : 'پروژه‌ای پیدا نشد',
                      text: 'پروژه بسازید، دسته‌بندی و برچسب بگذارید و کارها را به آن وصل کنید تا پیشرفت را یک‌جا ببینید.',
                      buttonLabel: 'پروژه جدید',
                      onPressed: widget.onAdd,
                    ),
                  ],
                )
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(16, 2, 16, 110),
                  itemCount: shown.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 9),
                  itemBuilder: (context, index) {
                    final p = shown[index];
                    final progress = p.taskTotal == 0 ? 0.0 : p.taskDone / p.taskTotal;
                    final color = parseHexColor(p.categoryColor, fallback: const Color(0xFF7C3AED));
                    return AppCard(
                      onTap: () => widget.onEdit(p),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.all(8),
                                decoration: BoxDecoration(color: color.withValues(alpha: 0.11), borderRadius: BorderRadius.circular(11)),
                                child: Icon(Icons.folder_rounded, color: color, size: 20),
                              ),
                              const SizedBox(width: 9),
                              Expanded(child: Text(p.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15, color: kInk, height: 1.5))),
                              StatusPill(label: statusLabel('project', p.status), color: statusColor(p.status), small: true),
                            ],
                          ),
                          if (p.description.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 8), child: Text(p.description, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12.5, color: kMuted, height: 1.7))),
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 8,
                            runSpacing: 5,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              if (p.categoryName != null) Row(mainAxisSize: MainAxisSize.min, children: [Container(width: 8, height: 8, decoration: BoxDecoration(color: color, shape: BoxShape.circle)), const SizedBox(width: 4), Text(p.categoryName!, style: const TextStyle(fontSize: 11.5, color: kMuted))]),
                              if (p.dueDate != null) Row(mainAxisSize: MainAxisSize.min, children: [const Icon(Icons.event_outlined, size: 13, color: kMuted), const SizedBox(width: 3), Text(dueLabel(p.dueDate), style: const TextStyle(fontSize: 11.5, color: kMuted))]),
                              if (p.contactName != null) Row(mainAxisSize: MainAxisSize.min, children: [const Icon(Icons.person_outline_rounded, size: 13, color: kMuted), const SizedBox(width: 3), Text(p.contactName!, style: const TextStyle(fontSize: 11.5, color: kMuted))]),
                            ],
                          ),
                          if (p.tags.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 7), child: Wrap(spacing: 5, runSpacing: 5, children: p.tags.map((t) => TagPill(t)).toList())),
                          const SizedBox(height: 12),
                          ClipRRect(borderRadius: BorderRadius.circular(99), child: LinearProgressIndicator(value: progress, minHeight: 7, backgroundColor: const Color(0xFFEDF2EF), color: color)),
                          const SizedBox(height: 6),
                          Text(p.taskTotal == 0 ? 'هنوز کاری به این پروژه وصل نشده است' : '${faDigits(p.taskDone)} از ${faDigits(p.taskTotal)} کار انجام شده (${faDigits((progress * 100).round())}٪)', style: const TextStyle(fontSize: 11.5, color: kMuted)),
                        ],
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}

/* ---------------------------------- More ---------------------------------- */

class MoreTab extends StatelessWidget {
  final String userName;
  final String userEmail;
  final Space space;
  final String serverUrl;
  final int smsCount;
  final int scheduledSmsCount;
  final bool smsConfigured;
  final int remindersCount;
  final VoidCallback onOpenSms;
  final VoidCallback onOpenReminders;
  final VoidCallback onOpenCategories;
  final VoidCallback onOpenSpaces;
  final VoidCallback onLogout;

  const MoreTab({
    super.key,
    required this.userName,
    required this.userEmail,
    required this.space,
    required this.serverUrl,
    required this.smsCount,
    required this.scheduledSmsCount,
    required this.smsConfigured,
    required this.remindersCount,
    required this.onOpenSms,
    required this.onOpenReminders,
    required this.onOpenCategories,
    required this.onOpenSpaces,
    required this.onLogout,
  });

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 6, 16, 110),
      children: [
        AppCard(
          child: Row(
            children: [
              CircleAvatar(radius: 24, backgroundColor: kSoftGreen, foregroundColor: kPrimary, child: Text(userName.trim().isEmpty ? '؟' : userName.trim().characters.first, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 19))),
              const SizedBox(width: 11),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(userName.isEmpty ? 'کاربر دفترچه' : userName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15, color: kInk)),
                    Text(userEmail, textDirection: TextDirection.ltr, textAlign: TextAlign.right, style: const TextStyle(fontSize: 11.5, color: kMuted)),
                    const SizedBox(height: 4),
                    StatusPill(label: space.type == 'team' ? 'فضای تیمی • ${space.name}' : 'فضای شخصی', color: space.type == 'team' ? const Color(0xFF2563EB) : kPrimary, small: true),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        const Padding(padding: EdgeInsets.only(right: 4, bottom: 7), child: Text('بخش‌ها', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: kMuted))),
        AppCard(
          padding: EdgeInsets.zero,
          child: Column(
            children: [
              _MoreTile(icon: Icons.sms_rounded, color: const Color(0xFF7C3AED), title: 'پیامک‌ها', subtitle: smsConfigured ? '${faDigits(scheduledSmsCount)} زمان‌بندی‌شده از ${faDigits(smsCount)} پیامک • سرویس فعال' : '${faDigits(scheduledSmsCount)} زمان‌بندی‌شده • سرویس پیامک سرور تنظیم نشده', onTap: onOpenSms),
              const Divider(height: 1, indent: 58),
              _MoreTile(icon: Icons.alarm_rounded, color: const Color(0xFFD97706), title: 'یادآورها', subtitle: '${faDigits(remindersCount)} یادآور پیش‌رو', onTap: onOpenReminders),
              const Divider(height: 1, indent: 58),
              _MoreTile(icon: Icons.label_rounded, color: const Color(0xFF0891B2), title: 'دسته‌بندی‌ها', subtitle: 'دسته‌بندی کارها و پروژه‌ها', onTap: onOpenCategories),
            ],
          ),
        ),
        const SizedBox(height: 14),
        const Padding(padding: EdgeInsets.only(right: 4, bottom: 7), child: Text('حساب و فضا', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: kMuted))),
        AppCard(
          padding: EdgeInsets.zero,
          child: Column(
            children: [
              _MoreTile(icon: Icons.groups_rounded, color: const Color(0xFF2563EB), title: 'فضاها و تیم‌ها', subtitle: 'تغییر بین فضای شخصی و تیم‌ها', onTap: onOpenSpaces),
              const Divider(height: 1, indent: 58),
              _MoreTile(icon: Icons.dns_rounded, color: kMuted, title: 'سرور متصل', subtitle: serverUrl, onTap: null),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(color: kSoftGreen, borderRadius: BorderRadius.circular(14)),
          child: const Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.notifications_active_rounded, color: kPrimary, size: 19),
              SizedBox(width: 8),
              Expanded(child: Text('یادآورهای شخصی و تیمی از طریق نوتیفیکیشن گوشی اطلاع داده می‌شوند. اگر تیم هستید، هر عضو با باز کردن یا همگام‌سازی اپ، یادآورهای تیمی را روی گوشی خود می‌گیرد.', style: TextStyle(fontSize: 11.5, color: kPrimaryDark, height: 1.7))),
            ],
          ),
        ),
        const SizedBox(height: 14),
        OutlinedButton.icon(
          onPressed: onLogout,
          icon: const Icon(Icons.logout_rounded, size: 19),
          label: const Text('خروج از حساب'),
          style: OutlinedButton.styleFrom(minimumSize: const Size(double.infinity, 50), foregroundColor: kDanger, side: const BorderSide(color: Color(0xFFF1C4C4)), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
        ),
        const SizedBox(height: 12),
        const Center(child: Text('دفترچه • نسخه ۱.۱ • ساخته‌شده برای گوشی', style: TextStyle(fontSize: 11, color: kMuted))),
      ],
    );
  }
}

class _MoreTile extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String title;
  final String subtitle;
  final VoidCallback? onTap;
  const _MoreTile({required this.icon, required this.color, required this.title, required this.subtitle, this.onTap});
  @override
  Widget build(BuildContext context) {
    return ListTile(
      onTap: onTap,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 3),
      leading: Container(width: 36, height: 36, decoration: BoxDecoration(color: color.withValues(alpha: 0.11), borderRadius: BorderRadius.circular(11)), child: Icon(icon, color: color, size: 20)),
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5, color: kInk)),
      subtitle: Text(subtitle, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 11.5, color: kMuted, height: 1.5)),
      trailing: onTap == null ? null : const Icon(Icons.chevron_left_rounded, color: Color(0xFFB7C5BF)),
    );
  }
}
