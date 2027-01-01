package ir.daftarche.daftarche

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Re-arms the alarms for scheduled SMS messages after a reboot or app update. */
class SmsBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        try {
            SmsScheduler.reschedule(context)
        } catch (_: Exception) {
        }
    }
}
