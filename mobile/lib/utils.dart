import 'package:material_ui/material_ui.dart';

const List<String> jMonthNames = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
];

const List<String> jWeekDays = ['شنبه', 'یک‌شنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه'];

String faDigits(Object? value) {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  return (value ?? '').toString().replaceAllMapped(RegExp(r'\d'), (m) => fa[int.parse(m.group(0)!)]);
}

String enDigits(String value) {
  return value
      .replaceAllMapped(RegExp('[۰-۹]'), (m) => '${'۰۱۲۳۴۵۶۷۸۹'.indexOf(m.group(0)!)}')
      .replaceAllMapped(RegExp('[٠-٩]'), (m) => '${'٠١٢٣٤٥٦٧٨٩'.indexOf(m.group(0)!)}');
}

String toLatinDigits(String value) => enDigits(value);

String singleLine(Object? value) => (value ?? '').toString().replaceAll(RegExp(r'\s+'), ' ').trim();

String two(int n) => n.toString().padLeft(2, '0');

/* ----------------------------- Jalali calendar ---------------------------- */

List<int> toJalali(int gy, int gm, int gd) {
  const gDaysInMonth = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  int jy = gy <= 1600 ? 0 : 979;
  gy -= gy <= 1600 ? 621 : 1600;
  final gy2 = gm > 2 ? gy + 1 : gy;
  int days = 365 * gy + ((gy2 + 3) ~/ 4) - ((gy2 + 99) ~/ 100) + ((gy2 + 399) ~/ 400) - 80 + gd + gDaysInMonth[gm - 1];
  jy += 33 * (days ~/ 12053);
  days %= 12053;
  jy += 4 * (days ~/ 1461);
  days %= 1461;
  if (days > 365) {
    jy += (days - 1) ~/ 365;
    days = (days - 1) % 365;
  }
  int jm;
  int jd;
  if (days < 186) {
    jm = 1 + days ~/ 31;
    jd = 1 + days % 31;
  } else {
    days -= 186;
    jm = 7 + days ~/ 30;
    jd = 1 + days % 30;
  }
  return [jy, jm, jd];
}

List<int> toGregorian(int jy, int jm, int jd) {
  int gy = jy + 1595;
  int days = -355668 + 365 * gy + (gy ~/ 33) * 8 + ((gy % 33) + 3) ~/ 4 + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  gy = 400 * (days ~/ 146097);
  days %= 146097;
  if (days > 36524) {
    days -= 1;
    gy += 100 * (days ~/ 36524);
    days %= 36524;
    if (days >= 365) days += 1;
  }
  gy += 4 * (days ~/ 1461);
  days %= 1461;
  if (days > 365) {
    gy += (days - 1) ~/ 365;
    days = (days - 1) % 365;
  }
  int gd = days + 1;
  const leap = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const normal = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  final isLeap = (gy % 4 == 0 && gy % 100 != 0) || gy % 400 == 0;
  final months = isLeap ? leap : normal;
  int gm = 1;
  while (gm <= 12 && gd > months[gm]) {
    gd -= months[gm];
    gm += 1;
  }
  return [gy, gm, gd];
}

int jalaliMonthLength(int jy, int jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  final g = toGregorian(jy, 12, 30);
  final back = toJalali(g[0], g[1], g[2]);
  return back[0] == jy && back[1] == 12 && back[2] == 30 ? 30 : 29;
}

String formatJalali(DateTime date, {bool withTime = false}) {
  final j = toJalali(date.year, date.month, date.day);
  final base = '${faDigits(j[2])} ${jMonthNames[j[1] - 1]} ${faDigits(j[0])}';
  if (!withTime) return base;
  return '$base، ساعت ${faDigits(two(date.hour))}:${faDigits(two(date.minute))}';
}

String formatJalaliShort(DateTime date) {
  final j = toJalali(date.year, date.month, date.day);
  return '${faDigits(j[0])}/${faDigits(two(j[1]))}/${faDigits(two(j[2]))}';
}

String weekdayName(DateTime date) {
  // Saturday = 0
  return jWeekDays[(date.weekday + 1) % 7];
}

String isoDate(DateTime date) => '${date.year.toString().padLeft(4, '0')}-${two(date.month)}-${two(date.day)}';

String todayIso() => isoDate(DateTime.now());

DateTime? parseIsoDate(String? value) {
  if (value == null || !RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(value)) return null;
  final p = value.split('-').map(int.parse).toList();
  return DateTime(p[0], p[1], p[2]);
}

String dueLabel(String? iso) {
  final date = parseIsoDate(iso);
  if (date == null) return '';
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final diff = date.difference(today).inDays;
  final base = formatJalali(date);
  if (diff == 0) return 'امروز، $base';
  if (diff == 1) return 'فردا، $base';
  if (diff == -1) return 'دیروز، $base';
  if (diff < 0) return '${faDigits(-diff)} روز گذشته، $base';
  return base;
}

String formatIsoDateTime(String? iso) {
  if (iso == null || iso.isEmpty) return '';
  final parsed = DateTime.tryParse(iso);
  if (parsed == null) return '';
  return formatJalali(parsed.toLocal(), withTime: true);
}

String relativeTimeLabel(DateTime dateTime) {
  final now = DateTime.now();
  final diff = dateTime.difference(now);
  if (diff.isNegative) {
    final past = -diff;
    if (past.inMinutes < 1) return 'همین حالا';
    if (past.inMinutes < 60) return '${faDigits(past.inMinutes)} دقیقه پیش';
    if (past.inHours < 24) return '${faDigits(past.inHours)} ساعت پیش';
    return formatJalali(dateTime, withTime: true);
  }
  if (diff.inMinutes < 1) return 'تا کمتر از یک دقیقه دیگر';
  if (diff.inMinutes < 60) return '${faDigits(diff.inMinutes)} دقیقه دیگر';
  if (diff.inHours < 24) return '${faDigits(diff.inHours)} ساعت دیگر';
  return formatJalali(dateTime, withTime: true);
}

String statusLabel(String kind, String status) {
  if (kind == 'project') return projectStatusLabels[status] ?? status;
  return taskStatusLabels[status] ?? status;
}

Color statusColor(String status) {
  switch (status) {
    case 'todo':
      return const Color(0xFF64748B);
    case 'in_progress':
    case 'active':
      return const Color(0xFF2563EB);
    case 'waiting':
    case 'on_hold':
      return const Color(0xFFD97706);
    case 'planned':
      return const Color(0xFF7C3AED);
    case 'done':
      return const Color(0xFF167A63);
    case 'cancelled':
      return const Color(0xFF8B8F98);
    default:
      return const Color(0xFF64748B);
  }
}

String statusIcon(String status) {
  switch (status) {
    case 'done':
      return 'done';
    case 'in_progress':
    case 'active':
      return 'progress';
    case 'waiting':
    case 'on_hold':
      return 'waiting';
    default:
      return 'todo';
  }
}

const Map<String, String> taskStatusLabels = {
  'todo': 'برای انجام',
  'in_progress': 'در حال انجام',
  'waiting': 'در انتظار',
  'done': 'انجام‌شده',
  'cancelled': 'لغو شده',
};

const Map<String, String> projectStatusLabels = {
  'planned': 'برنامه‌ریزی‌شده',
  'active': 'فعال',
  'on_hold': 'متوقف‌شده',
  'done': 'تمام‌شده',
};

const Map<String, String> smsStatusLabels = {
  'scheduled': 'زمان‌بندی‌شده',
  'sent': 'ارسال‌شده',
  'failed': 'ناموفق',
  'canceled': 'لغوشده',
};

const Map<String, String> reminderKindLabels = {'manual': 'دستی', 'task_status': 'تغییر وضعیت کار'};

Color parseHexColor(String? value, {Color fallback = const Color(0xFF167A63)}) {
  if (value == null) return fallback;
  final hex = value.replaceAll('#', '');
  final parsed = int.tryParse(hex, radix: 16);
  if (parsed == null || hex.length != 6) return fallback;
  return Color(0xFF000000 | parsed);
}

List<String> parseTagInput(String raw) {
  final out = <String>[];
  final seen = <String>{};
  for (final part in raw.split(RegExp('[,،\\n]'))) {
    final tag = part.replaceAll(RegExp(r'^#+'), '').trim();
    if (tag.isEmpty || tag.length > 30) continue;
    final key = tag.toLowerCase();
    if (seen.add(key)) out.add(tag);
    if (out.length >= 12) break;
  }
  return out;
}

class JalaliDate {
  final int year;
  final int month;
  final int day;
  const JalaliDate(this.year, this.month, this.day);

  factory JalaliDate.fromDateTime(DateTime date) {
    final j = toJalali(date.year, date.month, date.day);
    return JalaliDate(j[0], j[1], j[2]);
  }

  DateTime toDateTime() {
    final g = toGregorian(year, month, day);
    return DateTime(g[0], g[1], g[2]);
  }

  @override
  String toString() => '$year-$month-$day';
}

bool isJalaliLeap(int jy) => jalaliMonthLength(jy, 12) == 30;

List<int> jalaliYears(int center) {
  final start = center - 5;
  final end = center + 10;
  return [for (int y = start; y <= end; y++) y];
}

Future<DateTime?> showJalaliDatePicker(
  BuildContext context, {
  DateTime? initialDate,
  String title = 'انتخاب تاریخ',
  DateTime? firstDate,
  DateTime? lastDate,
}) async {
  final today = DateTime.now();
  final start = firstDate ?? DateTime(today.year - 5, 1, 1);
  final end = lastDate ?? DateTime(today.year + 10, 12, 31);
  var selected = initialDate ?? DateTime(today.year, today.month, today.day);
  final startJ = JalaliDate.fromDateTime(start);
  final endJ = JalaliDate.fromDateTime(end);
  var j = JalaliDate.fromDateTime(selected);
  if (j.year < startJ.year || (j.year == startJ.year && j.month < startJ.month)) j = startJ;
  if (j.year > endJ.year || (j.year == endJ.year && j.month > endJ.month)) j = endJ;

  final result = await showDialog<DateTime>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setDialogState) {
        final years = [for (int y = startJ.year; y <= endJ.year; y++) y];
        final maxMonth = (j.year == startJ.year) ? startJ.month : ((j.year == endJ.year) ? endJ.month : 12);
        final minMonth = (j.year == startJ.year) ? startJ.month : 1;
        final maxDay = j.month == maxMonth && j.year == endJ.year ? endJ.day : jalaliMonthLength(j.year, j.month);
        final minDay = j.month == minMonth && j.year == startJ.year ? startJ.day : 1;
        final day = j.day.clamp(minDay, maxDay);
        return AlertDialog(
          title: Text(title),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  Expanded(
                    flex: 5,
                    child: DropdownButtonFormField<int>(
                      initialValue: j.year,
                      isExpanded: true,
                      decoration: const InputDecoration(labelText: 'سال'),
                      items: years.map((y) => DropdownMenuItem(value: y, child: Text(faDigits(y)))).toList(),
                      onChanged: (value) {
                        if (value == null) return;
                        final d = jalaliMonthLength(value, j.month);
                        setDialogState(() => j = JalaliDate(value, j.month, j.day.clamp(1, d)));
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    flex: 5,
                    child: DropdownButtonFormField<int>(
                      key: ValueKey('jm-${j.year}'),
                      initialValue: j.month,
                      isExpanded: true,
                      decoration: const InputDecoration(labelText: 'ماه'),
                      items: [for (int m = 1; m <= 12; m++) m]
                          .where((m) => m >= minMonth && m <= maxMonth)
                          .map((m) => DropdownMenuItem(value: m, child: Text(jMonthNames[m - 1]))).toList(),
                      onChanged: (value) {
                        if (value == null) return;
                        final d = jalaliMonthLength(j.year, value);
                        setDialogState(() => j = JalaliDate(j.year, value, j.day.clamp(1, d)));
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    flex: 3,
                    child: DropdownButtonFormField<int>(
                      key: ValueKey('jd-${j.year}-${j.month}'),
                      initialValue: day,
                      isExpanded: true,
                      decoration: const InputDecoration(labelText: 'روز'),
                      items: [for (int d = 1; d <= maxDay; d++) d]
                          .where((d) => d >= minDay)
                          .map((d) => DropdownMenuItem(value: d, child: Text(faDigits(d)))).toList(),
                      onChanged: (value) {
                        if (value != null) setDialogState(() => j = JalaliDate(j.year, j.month, value));
                      },
                    ),
                  ),
                ],
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('انصراف')),
            FilledButton(
              onPressed: () {
                final picked = j.toDateTime();
                if (picked.isBefore(DateTime(start.year, start.month, start.day)) || picked.isAfter(DateTime(end.year, end.month, end.day))) {
                  return;
                }
                selected = picked;
                Navigator.pop(ctx, selected);
              },
              child: const Text('تأیید'),
            ),
          ],
        );
      },
    ),
  );
  return result;
}
