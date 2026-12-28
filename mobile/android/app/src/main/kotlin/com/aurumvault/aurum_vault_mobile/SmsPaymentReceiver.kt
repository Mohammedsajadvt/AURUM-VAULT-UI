package com.aurumvault.aurum_vault_mobile

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest

class SmsPaymentReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
        if (context == null || intent == null) return
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return

        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
        if (messages.isEmpty()) return

        // Group multipart SMS fragments by originating address so long bank SMS stay intact.
        val groupedBodies = linkedMapOf<String, StringBuilder>()
        val groupedTimes = linkedMapOf<String, Long>()
        for (sms in messages) {
            val sender = sms.displayOriginatingAddress ?: sms.originatingAddress ?: "SMS"
            val body = sms.displayMessageBody ?: sms.messageBody ?: ""
            if (body.isBlank()) continue
            groupedBodies.getOrPut(sender) { StringBuilder() }.append(body)
            val ts = sms.timestampMillis
            if (ts > 0 && (!groupedTimes.containsKey(sender) || ts < (groupedTimes[sender] ?: ts))) {
                groupedTimes[sender] = ts
            }
        }

        if (groupedBodies.isEmpty()) return

        val now = System.currentTimeMillis()
        for ((sender, bodyBuilder) in groupedBodies) {
            val body = bodyBuilder.toString().trim()
            if (body.isEmpty()) continue
            val ts = groupedTimes[sender] ?: now
            savePendingSms(context, sender, body, ts)
        }
    }

    companion object {
        const val PREFS_NAME = "aurum_sms_tracker"
        const val KEY_PENDING_SMS = "pending_sms_json"
        private const val MAX_PENDING_ITEMS = 100

        fun buildSmsId(sender: String, body: String, timestampMs: Long): String {
            val minuteBucket = timestampMs / 60_000L
            val normalizedBody = body.trim().lowercase().replace(Regex("\\s+"), " ")
            val input = "${sender.trim().lowercase()}|$minuteBucket|$normalizedBody"
            val digest = MessageDigest.getInstance("SHA-256").digest(input.toByteArray(Charsets.UTF_8))
            return digest.take(12).joinToString("") { "%02x".format(it) }
        }

        @Synchronized
        fun savePendingSms(context: Context, sender: String, body: String, timestampMs: Long) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val raw = prefs.getString(KEY_PENDING_SMS, "[]") ?: "[]"
            val arr = try {
                JSONArray(raw)
            } catch (_: Exception) {
                JSONArray()
            }

            val id = buildSmsId(sender, body, timestampMs)
            for (i in 0 until arr.length()) {
                val item = arr.optJSONObject(i) ?: continue
                if (item.optString("id") == id) return
            }

            val entry = JSONObject().apply {
                put("id", id)
                put("sender", sender)
                put("body", body)
                put("timestampMs", timestampMs)
            }

            val next = JSONArray()
            next.put(entry)
            for (i in 0 until arr.length()) {
                if (next.length() >= MAX_PENDING_ITEMS) break
                next.put(arr.get(i))
            }

            prefs.edit().putString(KEY_PENDING_SMS, next.toString()).apply()
        }

        @Synchronized
        fun loadPendingSms(context: Context): List<Map<String, Any>> {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val raw = prefs.getString(KEY_PENDING_SMS, "[]") ?: "[]"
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
                        "sender" to obj.optString("sender", "SMS"),
                        "body" to body,
                        "timestampMs" to obj.optLong("timestampMs", 0L),
                    )
                )
            }
            return result
        }

        @Synchronized
        fun removePendingSms(context: Context, ids: Set<String>) {
            if (ids.isEmpty()) return
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val raw = prefs.getString(KEY_PENDING_SMS, "[]") ?: "[]"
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
            prefs.edit().putString(KEY_PENDING_SMS, next.toString()).apply()
        }
    }
}
