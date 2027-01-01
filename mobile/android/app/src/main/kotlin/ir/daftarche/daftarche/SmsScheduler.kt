package ir.daftarche.daftarche

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/**
 * Keeps scheduled SMS messages that must be sent with the phone's own SIM card
 * and sets an exact AlarmManager alarm for each one. The alarm is handled by
 * [SmsAlarmReceiver], so messages are sent even when the app is closed.
 */
object SmsScheduler {
    private const val PREFS = "daftarche_phone_sms"
    private const val KEY_QUEUE = "queue_v1"

    fun sync(context: Context, spaceKey: String, items: List<Map<String, Any?>>) {
        synchronized(this) {
            val old = load(context)
            val oldIds = mutableMapOf<Int, String>()
            for (i in 0 until old.length()) {
                val item = old.optJSONObject(i) ?: continue
                oldIds[item.optInt("id", -1)] = item.optString("space", "personal")
            }
            val next = JSONArray()
            for (i in 0 until old.length()) {
                val item = old.optJSONObject(i) ?: continue
                if (item.optString("space") == spaceKey) continue
                next.put(item)
            }
            val newIds = mutableSetOf<Int>()
            for (raw in items) {
                val id = (raw["id"] as? Number)?.toInt() ?: continue
                newIds.add(id)
                val item = JSONObject()
                item.put("id", id)
                item.put("space", spaceKey)
                item.put("phone", raw["phone"]?.toString() ?: "")
                item.put("body", raw["body"]?.toString() ?: "")
                item.put("at", (raw["at"] as? Number)?.toLong() ?: 0L)
                next.put(item)
            }
            save(context, next)
            for ((id, space) in oldIds) {
                if (space == spaceKey && !newIds.contains(id)) cancel(context, id)
            }
            scheduleAll(context, next)
        }
    }

    fun clear(context: Context) {
        synchronized(this) {
            val old = load(context)
            for (i in 0 until old.length()) {
                val item = old.optJSONObject(i) ?: continue
                cancel(context, item.optInt("id", -1))
            }
            save(context, JSONArray())
        }
    }

    fun reschedule(context: Context) {
        synchronized(this) {
            scheduleAll(context, load(context))
        }
    }

    fun load(context: Context): JSONArray {
        val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_QUEUE, "[]") ?: "[]"
        return try {
            JSONArray(raw)
        } catch (_: Exception) {
            JSONArray()
        }
    }

    private fun save(context: Context, queue: JSONArray) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_QUEUE, queue.toString()).apply()
    }

    /** Removes a message from the queue and returns it. */
    fun take(context: Context, id: Int): JSONObject? {
        synchronized(this) {
            val old = load(context)
            val next = JSONArray()
            var found: JSONObject? = null
            for (i in 0 until old.length()) {
                val item = old.optJSONObject(i) ?: continue
                if (item.optInt("id", -1) == id && found == null) {
                    found = item
                } else {
                    next.put(item)
                }
            }
            if (found != null) save(context, next)
            return found
        }
    }

    /** Puts a message back into the queue, for example when it is not due yet. */
    fun restore(context: Context, item: JSONObject) {
        synchronized(this) {
            val old = load(context)
            val next = JSONArray()
            val id = item.optInt("id", -1)
            for (i in 0 until old.length()) {
                val existing = old.optJSONObject(i) ?: continue
                if (existing.optInt("id", -1) != id) next.put(existing)
            }
            next.put(item)
            save(context, next)
            scheduleOne(context, item)
        }
    }

    private fun scheduleAll(context: Context, queue: JSONArray) {
        for (i in 0 until queue.length()) {
            val item = queue.optJSONObject(i) ?: continue
            scheduleOne(context, item)
        }
    }

    private fun scheduleOne(context: Context, item: JSONObject) {
        val id = item.optInt("id", -1)
        val at = item.optLong("at", 0L)
        if (id < 0 || at <= 0L) return
        val trigger = if (at <= System.currentTimeMillis()) System.currentTimeMillis() + 1000L else at
        val manager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val pi = pendingIntent(context, item)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !manager.canScheduleExactAlarms()) {
                manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, pi)
            } else {
                manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, pi)
            }
        } catch (_: SecurityException) {
            manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, pi)
        }
    }

    private fun cancel(context: Context, id: Int) {
        if (id < 0) return
        val manager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val intent = Intent(context, SmsAlarmReceiver::class.java).setAction("ir.daftarche.SEND_SMS_$id")
        val pi = PendingIntent.getBroadcast(
            context,
            id,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        manager.cancel(pi)
    }

    private fun pendingIntent(context: Context, item: JSONObject): PendingIntent {
        val id = item.optInt("id", -1)
        val intent = Intent(context, SmsAlarmReceiver::class.java).apply {
            action = "ir.daftarche.SEND_SMS_$id"
            putExtra("id", id)
        }
        return PendingIntent.getBroadcast(
            context,
            id,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }
}
