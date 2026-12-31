package kr.hudredline.message;

import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.BatteryManager;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.AtomicFile;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** (1.13, the user: up to six HUD screens, eight since 1.38, saved on the phone, taken over in the car, "only while the app and the car are
 *  connected") The saved screens, in a file of this app only, and their way to the car. The car cannot call the phone: this
 *  asks again and again while the car is there, and the car answers after 10 s or at once when there is something
 *  (redline-lead/screens.js). The Decorate tab (Decorate.java) makes the screens. */
final class Screens {
    static final String PAGE = "/msg/screens";
    static final int MOST = 8;
    private static final int WAIT_MS = 16000, LONGEST = 400 * 1024;
    private static final long[] AGAIN = { 500, 1000, 2000, 4000, 8000 };   // the car does not answer: then Link.java or the open app starts it again
    private static final long OTHER_MS = 5000, OLD_MS = 60000;
    private static final ExecutorService ASK = Executors.newCachedThreadPool();
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    /** The app is on the screen: then it asks also without a saved screen, for the car's own one. */
    static volatile boolean open;
    /** Told on the main thread when the connection or the car's screen changed. */
    static volatile Runnable changed;

    static final int OFF = 0, WAIT = 1, ON = 2, OTHER = 3, OLD = 4;
    private static final String[] STATES = { "off", "wait", "on", "other", "old" };
    private static volatile int state = OFF;
    private static volatile JSONObject car;   // {v, small, app, values}: the HUD screen the car shows
    private static int round;                 // the loop that runs; a newer one ends the older
    private static boolean running;
    private static long oldAt = -OLD_MS;
    private static String kept;

    // ---- the file
    private static AtomicFile file(Context c) { return new AtomicFile(new File(c.getFilesDir(), "screens.json")); }
    /** {v: its version, small, list: [{id, name, small, savedAt, values}]} */
    static synchronized String load(Context c) {
        if (kept == null) try { kept = new String(file(c).readFully(), StandardCharsets.UTF_8); } catch (IOException e) { kept = "{}"; }
        return kept;
    }
    static boolean save(Context context, String text) {
        Context c = context.getApplicationContext();
        try {
            JSONArray l = new JSONObject(text).getJSONArray("list");
            if (l.length() > MOST || text.length() > LONGEST) return false;
            synchronized (Screens.class) {
                AtomicFile f = file(c); FileOutputStream o = f.startWrite();
                try { o.write(text.getBytes(StandardCharsets.UTF_8)); f.finishWrite(o); } catch (IOException e) { f.failWrite(o); throw e; }
                kept = text;
                if (running) begin(c);   // the question that waits in the car has the old list: a new one now
            }
            return true;
        } catch (IOException | JSONException e) { Note.add(c, "saved screens: not kept, " + e.getClass().getSimpleName()); return false; }
    }

    /** For the Decorate tab: {link, car}; the car's screen only while it is connected. */
    static JSONObject now(Context c) throws JSONException {
        JSONObject o = new JSONObject().put("link", Car.paired(c) ? STATES[state] : "none");
        return o.put("car", state == ON && car != null ? car : JSONObject.NULL);
    }
    static void tell() { Runnable r = changed; if (r != null) MAIN.post(r); }
    private static void state(Context c, int to) {
        if (state == to) return;
        state = to; Note.add(c, "saved screens: " + (to == ON ? "connected" : to == OTHER ? "another phone is connected" : to == OLD ? "the car's app is older" : to == WAIT ? "asking" : "not connected")); tell();
    }

    // ---- to the car
    /** The car is there. */
    static void wake(Context context) {
        Context c = context.getApplicationContext();
        synchronized (Screens.class) {
            if (running || !wanted(c) || SystemClock.elapsedRealtime() - oldAt < (open ? 10000 : OLD_MS)) return;
            begin(c);
        }
    }
    private static boolean wanted(Context c) { return Car.paired(c) && (open || count(c) > 0); }
    private static int count(Context c) { try { JSONArray l = new JSONObject(load(c)).optJSONArray("list"); return l == null ? 0 : l.length(); } catch (JSONException e) { return 0; } }
    private static void begin(Context c) { running = true; int mine = ++round; ASK.execute(() -> loop(c, mine)); }
    private static synchronized boolean goes(int mine) { return mine == round; }
    /** This loop is over, unless a newer one took its place. */
    private static synchronized boolean end(int mine) { if (mine != round) return false; running = false; return true; }

    private static void loop(Context c, int mine) {
        PowerManager.WakeLock awake = c.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "hudmessage:screens");
        awake.setReferenceCounted(false);
        int failed = 0; boolean list = false;
        if (state != ON) state(c, WAIT);
        try {
            while (goes(mine) && wanted(c)) {
                // the phone charging in the car stays awake for it; on its battery it answers while it is awake anyway
                if (charging(c)) awake.acquire(WAIT_MS + 5000); else if (awake.isHeld()) awake.release();
                int[] code = { Car.UNREACHABLE }; JSONObject r = null;
                try { r = Car.screens(c, question(c, list), WAIT_MS, code); } catch (Exception e) { code[0] = Car.UNREACHABLE; }
                if (!goes(mine)) return;
                if (r == null) {
                    if (code[0] == Car.OLD) { synchronized (Screens.class) { oldAt = SystemClock.elapsedRealtime(); } state(c, OLD); if (end(mine)) return; }
                    if (code[0] != Car.UNREACHABLE || failed >= AGAIN.length) break;
                    if (failed > 0) state(c, OFF);
                    SystemClock.sleep(AGAIN[failed++]); continue;
                }
                failed = 0; list = r.optBoolean("need");
                if (r.optBoolean("other")) { state(c, OTHER); SystemClock.sleep(OTHER_MS); continue; }
                JSONObject n = r.optJSONObject("now");
                if (n != null && n.optJSONObject("values") != null) { car = n; tell(); }
                if (!list) state(c, ON);
            }
        } finally { if (awake.isHeld()) awake.release(); if (end(mine) && state != OLD) state(c, OFF); }
    }
    private static JSONObject question(Context c, boolean list) throws JSONException {
        JSONObject all = new JSONObject(load(c)); JSONArray l = all.optJSONArray("list");
        String phone = phone(c);
        JSONObject has = car, o = new JSONObject().put("screens", true).put("phone", phone).put("v", all.optString("v", "none")).put("now", has == null ? "" : has.optString("v"));
        return list ? o.put("list", l == null ? new JSONArray() : l) : o;
    }
    /** Which phone this is, for the car. */
    static synchronized String phone(Context c) {
        String phone = Car.prefs(c).getString("phone", null);
        if (phone == null) { phone = UUID.randomUUID().toString(); Car.prefs(c).edit().putString("phone", phone).apply(); }
        return phone;
    }
    static boolean charging(Context c) { Intent i = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED)); return i != null && i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0; }
}
