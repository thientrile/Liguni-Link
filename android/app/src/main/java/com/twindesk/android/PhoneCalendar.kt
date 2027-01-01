package com.twindesk.android

import android.Manifest
import android.content.ContentUris
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import android.provider.CalendarContract.Instances
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import org.json.JSONArray
import org.json.JSONObject

class PhoneCalendar(private val core: Core) {
    private val main = Handler(Looper.getMainLooper())
    private val day = 86_400_000L
    private var reading = false

    fun allowed() = core.ctx.checkSelfPermission(Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED
    fun shares(host: Host) = core.store.flag(core.store.calendarShareKey(host.id, host.fp), false)
    fun setShares(host: Host, enabled: Boolean) {
        core.store.setFlag(core.store.calendarShareKey(host.id, host.fp), enabled)
        core.changed()
    }

    fun receive(request: JSONObject, route: Link.TrustedRoute?) {
        if (route == null || !core.link.accepts(route)) return
        val ref = request.str("ref", 40)
        if (ref.isEmpty()) return
        fun reply(key: String, value: Any) {
            core.link.sendFor(route, msg(Proto.T.CALENDAR_EVENTS, "ref" to ref, key to value))
        }
        val from = request.optLong("from", -1)
        val to = request.optLong("to", -1)
        val wallFrom = request.optLong("wallFrom", -1)
        val wallTo = request.optLong("wallTo", -1)
        val now = System.currentTimeMillis()
        val permission = core.store.calendarShareKey(route.id, route.fp)
        val why = when {
            !core.store.flag(permission, false) -> "off"
            !allowed() -> "permission"
            core.calendarAway(request) -> "away"
            core.link.ble -> "bluetooth"
            from < now - 366 * day || to > now + 366 * day || to <= from || to - from > 50 * day ||
                wallFrom !in (from - day)..(from + day) || wallTo !in (to - day)..(to + day) || wallTo <= wallFrom -> "range"
            reading -> "read"
            else -> ""
        }
        if (why.isNotEmpty()) { reply("error", why); return }

        reading = true
        core.bg.execute {
            val events = runCatching { read(from, to, wallFrom, wallTo) }.getOrNull()
            main.post {
                reading = false
                when {
                    !core.store.flag(permission, false) -> reply("error", "off")
                    !allowed() -> reply("error", "permission")
                    core.calendarAway(request) -> reply("error", "away")
                    events == null -> reply("error", "read")
                    events.length() > 160 -> reply("error", "many")
                    else -> reply("events", events)
                }
            }
        }
    }

    private fun read(from: Long, to: Long, wallFrom: Long, wallTo: Long): JSONArray {
        val uri = Instances.CONTENT_URI.buildUpon().apply {
            ContentUris.appendId(this, (from - day).coerceAtLeast(0))
            ContentUris.appendId(this, to + day)
        }.build()
        val fields = arrayOf(Instances.TITLE, Instances.EVENT_LOCATION, Instances.BEGIN, Instances.END, Instances.ALL_DAY, Instances.EVENT_ID)
        val out = JSONArray()
        val cursor = checkNotNull(core.ctx.contentResolver.query(
            uri, fields, "${Instances.VISIBLE}=1 AND (${Instances.STATUS} IS NULL OR ${Instances.STATUS}<>?)",
            arrayOf(Instances.STATUS_CANCELED.toString()), "${Instances.BEGIN} ASC"
        ))
        cursor.use {
            while (out.length() <= 160 && it.moveToNext()) {
                val start = it.getLong(2)
                val end = it.getLong(3)
                val allDay = it.getInt(4) != 0
                val a = if (allDay) wallFrom else from
                val b = if (allDay) wallTo else to
                if (start >= b || maxOf(start + 1, end) <= a) continue
                out.put(JSONObject().put("title", it.getString(0).orEmpty().take(160))
                    .put("place", it.getString(1).orEmpty().take(80))
                    .put("id", it.getString(5))
                    .put("start", start).put("end", maxOf(start, end)).put("day", allDay))
            }
        }
        return out
    }
}

@Composable
fun PhoneCalendarCard(core: Core, revision: Int) {
    val hosts = core.hosts()
    if (hosts.isEmpty()) return
    val calendar = core.calendar
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { core.changed() }
    val allowed = calendar.allowed()
    val sharing = hosts.associate { it.id to calendar.shares(it) }
    MacCard(tr("Calendar sharing")) {
        @Suppress("UNUSED_EXPRESSION") revision
        hosts.forEachIndexed { i, host ->
            SwitchRow(tr("Share my visible calendars with {name}", "name" to host.name),
                tr("Read-only access for this paired computer"), sharing[host.id] == true, first = i == 0) {
                calendar.setShares(host, it)
                if (it && !allowed) ask.launch(Manifest.permission.READ_CALENDAR)
            }
        }
        if (!allowed && sharing.values.any { it }) MacRow(tr("Calendar"), tr("Android’s Calendar permission is needed")) {
            TextButton(onClick = { ask.launch(Manifest.permission.READ_CALENDAR) }) { Text(tr("Allow"), color = pal.accent) }
        }
    }
}
