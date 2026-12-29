package kr.hudredline.message;

import android.app.AlarmManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.BatteryManager;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** (1.9, the user: the weather from the phone, rain and snow news, the phone's battery) While the phone is with the car: its
 *  battery to the car every few minutes, and the weather where the car is. The car says its place, rounded to about 5 km, in its
 *  answer, so this app asks for no location; only that place goes to Open-Meteo (open-meteo.com, CC BY 4.0), over the phone's
 *  own internet. The car's weather switched off: no place comes and nothing is asked. */
final class Link {
    private static final String FROM = "https://api.open-meteo.com/v1/forecast?latitude=%.2f&longitude=%.2f&current=temperature_2m,weather_code&hourly=precipitation,snowfall,precipitation_probability&forecast_hours=14&timeformat=unixtime&timezone=GMT";
    private static final long EVERY_MS = 3 * 60000, NUDGE_MS = 5 * 60000, OLD_MS = 20 * 60000, MOVED_MS = 5 * 60000;
    private static final long[] AGAIN = { 8000, 15000, 30000, 60000, 120000 };   // no place yet, or no weather
    // (1.10, the user: "it links, but it takes long, about 3 minutes") the car not answering yet: every 5 s, then every 10 s, for
    // about 6 minutes, instead of longer and longer pauses; not in the car's network: a few times only
    private static final int FAST = 6, TRIES = 36, NO_WIFI_TRIES = 6;
    private static final long FAST_MS = 5000, SLOW_MS = 10000;
    // (1.45) while Android Auto is connected the car is there: never given up, and a round more often, so that what the car wants
    // (its lyrics) is known soon
    private static final int AUTO_FAST = 12, AUTO_AGAIN = 12;
    private static final long AUTO_MS = 30000, AUTO_EVERY_MS = 45000, AWAKE_MS = 10 * 60000;
    static final int NOT_ASKED = 0, OFF = 1, NO_PLACE = 2, FAILED = 3, GOT = 4;
    /** What became of the weather the last time, for the app's screen. */
    static volatile int said = NOT_ASKED;

    // the last weather and where it is from; only in memory
    private static JSONObject weather;
    private static double lat, lon;

    static boolean battery(Context c) { return Car.prefs(c).getBoolean("battery", true); }
    static boolean wanted(Context c) { return Car.prefs(c).getBoolean("weather", true) || Car.prefs(c).getBoolean("rain", true); }

    /** {p: percent, charging}, or null. */
    static JSONObject power(Context c) throws JSONException {
        Intent i = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        int level = i == null ? -1 : i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1), scale = i == null ? -1 : i.getIntExtra(BatteryManager.EXTRA_SCALE, -1);
        return level < 0 || scale <= 0 ? null : new JSONObject().put("p", Math.round(level * 100f / scale)).put("charging", i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0);
    }

    /** Open-Meteo's answer as the car takes it: {at, tz: minutes from UTC, code, temp, hours: [{e: the hour's end, mm, cm: what falls in it, p: its chance}]}. */
    static JSONObject read(String answer, long now, int tz, boolean current, boolean ahead) throws JSONException {
        JSONObject a = new JSONObject(answer), n = a.getJSONObject("current"), h = a.getJSONObject("hourly"), o = new JSONObject().put("at", now).put("tz", tz);
        if (current) o.put("code", n.getInt("weather_code")).put("temp", n.getDouble("temperature_2m"));
        JSONArray t = h.getJSONArray("time"), mm = h.getJSONArray("precipitation"), cm = h.getJSONArray("snowfall"), p = h.optJSONArray("precipitation_probability"), l = new JSONArray();
        // each value is the sum of the hour before its time
        for (int i = 0; ahead && i < t.length(); i++) if (!mm.isNull(i)) l.put(new JSONObject().put("e", t.getLong(i) * 1000).put("mm", mm.getDouble(i)).put("cm", cm.isNull(i) ? 0 : cm.getDouble(i)).put("p", p == null || p.isNull(i) ? JSONObject.NULL : (Object) p.getInt(i)));
        return o.put("hours", l);
    }

    /** One round: the battery to the car and, when the car wants it and says where it is, the weather. On Car's own thread. */
    static int round(Context c, Ask ask) throws Exception {
        JSONObject[] r = new JSONObject[1];
        JSONObject s = state(c, null), b = s.optJSONObject("battery");
        int code = ask.car(s, r);
        if (code != Car.OK) return code;
        if (r[0] != null && r[0].optBoolean("lyrics")) Lyrics.wake(c);   // (1.44) the car has no internet for its lyrics
        if (b != null) Car.prefs(c).edit().putInt("batteryP", b.optInt("p")).putLong("batteryAt", System.currentTimeMillis()).apply();
        if (!wanted(c) || r[0] == null || !r[0].optBoolean("weather")) { weather = null; said = OFF; return code; }
        double la = r[0].optDouble("lat"), lo = r[0].optDouble("lon");
        if (Double.isNaN(la) || Double.isNaN(lo)) { said = NO_PLACE; return code; }
        long now = System.currentTimeMillis(), age = weather == null ? Long.MAX_VALUE : Math.abs(now - weather.optLong("at"));
        boolean moved = Math.abs(la - lat) + Math.abs(lo - lon) > 0.12;
        if (age > OLD_MS || moved && age > MOVED_MS) {
            try { weather = read(ask.web(String.format(Locale.US, FROM, la, lo)), now, TimeZone.getDefault().getOffset(now) / 60000, true, true); lat = la; lon = lo; }
            catch (IOException | JSONException e) { said = FAILED; Note.add(c, "weather: " + e.getClass().getSimpleName()); return code; }
        } else if (sent == weather) { said = GOT; return code; }
        JSONObject w = new JSONObject(weather.toString());
        if (!Car.prefs(c).getBoolean("weather", true)) { w.remove("code"); w.remove("temp"); }
        if (!Car.prefs(c).getBoolean("rain", true)) w.put("hours", new JSONArray());
        code = ask.car(state(c, w), r);
        if (code == Car.OK) { sent = weather; said = GOT; Car.prefs(c).edit().putLong("weatherAt", weather.optLong("at")).apply(); }
        return code;
    }
    private static volatile JSONObject sent;
    /** A switch changed: sent again with the next round. */
    static void again() { sent = null; }

    private static JSONObject state(Context c, JSONObject w) throws JSONException {
        JSONObject o = new JSONObject().put("link", true), p = power(c);
        // (1.36) always: the car's readout shows it; the switch is only for the news at 15 %
        if (p != null) o.put("battery", battery(c) ? p : p.put("quiet", true));
        return w == null ? o : o.put("weather", w);
    }

    interface Ask { int car(JSONObject o, JSONObject[] answer) throws Exception; String web(String url) throws IOException; }

    /** Over the phone's own internet: the car's Wi-Fi may have none. */
    static String web(Context c, String url) throws IOException { return web(c, url, 65536, null); }
    /** status: gets the site's answer code, and another than 200 is then no error; most: bytes. */
    static String web(Context c, String url, int most, int[] status) throws IOException {
        ConnectivityManager cm = c.getSystemService(ConnectivityManager.class);
        Network best = cm.getActiveNetwork();
        if (!internet(cm, best)) for (Network n : cm.getAllNetworks()) if (internet(cm, n)) { best = n; break; }
        if (best == null) throw new IOException("no internet");
        HttpURLConnection h = (HttpURLConnection) best.openConnection(new URL(url));
        try {
            h.setConnectTimeout(6000); h.setReadTimeout(8000); h.setUseCaches(false);
            h.setInstanceFollowRedirects(false); h.setRequestProperty("User-Agent", "hud-message/1");
            if (status != null && (status[0] = h.getResponseCode()) != 200) return "";
            if (h.getResponseCode() != 200) throw new IOException("answer " + h.getResponseCode());
            ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[4096];
            try (InputStream in = h.getInputStream()) { for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > most) throw new IOException("too large"); } }
            return new String(o.toByteArray(), StandardCharsets.UTF_8);
        } finally { h.disconnect(); }
    }
    private static boolean internet(ConnectivityManager cm, Network n) { NetworkCapabilities a = n == null ? null : cm.getNetworkCapabilities(n); return a != null && a.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED); }

    // ---- when: held by Listener, which Android keeps running
    private final Context c;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable go = this::go;
    private int tries;
    private long triedAt = -NUDGE_MS;
    private boolean open;

    private final Auto auto;
    private final PowerManager.WakeLock awake;
    Link(Context c) {
        this.c = c; auto = new Auto(c, this::auto);
        awake = c.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "hudmessage:auto"); awake.setReferenceCounted(false);
    }
    /** (1.45) Android Auto connected or gone: the car is looked for at once, awake until it answers (at most 10 minutes). */
    private void auto() {
        if (!open) return;
        if (!Auto.on || !Car.paired(c)) { rest(); return; }
        if (!with) awake.acquire(AWAKE_MS);
        Moved.again(); soon(0);
    }
    private void rest() { if (awake.isHeld()) awake.release(); }
    /** Told when the car answers after it did not. */
    Runnable met;
    private boolean with;
    // (1.42) registered, or found at another address, while the app was on the screen: told at once
    private final SharedPreferences.OnSharedPreferenceChangeListener address = (p, k) -> { if ("url".equals(k)) main.post(() -> soon(500)); };
    void listen() {
        open = true; soon(3000); auto.listen(); Car.prefs(c).registerOnSharedPreferenceChangeListener(address);
        if (power == null) { power = new BroadcastReceiver() { @Override public void onReceive(Context x, Intent i) { changed(); } }; c.registerReceiver(power, new IntentFilter(Intent.ACTION_BATTERY_CHANGED)); }
    }
    // (1.36, the user: "the battery does not come") told as it changes, not only every 3 minutes; and the handler's clock stops
    // while the phone sleeps, so with the car an alarm wakes it for the next round
    private BroadcastReceiver power;
    private String had = "";
    private void changed() {
        String now; try { now = String.valueOf(power(c)); } catch (JSONException e) { return; }
        if (now.equals(had)) return;
        had = now; if (with) { main.removeCallbacks(go); main.postDelayed(go, 1000); }
    }
    private final AlarmManager.OnAlarmListener wake = () -> { if (open && with) { main.removeCallbacks(go); go(); } };
    private void alarm(boolean on) {
        AlarmManager a = c.getSystemService(AlarmManager.class); a.cancel(wake);
        if (on) a.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + NUDGE_MS, "hudmessage:link", wake, main);
    }
    /** The phone came into a Wi-Fi: noted when it is the car's, for the times on the app's screen. */
    void wifi() { with = false; Moved.again(); if (Car.maybeNear(c)) Car.prefs(c).edit().putLong("wifiAt", System.currentTimeMillis()).remove("metAt").apply(); }
    /** "62%, 14:20:05": the battery the car got last, or null. */
    static String lastBattery(Context c) {
        long at = Car.prefs(c).getLong("batteryAt", 0);
        return at == 0 ? null : Car.prefs(c).getInt("batteryP", 0) + "%, " + new SimpleDateFormat("HH:mm:ss", Locale.KOREA).format(new Date(at));
    }
    /** "차 Wi-Fi 11:30:05 → 차 응답 11:30:20", or null: not known. */
    static String lastTimes(Context c) {
        long w = Car.prefs(c).getLong("wifiAt", 0), m = Car.prefs(c).getLong("metAt", 0);
        SimpleDateFormat f = new SimpleDateFormat("HH:mm:ss", Locale.KOREA);
        return w == 0 ? null : "차 Wi-Fi " + f.format(new Date(w)) + " → " + (m == 0 ? "차 응답 기다리는 중" : "차 응답 " + f.format(new Date(m)));
    }
    void close() { open = false; auto.close(); rest(); Car.prefs(c).unregisterOnSharedPreferenceChangeListener(address); main.removeCallbacks(go); alarm(false); if (power != null) { c.unregisterReceiver(power); power = null; } }
    /** The phone came into a Wi-Fi: the car may have forgotten the weather meanwhile. */
    void soon(long ms) { if (!open) return; tries = 0; again(); main.removeCallbacks(go); main.postDelayed(go, ms); }
    /** Any notification: a round when the last is long ago (the clock above stops while the phone sleeps). */
    void nudge() { if (SystemClock.elapsedRealtime() - triedAt >= NUDGE_MS) soon(1000); }

    private void go() {
        if (!Car.paired(c)) return;
        triedAt = SystemClock.elapsedRealtime();
        Car.link(c, code -> main.post(() -> {
            if (!open) return; main.removeCallbacks(go);
            boolean good = code == Car.OK && said != NO_PLACE && said != FAILED;
            boolean first = code == Car.OK && !with; with = code == Car.OK; alarm(with);
            if (code == Car.OK) Screens.wake(c);   // (1.13) the saved screens, while the car is there
            if (first) {
                if (Car.prefs(c).getLong("metAt", 0) == 0) Car.prefs(c).edit().putLong("metAt", System.currentTimeMillis()).apply();
                if (met != null) met.run();
                tries = 0;   // the weather's own tries from here
            }
            if (with) rest();
            if (code != Car.OK && Auto.on) {
                if (tries >= TRIES && (tries - TRIES) % AUTO_AGAIN == 0) Moved.again();
                main.postDelayed(go, tries < AUTO_FAST ? FAST_MS : tries < TRIES ? SLOW_MS : AUTO_MS); tries++;
            }
            else if (code != Car.OK) { if (tries < (code == Car.NO_WIFI ? NO_WIFI_TRIES : TRIES)) main.postDelayed(go, tries++ < FAST ? FAST_MS : SLOW_MS); }
            else if (good) { tries = 0; main.postDelayed(go, Auto.on ? AUTO_EVERY_MS : EVERY_MS); }
            else if (tries < AGAIN.length) main.postDelayed(go, AGAIN[tries++]);
            else main.postDelayed(go, EVERY_MS);   // with the car, only the weather is missing
        }));
    }
}
