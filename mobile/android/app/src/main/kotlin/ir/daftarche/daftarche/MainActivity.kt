package ir.daftarche.daftarche

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.SmsManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel


class MainActivity : FlutterActivity() {
    private val channelName = "ir.daftarche/sms"
    private val smsPermissionRequest = 4701
    private var pendingPermissionResult: MethodChannel.Result? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "hasPermission" -> result.success(hasSmsPermission())
                    "syncSchedule" -> {
                        try {
                            val space = call.argument<String>("space") ?: "personal"
                            val raw = call.argument<List<*>>("messages") ?: emptyList<Any>()
                            val items = raw.mapNotNull { entry ->
                                val map = entry as? Map<*, *> ?: return@mapNotNull null
                                val item = HashMap<String, Any?>()
                                for ((key, value) in map) item[key.toString()] = value
                                item
                            }
                            SmsScheduler.sync(this, space, items)
                            result.success(true)
                        } catch (error: Exception) {
                            result.error("SCHEDULE_FAILED", error.message ?: "زمان‌بندی پیامک ناموفق بود.", null)
                        }
                    }
                    "clearSchedule" -> {
                        try {
                            SmsScheduler.clear(this)
                            result.success(true)
                        } catch (error: Exception) {
                            result.error("SCHEDULE_FAILED", error.message ?: "پاک کردن زمان‌بندی ناموفق بود.", null)
                        }
                    }
                    "requestPermission" -> requestSmsPermission(result)
                    "send" -> {
                        val phone = call.argument<String>("phone") ?: ""
                        val body = call.argument<String>("body") ?: ""
                        if (phone.isBlank() || body.isBlank()) {
                            result.error("BAD_ARGS", "شماره گیرنده یا متن پیامک خالی است.", null)
                            return@setMethodCallHandler
                        }
                        if (!hasSmsPermission()) {
                            result.error("PERMISSION_DENIED", "اجازه ارسال پیامک داده نشده است.", null)
                            return@setMethodCallHandler
                        }
                        try {
                            sendTextSms(phone, body)
                            result.success(true)
                        } catch (error: Exception) {
                            result.error("SEND_FAILED", error.message ?: "ارسال پیامک ناموفق بود.", null)
                        }
                    }
                    else -> result.notImplemented()
                }
            }
    }

    private fun hasSmsPermission(): Boolean =
        checkSelfPermission(Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED

    private fun requestSmsPermission(result: MethodChannel.Result) {
        if (hasSmsPermission()) {
            result.success(true)
            return
        }
        if (pendingPermissionResult != null) {
            result.error("BUSY", "پنجره اجازه پیامک باز است.", null)
            return
        }
        pendingPermissionResult = result
        requestPermissions(arrayOf(Manifest.permission.SEND_SMS), smsPermissionRequest)
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray,
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != smsPermissionRequest) return
        val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
        pendingPermissionResult?.success(granted)
        pendingPermissionResult = null
    }

    @Suppress("DEPRECATION")
    private fun sendTextSms(phone: String, body: String) {
        val manager: SmsManager = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            getSystemService(SmsManager::class.java)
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
}
