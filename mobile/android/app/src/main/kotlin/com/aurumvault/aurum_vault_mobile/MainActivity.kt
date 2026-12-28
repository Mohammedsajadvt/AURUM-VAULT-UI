package com.aurumvault.aurum_vault_mobile

import android.Manifest
import android.content.pm.PackageManager
import android.provider.Telephony
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val smsChannelName = "com.aurumvault.sms_tracker"
    private val smsPermissionRequestCode = 4021
    private var pendingPermissionResult: MethodChannel.Result? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, smsChannelName)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "hasSmsPermission" -> {
                        result.success(hasSmsPermissions())
                    }
                    "requestSmsPermission" -> {
                        if (hasSmsPermissions()) {
                            result.success(true)
                        } else if (pendingPermissionResult != null) {
                            result.success(false)
                        } else {
                            pendingPermissionResult = result
                            ActivityCompat.requestPermissions(
                                this,
                                arrayOf(
                                    Manifest.permission.RECEIVE_SMS,
                                    Manifest.permission.READ_SMS,
                                ),
                                smsPermissionRequestCode,
                            )
                        }
                    }
                    "getPendingSms" -> {
                        val sinceMs = (call.argument<Number>("sinceMs")?.toLong()) ?: 0L
                        val maxItems = (call.argument<Number>("maxItems")?.toInt()) ?: 80
                        try {
                            result.success(readPendingAndInboxSms(sinceMs, maxItems))
                        } catch (e: Exception) {
                            result.error("SMS_READ_ERROR", e.message ?: "Failed to read SMS", null)
                        }
                    }
                    "clearPendingSms" -> {
                        val ids = call.argument<List<String>>("ids") ?: emptyList()
                        SmsPaymentReceiver.removePendingSms(applicationContext, ids.toSet())
                        result.success(true)
                    }
                    else -> result.notImplemented()
                }
            }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray,
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == smsPermissionRequestCode) {
            val granted = hasSmsPermissions()
            pendingPermissionResult?.success(granted)
            pendingPermissionResult = null
        }
    }

    private fun hasSmsPermissions(): Boolean {
        val readOk = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.READ_SMS,
        ) == PackageManager.PERMISSION_GRANTED
        val receiveOk = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.RECEIVE_SMS,
        ) == PackageManager.PERMISSION_GRANTED
        return readOk && receiveOk
    }

    private fun readPendingAndInboxSms(sinceMs: Long, maxItems: Int): List<Map<String, Any>> {
        val combined = linkedMapOf<String, Map<String, Any>>()

        // 1. Include SMS captured in real time by SmsPaymentReceiver.
        for (item in SmsPaymentReceiver.loadPendingSms(applicationContext)) {
            val id = item["id"] as? String ?: continue
            combined[id] = item
        }

        // 2. Also scan the Android SMS inbox since `sinceMs` so nothing is missed.
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_SMS) ==
            PackageManager.PERMISSION_GRANTED
        ) {
            val projection = arrayOf(
                Telephony.Sms._ID,
                Telephony.Sms.ADDRESS,
                Telephony.Sms.BODY,
                Telephony.Sms.DATE,
            )
            val selection = if (sinceMs > 0) "${Telephony.Sms.DATE} >= ?" else null
            val selectionArgs = if (sinceMs > 0) arrayOf(sinceMs.toString()) else null
            val sortOrder = "${Telephony.Sms.DATE} DESC"

            contentResolver.query(
                Telephony.Sms.Inbox.CONTENT_URI,
                projection,
                selection,
                selectionArgs,
                sortOrder,
            )?.use { cursor ->
                val addrIdx = cursor.getColumnIndex(Telephony.Sms.ADDRESS)
                val bodyIdx = cursor.getColumnIndex(Telephony.Sms.BODY)
                val dateIdx = cursor.getColumnIndex(Telephony.Sms.DATE)
                var count = 0
                while (cursor.moveToNext() && count < maxItems) {
                    val sender = if (addrIdx >= 0) cursor.getString(addrIdx) ?: "SMS" else "SMS"
                    val body = if (bodyIdx >= 0) cursor.getString(bodyIdx) ?: "" else ""
                    val dateMs = if (dateIdx >= 0) cursor.getLong(dateIdx) else 0L
                    if (body.isBlank()) continue
                    val id = SmsPaymentReceiver.buildSmsId(sender, body, dateMs)
                    if (!combined.containsKey(id)) {
                        combined[id] = mapOf(
                            "id" to id,
                            "sender" to sender,
                            "body" to body.trim(),
                            "timestampMs" to dateMs,
                        )
                    }
                    count++
                }
            }
        }

        return combined.values
            .sortedByDescending { (it["timestampMs"] as? Long) ?: 0L }
            .take(maxItems)
    }
}
