package ir.daftarche.daftarche

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.SmsManager
import org.json.JSONObject
import java.io.BufferedReader
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/**
 * Fires at the scheduled time of a phone-sent SMS, sends it with SmsManager
 * and reports the result to the server. It runs even when the app is closed.
 */
class SmsAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getIntExtra("id", -1)
        if (id < 0) return
        val pending = goAsync()
        Thread {
            try {
                val item = SmsScheduler.take(context, id) ?: return@Thread
                val at = item.optLong("at", 0L)
                if (at > System.currentTimeMillis() + 3000L) {
                    SmsScheduler.restore(context, item)
                    return@Thread
                }
                val phone = item.optString("phone", "")
                val body = item.optString("body", "")
                if (phone.isBlank() || body.isBlank()) {
                    report(context, item, false, "شماره گیرنده یا متن پیامک خالی است.")
                    return@Thread
                }
                if (context.checkSelfPermission(Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
                    report(context, item, false, "اجازه ارسال پیامک داده نشده است.")
                    return@Thread
                }
                try {
                    sendTextSms(context, phone, body)
                    report(context, item, true, null)
                } catch (error: Exception) {
                    report(context, item, false, error.message ?: "ارسال پیامک ناموفق بود.")
                }
            } catch (_: Exception) {
                // Never crash the receiver.
            } finally {
                try {
                    pending.finish()
                } catch (_: Exception) {
                }
            }
        }.start()
    }

    @Suppress("DEPRECATION")
    private fun sendTextSms(context: Context, phone: String, body: String) {
        val manager: SmsManager = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            context.getSystemService(SmsManager::class.java)
        } else {
            SmsManager.getDefault()
        }
        val parts = manager.divideMessage(body)
        if (parts.size > 1) {
            manager.sendMultipartTextMessage(phone, null, parts, null, null)
        } else {
            manager.sendTextMessage(phone, null, body, null, null)
        }
    }

    private fun report(context: Context, item: JSONObject, ok: Boolean, error: String?) {
        val prefs = context.getSharedPreferences("FlutterSharedPreferences", Context.MODE_PRIVATE)
        val server = (prefs.getString("flutter.dc_server", "") ?: "").trimEnd('/')
        val mode = prefs.getString("flutter.dc_mode", "") ?: ""
        val cred = prefs.getString("flutter.dc_cred", "") ?: ""
        if (server.isBlank() || cred.isBlank()) return
        val base = if (mode == "token") "$server/api/v1" else "$server/api"
        val id = item.optInt("id", -1)
        val space = item.optString("space", "personal")
        val url = URL("$base/sms/$id/${if (ok) "sent" else "failed"}?space=" + URLEncoder.encode(space, "UTF-8"))
        val payload = if (ok) {
            JSONObject().put("provider_id", "phone").toString()
        } else {
            JSONObject().put("error", error ?: "ارسال پیامک ناموفق بود.").toString()
        }
        var connection: HttpURLConnection? = null
        try {
            connection = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 15000
                readTimeout = 15000
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
                setRequestProperty("Accept", "application/json")
                if (mode == "token") {
                    setRequestProperty("Authorization", "Bearer $cred")
                } else {
                    setRequestProperty("Cookie", cred)
                }
            }
            connection.outputStream.use { it.write(payload.toByteArray(Charsets.UTF_8)) }
            val code = connection.responseCode
            if (code in 200..299) return
            connection.errorStream?.bufferedReader()?.use(BufferedReader::readText)
        } catch (_: Exception) {
            // The message was already sent; the next app sync reads the real state.
        } finally {
            connection?.disconnect()
        }
    }
}
