package kr.hudredline.message;

import android.content.Context;
import android.os.PowerManager;
import android.os.SystemClock;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** (1.44, the user: "the car is connected, yet: waiting for the internet, and no lyrics") The song lyrics' site asked for the car over
 *  this phone's own internet, when the car has none. The car cannot call the phone: told in Link.java's round that it wants this,
 *  the phone asks again and again, and the car answers after 25 s or at once with a request (redline-lead/lyrics-way.js). Only
 *  lrclib.net's search is asked, with the song's title and artist; nothing is kept here. */
final class Lyrics {
    static final String PAGE = "/msg/lyrics";
    private static final String SITE = "https://lrclib.net";
    private static final int WAIT_MS = 32000, MOST = 2 * 1024 * 1024, FULL = 150 * 1024, SONGS = 40;
    private static final long[] AGAIN = { 500, 1000, 2000, 4000, 8000 };   // the car does not answer: then the next round starts it again
    private static final ExecutorService ASK = Executors.newSingleThreadExecutor();
    private static boolean running;

    interface Web { String get(String url, int[] status) throws IOException; }

    /** The car wants it. */
    static synchronized void wake(Context context) {
        if (running) return;
        running = true; Context c = context.getApplicationContext();
        ASK.execute(() -> { try { loop(c, (url, status) -> Link.web(c, url, MOST, status)); } finally { synchronized (Lyrics.class) { running = false; } } });
    }

    static void loop(Context c, Web web) {
        PowerManager.WakeLock awake = c.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "hudmessage:lyrics");
        awake.setReferenceCounted(false);
        int failed = 0; JSONObject got = null;
        try {
            while (Car.paired(c)) {
                // as for the saved screens: a phone charging in the car stays awake for it
                if (got != null || Screens.charging(c)) awake.acquire(WAIT_MS + 5000); else if (awake.isHeld()) awake.release();
                int[] code = { Car.UNREACHABLE }; JSONObject r = null;
                try { JSONObject o = new JSONObject().put("lyrics", true).put("phone", Screens.phone(c)); r = Car.lyrics(c, got == null ? o : o.put("got", got), WAIT_MS, code); } catch (Exception e) { code[0] = Car.UNREACHABLE; }
                if (r == null) {
                    if (code[0] != Car.UNREACHABLE || failed >= AGAIN.length) return;
                    SystemClock.sleep(AGAIN[failed++]); continue;
                }
                failed = 0; got = null;
                if (!r.optBoolean("lyrics")) return;
                JSONObject g = r.optJSONObject("get");
                if (g != null) { awake.acquire(WAIT_MS + 5000); got = fetch(c, g, web); }
            }
        } finally { if (awake.isHeld()) awake.release(); }
    }

    /** One request of the car's: {n, status, body}, or {n, error}. */
    static JSONObject fetch(Context c, JSONObject g, Web web) {
        try {
            JSONObject o = new JSONObject().put("n", g.optInt("n"));
            String path = g.optString("path");
            if (!path.matches("/api/search\\?[\\x21-\\x7e]{1,3000}")) return o.put("error", "path");
            int[] status = new int[1];
            try {
                String body = web.get(SITE + path, status);
                Note.add(c, "lyrics: the site answered " + status[0]);
                return o.put("status", status[0]).put("body", status[0] == 200 ? less(body) : "");
            } catch (IOException | JSONException e) { Note.add(c, "lyrics: " + e.getClass().getSimpleName()); return o.put("error", "no internet".equals(e.getMessage()) ? "phone offline" : e instanceof JSONException ? "answer" : "phone web"); }
        } catch (JSONException e) { return null; }   // cannot be: only names and numbers
    }

    /** The site's answer with only what the car reads (lyrics.js pick): the words without times are left out, and those past FULL. */
    static String less(String body) throws JSONException {
        JSONArray l = new JSONArray(body), out = new JSONArray(); int size = 0;
        for (int i = 0; i < l.length() && i < SONGS; i++) {
            JSONObject x = l.optJSONObject(i); if (x == null) continue;
            JSONObject o = new JSONObject();
            for (String k : new String[] { "trackName", "name", "artistName", "duration" }) if (!x.isNull(k)) o.put(k, x.get(k));
            String words = x.isNull("syncedLyrics") ? "" : x.optString("syncedLyrics");
            int n = words.getBytes(StandardCharsets.UTF_8).length;
            if (n > 0 && size + n <= FULL) { size += n; o.put("syncedLyrics", words); }
            out.put(o);
        }
        return out.toString();
    }
}
