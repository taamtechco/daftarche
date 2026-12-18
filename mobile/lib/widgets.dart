import 'package:material_ui/material_ui.dart';
import 'api.dart';
import 'utils.dart';

const Color kPrimary = Color(0xFF167A63);
const Color kPrimaryDark = Color(0xFF0E5545);
const Color kSoftGreen = Color(0xFFE6F3EF);
const Color kInk = Color(0xFF17231F);
const Color kMuted = Color(0xFF6B7C76);
const Color kBg = Color(0xFFF4F7F5);
const Color kLine = Color(0xFFE2EAE6);
const Color kDanger = Color(0xFFDC2626);

void showAppSnack(BuildContext context, String message, {bool error = false}) {
  final messenger = ScaffoldMessenger.maybeOf(context);
  if (messenger == null) return;
  messenger.hideCurrentSnackBar();
  messenger.showSnackBar(SnackBar(
    content: Text(message),
    backgroundColor: error ? kDanger : kPrimaryDark,
    behavior: SnackBarBehavior.floating,
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    margin: const EdgeInsets.all(12),
  ));
}

Future<bool> confirmDialog(BuildContext context, {required String title, required String text, String confirm = 'حذف', bool destructive = true}) async {
  final result = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: Text(text),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
        FilledButton(
          style: destructive ? FilledButton.styleFrom(backgroundColor: kDanger) : null,
          onPressed: () => Navigator.pop(ctx, true),
          child: Text(confirm),
        ),
      ],
    ),
  );
  return result == true;
}

InputDecoration appInputDecoration(String label, {String? hint, Widget? prefixIcon, Widget? suffixIcon, String? helper}) {
  return InputDecoration(
    labelText: label,
    hintText: hint,
    helperText: helper,
    helperMaxLines: 3,
    prefixIcon: prefixIcon,
    suffixIcon: suffixIcon,
    filled: true,
    fillColor: const Color(0xFFF7FAF8),
    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
    border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: kLine)),
    enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: kLine)),
    focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: kPrimary, width: 1.6)),
    errorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: kDanger)),
  );
}

class AppCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;
  final Color? color;
  const AppCard({super.key, required this.child, this.padding = const EdgeInsets.all(14), this.onTap, this.color});

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(18);
    return Material(
      color: color ?? Colors.white,
      borderRadius: radius,
      child: InkWell(
        borderRadius: radius,
        onTap: onTap,
        child: Container(
          padding: padding,
          decoration: BoxDecoration(borderRadius: radius, border: Border.all(color: kLine)),
          child: child,
        ),
      ),
    );
  }
}

class StatusPill extends StatelessWidget {
  final String label;
  final Color color;
  final bool small;
  const StatusPill({super.key, required this.label, required this.color, this.small = false});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.symmetric(horizontal: small ? 8 : 10, vertical: small ? 2 : 4),
      decoration: BoxDecoration(color: color.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(999)),
      child: Text(
        label,
        style: TextStyle(color: color, fontSize: small ? 10.5 : 12, fontWeight: FontWeight.w700, height: 1.5),
      ),
    );
  }
}

class TagPill extends StatelessWidget {
  final String label;
  final Color? color;
  const TagPill(this.label, {super.key, this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(color: const Color(0xFFF1F5F3), borderRadius: BorderRadius.circular(8)),
      child: Text('#$label', style: TextStyle(fontSize: 11, color: color ?? kMuted, fontWeight: FontWeight.w500, height: 1.6)),
    );
  }
}

class SectionTitle extends StatelessWidget {
  final String title;
  final String? subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;
  const SectionTitle({super.key, required this.title, this.subtitle, this.actionLabel, this.onAction});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 20, bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: const TextStyle(fontSize: 16.5, fontWeight: FontWeight.w700, color: kInk)),
                if (subtitle != null) Text(subtitle!, style: const TextStyle(fontSize: 12, color: kMuted, height: 1.6)),
              ],
            ),
          ),
          if (actionLabel != null)
            TextButton(onPressed: onAction, style: TextButton.styleFrom(foregroundColor: kPrimary), child: Text(actionLabel!)),
        ],
      ),
    );
  }
}

class EmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String text;
  final String? buttonLabel;
  final VoidCallback? onPressed;
  const EmptyState({super.key, required this.icon, required this.title, required this.text, this.buttonLabel, this.onPressed});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 30, horizontal: 18),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20), border: Border.all(color: kLine)),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: const BoxDecoration(color: kSoftGreen, shape: BoxShape.circle),
            child: Icon(icon, color: kPrimary, size: 30),
          ),
          const SizedBox(height: 12),
          Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15, color: kInk)),
          const SizedBox(height: 4),
          Text(text, textAlign: TextAlign.center, style: const TextStyle(color: kMuted, fontSize: 12.5, height: 1.7)),
          if (buttonLabel != null) ...[
            const SizedBox(height: 14),
            FilledButton.icon(onPressed: onPressed, icon: const Icon(Icons.add, size: 18), label: Text(buttonLabel!)),
          ],
        ],
      ),
    );
  }
}

class TaskTile extends StatelessWidget {
  final TaskItem task;
  final VoidCallback onTap;
  final VoidCallback onToggleDone;
  const TaskTile({super.key, required this.task, required this.onTap, required this.onToggleDone});

  @override
  Widget build(BuildContext context) {
    final isCancelled = task.status == 'cancelled';
    final isDone = !isCancelled && (task.completed || task.status == 'done');
    final struck = isDone || isCancelled;
    return AppCard(
      onTap: onTap,
      padding: const EdgeInsets.fromLTRB(12, 12, 8, 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            button: !isCancelled,
            label: isCancelled ? 'کار لغو شده' : (isDone ? 'بازگرداندن کار' : 'انجام شد'),
            child: InkWell(
              onTap: isCancelled ? null : onToggleDone,
              borderRadius: BorderRadius.circular(30),
              child: Padding(
                padding: const EdgeInsets.all(4),
                child: Icon(
                  isCancelled ? Icons.block_rounded : (isDone ? Icons.check_circle_rounded : Icons.radio_button_unchecked_rounded),
                  color: isCancelled ? const Color(0xFFA9B0BB) : (isDone ? kPrimary : const Color(0xFFA9B8B2)),
                  size: 26,
                ),
              ),
            ),
          ),
          const SizedBox(width: 6),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  task.title,
                  style: TextStyle(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w600,
                    color: struck ? kMuted : kInk,
                    decoration: struck ? TextDecoration.lineThrough : null,
                    height: 1.6,
                  ),
                ),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    StatusPill(label: statusLabel('task', task.status), color: statusColor(task.status), small: true),
                    if (task.projectName != null && task.projectName!.isNotEmpty)
                      _Meta(icon: Icons.folder_outlined, text: task.projectName!),
                    if (task.categoryName != null && task.categoryName!.isNotEmpty)
                      _Meta(icon: Icons.label_outline_rounded, text: task.categoryName!, color: parseHexColor(task.categoryColor)),
                    if (task.dueDate != null)
                      _Meta(
                        icon: Icons.event_outlined,
                        text: dueLabel(task.dueDate),
                        color: (task.dueDate!.compareTo(todayIso()) < 0 && !struck) ? kDanger : kMuted,
                      ),
                    if (task.assignee.isNotEmpty) _Meta(icon: Icons.person_outline_rounded, text: task.assignee),
                    if (task.notifyOnStatusChange) const _Meta(icon: Icons.sms_outlined, text: 'پیامک وضعیت', color: kPrimary),
                  ],
                ),
                if (task.tags.isNotEmpty) ...[
                  const SizedBox(height: 7),
                  Wrap(spacing: 5, runSpacing: 5, children: task.tags.map((t) => TagPill(t)).toList()),
                ],
              ],
            ),
          ),
          const Padding(
            padding: EdgeInsets.only(top: 3),
            child: Icon(Icons.chevron_left_rounded, color: Color(0xFFB7C5BF), size: 22),
          ),
        ],
      ),
    );
  }
}

class _Meta extends StatelessWidget {
  final IconData icon;
  final String text;
  final Color? color;
  const _Meta({required this.icon, required this.text, this.color});
  @override
  Widget build(BuildContext context) {
    final c = color ?? kMuted;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 13, color: c),
        const SizedBox(width: 3),
        Text(text, style: TextStyle(fontSize: 11.5, color: c, height: 1.6)),
      ],
    );
  }
}

class ReminderTile extends StatelessWidget {
  final Reminder reminder;
  final Space space;
  final VoidCallback? onTap;
  final VoidCallback? onToggle;
  final VoidCallback? onDelete;
  const ReminderTile({super.key, required this.reminder, required this.space, this.onTap, this.onToggle, this.onDelete});

  @override
  Widget build(BuildContext context) {
    final overdue = !reminder.done && reminder.remindAt.isBefore(DateTime.now());
    return AppCard(
      onTap: onTap,
      padding: const EdgeInsets.fromLTRB(10, 11, 12, 11),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (onToggle != null)
            InkWell(
              onTap: onToggle,
              borderRadius: BorderRadius.circular(30),
              child: Padding(
                padding: const EdgeInsets.all(4),
                child: Icon(
                  reminder.done ? Icons.check_circle_rounded : Icons.alarm_rounded,
                  color: reminder.done ? kPrimary : (overdue ? kDanger : const Color(0xFFD97706)),
                  size: 25,
                ),
              ),
            )
          else
            const Padding(padding: EdgeInsets.all(4), child: Icon(Icons.alarm_rounded, color: Color(0xFFD97706), size: 25)),
          const SizedBox(width: 7),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  reminder.title,
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: reminder.done ? kMuted : kInk,
                    decoration: reminder.done ? TextDecoration.lineThrough : null,
                    height: 1.6,
                  ),
                ),
                const SizedBox(height: 4),
                Wrap(
                  spacing: 8,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.schedule_rounded, size: 13, color: overdue ? kDanger : kMuted),
                        const SizedBox(width: 3),
                        Text(formatJalali(reminder.remindAt, withTime: true), style: TextStyle(fontSize: 11.5, color: overdue ? kDanger : kMuted, height: 1.6)),
                      ],
                    ),
                    if (!reminder.done && !overdue)
                      Text(relativeTimeLabel(reminder.remindAt), style: const TextStyle(fontSize: 11, color: kPrimary, fontWeight: FontWeight.w600)),
                    if (!reminder.done && overdue) const Text('گذشته', style: TextStyle(fontSize: 11, color: kDanger, fontWeight: FontWeight.w700)),
                    if (space.type == 'team')
                      StatusPill(label: reminder.onlyMe ? 'فقط خودم' : 'همه تیم', color: reminder.onlyMe ? kMuted : const Color(0xFF2563EB), small: true),
                  ],
                ),
                if (reminder.note.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(reminder.note, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, color: kMuted, height: 1.6)),
                ],
                if (space.type == 'team' && !reminder.onlyMe && reminder.createdByName.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 3),
                    child: Text('ثبت‌شده توسط ${reminder.createdByName}', style: const TextStyle(fontSize: 10.5, color: kMuted)),
                  ),
              ],
            ),
          ),
          if (onDelete != null)
            IconButton(
              tooltip: 'حذف',
              visualDensity: VisualDensity.compact,
              onPressed: onDelete,
              icon: const Icon(Icons.delete_outline_rounded, size: 19, color: Color(0xFF9AA9A3)),
            ),
        ],
      ),
    );
  }
}

class ChoiceChipBar extends StatelessWidget {
  final List<({String value, String label})> options;
  final String selected;
  final ValueChanged<String> onSelected;
  const ChoiceChipBar({super.key, required this.options, required this.selected, required this.onSelected});

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      clipBehavior: Clip.none,
      child: Row(
        children: options.map((option) {
          final active = option.value == selected;
          return Padding(
            padding: const EdgeInsets.only(left: 7),
            child: ChoiceChip(
              label: Text(option.label),
              selected: active,
              onSelected: (_) => onSelected(option.value),
              showCheckmark: false,
              selectedColor: kPrimary,
              backgroundColor: Colors.white,
              side: BorderSide(color: active ? kPrimary : kLine),
              labelStyle: TextStyle(color: active ? Colors.white : kInk, fontWeight: FontWeight.w600, fontSize: 12.5),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
            ),
          );
        }).toList(),
      ),
    );
  }
}

class SheetHeader extends StatelessWidget {
  final String title;
  final String? subtitle;
  const SheetHeader({super.key, required this.title, this.subtitle});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: kInk)),
                if (subtitle != null) Padding(padding: const EdgeInsets.only(top: 3), child: Text(subtitle!, style: const TextStyle(fontSize: 12, color: kMuted, height: 1.6))),
              ],
            ),
          ),
          IconButton(onPressed: () => Navigator.pop(context), icon: const Icon(Icons.close_rounded), tooltip: 'بستن'),
        ],
      ),
    );
  }
}

class FullWidthButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final bool loading;
  final IconData? icon;
  const FullWidthButton({super.key, required this.label, this.onPressed, this.loading = false, this.icon});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      height: 50,
      child: FilledButton.icon(
        onPressed: loading ? null : onPressed,
        icon: loading
            ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2.2, color: Colors.white))
            : Icon(icon ?? Icons.check_rounded, size: 19),
        label: Text(label, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14.5)),
        style: FilledButton.styleFrom(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
      ),
    );
  }
}
