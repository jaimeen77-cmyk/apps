package kr.hudredline.message;

import android.Manifest;
import android.content.ContentUris;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.ContentObserver;
import android.database.Cursor;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.CalendarContract;
import android.provider.CalendarContract.Instances;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** (1.4, the user: today's schedule under the car's greeting) The phone's calendar, today and the seven days after it, to the
 *  car: titles and times only. The greeting comes before the phone is in the car's Wi-Fi, so the car keeps the last list. Sent
 *  when the phone gets into the car's network and when the calendar changes there; never to another network. */
final class Plan {
    static final int DAYS = 8, PER_DAY = 20;
    private static final long[] AGAIN = { 10000, 20000, 40000, 60000, 120000 };   // the car's page may open a little after its Wi-Fi
    private static final long NUDGE_MS = 5 * 60000, FRESH_MS = 30 * 60000;
    private static final long JULIAN_EPOCH = 2440588;   // the calendar's day number of 1970-01-01

    static boolean allowed(Context c) { return c.checkSelfPermission(Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED; }
    static boolean on(Context c) { return Car.prefs(c).getBoolean("plan", true) && allowed(c); }

    private static final class Item { long at, end; String hour, title; boolean whole; }

    /** [{f: the day's start, t: its end, l: [{h: "10:30", "~09:00" (began before the day) or "" (all day), e: its end, s: title}]}] */
    static JSONArray read(Context c, long now, ZoneId zone) throws Exception {
        LocalDate today = Instant.ofEpochMilli(now).atZone(zone).toLocalDate();
        List<List<Item>> days = new ArrayList<>();
        long[] edge = new long[DAYS + 1];
        for (int i = 0; i <= DAYS; i++) edge[i] = today.plusDays(i).atStartOfDay(zone).toInstant().toEpochMilli();
        for (int i = 0; i < DAYS; i++) days.add(new ArrayList<>());
        Uri.Builder u = Instances.CONTENT_URI.buildUpon();
        // all-day events are kept in UTC: a day more on both sides
        ContentUris.appendId(u, edge[0] - 86400000L); ContentUris.appendId(u, edge[DAYS] + 86400000L);
        String[] want = { Instances.BEGIN, Instances.END, Instances.ALL_DAY, Instances.TITLE, Instances.START_DAY, Instances.END_DAY, Instances.STATUS, Instances.SELF_ATTENDEE_STATUS };
        DateTimeFormatter hour = DateTimeFormatter.ofPattern("HH:mm", Locale.US).withZone(zone);
        try (Cursor q = c.getContentResolver().query(u.build(), want, Instances.VISIBLE + "=1", null, Instances.BEGIN + " ASC")) {
            while (q != null && q.moveToNext()) {
                if (!q.isNull(6) && q.getInt(6) == Instances.STATUS_CANCELED || q.getInt(7) == CalendarContract.Attendees.ATTENDEE_STATUS_DECLINED) continue;
                long begin = q.getLong(0), end = Math.max(begin, q.getLong(1)); boolean all = q.getInt(2) == 1;
                String title = q.getString(3) == null ? "" : q.getString(3).trim();
                for (int i = 0; i < DAYS; i++) {
                    long from = edge[i], to = edge[i + 1], day = today.plusDays(i).toEpochDay() + JULIAN_EPOCH;
                    if (all ? day < q.getLong(4) || day > q.getLong(5) : begin >= to || end <= from && begin < from) continue;
                    Item t = new Item(); t.whole = all || begin <= from && end >= to; t.at = Math.max(begin, from); t.end = t.whole ? to : Math.min(end, to);
                    t.hour = t.whole ? "" : begin < from ? "~" + hour.format(Instant.ofEpochMilli(end)) : hour.format(Instant.ofEpochMilli(begin));
                    t.title = title.length() > 60 ? title.substring(0, 60) : title; days.get(i).add(t);
                }
            }
        }
        JSONArray out = new JSONArray();
        for (int i = 0; i < DAYS; i++) {
            List<Item> l = days.get(i);
            // the ones with an hour first: the car has room for two
            l.sort((a, b) -> a.whole != b.whole ? (a.whole ? 1 : -1) : a.whole ? 0 : Long.compare(a.at, b.at));
            JSONArray list = new JSONArray();
            for (Item t : l.subList(0, Math.min(PER_DAY, l.size()))) list.put(new JSONObject().put("h", t.hour).put("e", t.end).put("s", t.title));
            out.put(new JSONObject().put("f", edge[i]).put("t", edge[i + 1]).put("l", list));
        }
        return out;
    }

    // ---- when to send it: held by Listener, which Android keeps running
    private final Context c;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable send = this::send;
    private ContentObserver calendar;
    private ConnectivityManager.NetworkCallback wifi;
    private int tries;
    private boolean waits;
    private long triedAt = -NUDGE_MS;

    private final Link link;   // (1.9) told of the Wi-Fi too
    Plan(Context c, Link link) { this.c = c; this.link = link; }

    void listen() {
        if (wifi == null) {
            wifi = new ConnectivityManager.NetworkCallback() { @Override public void onAvailable(Network n) { main.post(() -> { link.wifi(); soon(3000); link.soon(1000); }); } };
            // the car's Wi-Fi may have no internet
            NetworkRequest r = new NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI).removeCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).removeCapability(NetworkCapabilities.NET_CAPABILITY_TRUSTED).build();
            try { c.getSystemService(ConnectivityManager.class).registerNetworkCallback(r, wifi); } catch (RuntimeException e) { wifi = null; }
        }
        watch();
    }

    /** The calendar's changes; asked again later when the permission comes after the start. */
    private void watch() {
        if (calendar != null || !allowed(c)) return;
        calendar = new ContentObserver(main) { @Override public void onChange(boolean self) { soon(5000); } };
        try { c.getContentResolver().registerContentObserver(CalendarContract.CONTENT_URI, true, calendar); } catch (RuntimeException e) { calendar = null; }
    }

    void close() {
        main.removeCallbacks(send);
        if (wifi != null) try { c.getSystemService(ConnectivityManager.class).unregisterNetworkCallback(wifi); } catch (RuntimeException e) { /* gone already */ }
        if (calendar != null) c.getContentResolver().unregisterContentObserver(calendar);
        wifi = null; calendar = null;
    }

    /** Any notification: the connection's own news can be missed (this phone's hotspot has none). */
    void nudge() {
        watch();
        if (SystemClock.elapsedRealtime() - triedAt >= NUDGE_MS && Math.abs(System.currentTimeMillis() - Car.prefs(c).getLong("planAt", 0)) >= FRESH_MS) soon(1000);
    }

    private void soon(long ms) { tries = 0; triedAt = SystemClock.elapsedRealtime(); main.removeCallbacks(send); main.postDelayed(send, ms); }

    /** (1.10) The car answered (Link.java asks it more often): what it did not get yet goes now. */
    void met() { if (!waits) return; waits = false; main.removeCallbacks(send); main.post(send); }

    private void send() {
        if (!on(c) || !Car.paired(c)) return;
        Car.plan(c, code -> main.post(() -> {
            waits = code != Car.OK;
            if ((code == Car.UNREACHABLE || code == Car.NO_WIFI || code == Car.OFF) && tries < AGAIN.length && wifi != null) { main.removeCallbacks(send); main.postDelayed(send, AGAIN[tries++]); }
        }));
    }
}
