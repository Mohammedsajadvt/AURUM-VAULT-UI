package com.aurumvault.aurum_vault_mobile

import android.app.Notification
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest

class PaymentNotificationListenerService : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val pkg = sbn.packageName ?: return
        if (pkg == applicationContext.packageName) return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim().orEmpty()

        val body = when {
            bigText.length >= text.length && bigText.isNotEmpty() -> bigText
            text.isNotEmpty() -> text
            else -> ""
        }
        if (body.isBlank()) return

        // Quick pre-filter so we only store payment/currency-related notifications locally.
        if (!PAYMENT_HINT_REGEX.containsMatchIn("$title $body")) return

        val sender = if (title.isNotEmpty()) title else shortAppLabel(pkg)
        val ts = if (sbn.postTime > 0) sbn.postTime else System.currentTimeMillis()
        savePendingItem(applicationContext, sender, body, ts)
    }

    private fun shortAppLabel(pkg: String): String {
        return try {
            val pm = applicationContext.packageManager
            val info = pm.getApplicationInfo(pkg, 0)
            pm.getApplicationLabel(info).toString().ifBlank { "Payment" }
        } catch (_: Exception) {
            pkg.substringAfterLast('.').replaceFirstChar { it.uppercase() }.ifBlank { "Payment" }
        }
    }

    companion object {
        const val PREFS_NAME = "aurum_sms_tracker"
        const val KEY_PENDING_ITEMS = "pending_sms_json"
        private const val MAX_PENDING_ITEMS = 100

        private val PAYMENT_HINT_REGEX = Regex(
            "(₹|rs\\.?|inr|debited|paid|spent|sent|withdrawn|purchase|upi|card|bank|txn|transaction|deducted|transferred)",
            RegexOption.IGNORE_CASE,
        )

        fun buildItemId(sender: String, body: String, timestampMs: Long): String {
            val minuteBucket = timestampMs / 60_000L
            val normalizedBody = body.trim().lowercase().replace(Regex("\\s+"), " ")
            val input = "${sender.trim().lowercase()}|$minuteBucket|$normalizedBody"
            val digest = MessageDigest.getInstance("SHA-256").digest(input.toByteArray(Charsets.UTF_8))
            return digest.take(12).joinToString("") { "%02x".format(it) }
        }

        @Synchronized
        fun savePendingItem(context: Context, sender: String, body: String, timestampMs: Long) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val raw = prefs.getString(KEY_PENDING_ITEMS, "[]") ?: "[]"
            val arr = try {
                JSONArray(raw)
            } catch (_: Exception) {
                JSONArray()
            }

            val id = buildItemId(sender, body, timestampMs)
            for (i in 0 until arr.length()) {
                val item = arr.optJSONObject(i) ?: continue
                if (item.optString("id") == id) return
            }

            val entry = JSONObject().apply {
                put("id", id)
                put("sender", sender)
                put("body", body.trim())
                put("timestampMs", timestampMs)
            }

            val next = JSONArray()
            next.put(entry)
            for (i in 0 until arr.length()) {
                if (next.length() >= MAX_PENDING_ITEMS) break
                next.put(arr.get(i))
            }

            prefs.edit().putString(KEY_PENDING_ITEMS, next.toString()).apply()
        }

        @Synchronized
        fun loadPendingItems(context: Context): List<Map<String, Any>> {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val raw = prefs.getString(KEY_PENDING_ITEMS, "[]") ?: "[]"
            val arr = try {
                JSONArray(raw)
            } catch (_: Exception) {
                return emptyList()
            }
            val result = mutableListOf<Map<String, Any>>()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val id = obj.optString("id")
                val body = obj.optString("body")
                if (id.isEmpty() || body.isEmpty()) continue
                result.add(
                    mapOf(
                        "id" to id,
                        "sender" to obj.optString("sender", "Payment"),
                        "body" to body,
                        "timestampMs" to obj.optLong("timestampMs", 0L),
                    )
                )
            }
            return result
        }

        @Synchronized
        fun removePendingItems(context: Context, ids: Set<String>) {
            if (ids.isEmpty()) return
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val raw = prefs.getString(KEY_PENDING_ITEMS, "[]") ?: "[]"
            val arr = try {
                JSONArray(raw)
            } catch (_: Exception) {
                return
            }
            val next = JSONArray()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                if (!ids.contains(obj.optString("id"))) {
                    next.put(obj)
                }
            }
            prefs.edit().putString(KEY_PENDING_ITEMS, next.toString()).apply()
        }
    }
}
