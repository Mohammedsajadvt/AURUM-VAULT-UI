package com.aurumvault.aurum_vault_mobile

import android.content.Intent
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val smsChannelName = "com.aurumvault.sms_tracker"

    override fun onCreate(savedInstanceState: android.os.Bundle?) {
        super.onCreate(savedInstanceState)
        captureSharedPaymentText(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        captureSharedPaymentText(intent)
    }

    private fun captureSharedPaymentText(intent: Intent?) {
        if (intent == null) return
        if (intent.action == Intent.ACTION_SEND && intent.type == "text/plain") {
            val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT)?.trim() ?: return
            if (sharedText.isNotEmpty()) {
                val subject = intent.getStringExtra(Intent.EXTRA_SUBJECT)?.trim().orEmpty()
                val sender = if (subject.isNotEmpty()) subject else "Shared SMS"
                PaymentNotificationListenerService.savePendingItem(
                    applicationContext,
                    sender,
                    sharedText,
                    System.currentTimeMillis(),
                )
            }
        }
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, smsChannelName)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "hasSmsPermission" -> {
                        result.success(isNotificationAccessEnabled())
                    }
                    "requestSmsPermission" -> {
                        try {
                            val settingsIntent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
                            settingsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            startActivity(settingsIntent)
                            result.success(true)
                        } catch (e: Exception) {
                            result.error("SETTINGS_ERROR", e.message ?: "Unable to open Notification Access settings", null)
                        }
                    }
                    "getPendingSms" -> {
                        val maxItems = (call.argument<Number>("maxItems")?.toInt()) ?: 80
                        val items = PaymentNotificationListenerService
                            .loadPendingItems(applicationContext)
                            .sortedByDescending { (it["timestampMs"] as? Long) ?: 0L }
                            .take(maxItems)
                        result.success(items)
                    }
                    "clearPendingSms" -> {
                        val ids = call.argument<List<String>>("ids") ?: emptyList()
                        PaymentNotificationListenerService.removePendingItems(applicationContext, ids.toSet())
                        result.success(true)
                    }
                    else -> result.notImplemented()
                }
            }
    }

    private fun isNotificationAccessEnabled(): Boolean {
        val enabledPackages = NotificationManagerCompat.getEnabledListenerPackages(applicationContext)
        return enabledPackages.contains(applicationContext.packageName)
    }
}
