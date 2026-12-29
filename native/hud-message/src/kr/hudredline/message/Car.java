package kr.hudredline.message;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.PowerManager;
import android.os.SystemClock;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.Proxy;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/** The paired car: its address and key, and sending one message to it. Nothing is kept or sent anywhere else. */
final class Car {
    static final int OK = 0, NOT_PAIRED = 1, NO_WIFI = 2, UNREACHABLE = 3, OFF = 4, WRONG_KEY = 5, TOO_LONG = 6, CLOSED = 7, OLD = 8, WRONG_CODE = 9, TRIES = 10, AGAIN = 11;
    private static final ExecutorService QUEUE = Executors.newSingleThreadExecutor();

    interface Done { void result(int code); }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("car", Context.MODE_PRIVATE); }

    static boolean paired(Context c) { return prefs(c).getString("key", null) != null; }

    /** redlinemsg://pair?u=http://192.168.x.x:18889&k=KEY; only a private IPv4 address is taken. */
    static boolean pair(Context c, Uri link) {
        return register(c, link.getQueryParameter("u"), link.getQueryParameter("k"));
    }
    static boolean register(Context c, String u, String k) {
        if (u == null || k == null || !k.matches("[\\w-]{43}")
                || !u.matches("http://(10\\.\\d{1,3}|192\\.168|172\\.(1[6-9]|2\\d|3[01]))\\.\\d{1,3}\\.\\d{1,3}:\\d{2,5}")) return false;
        prefs(c).edit().putString("url", u).putString("key", k).apply();
        return true;
    }

    // ---- (1.12) without the QR (Pair.java)
    private static volatile Pair.Found found;
    /** Looks for the car: OK when it can take the digits now, AGAIN when it is the registered one. */
    static void find(Context context, Done done) { Context c = context.getApplicationContext(); LOOK.execute(() -> {
        Pair.Found f = Pair.find(c); found = f;
        // (1.42) the registered one at another address: no digits needed
        int code = Moved.take(c, f, prefs(c).getString("key", null)) ? AGAIN : f.code;
        Note.add(c, "looking for the car: " + NAMES[code]); done.result(code);
    }); }
    /** The digits on the screen of the car that was found. */
    static void enter(Context context, String digits, Done done) {
        Context c = context.getApplicationContext();
        LOOK.execute(() -> { Pair.Found f = found; int r = f == null || f.url == null ? UNREACHABLE : Pair.enter(c, f, digits); Note.add(c, "digits: " + (r == OK ? "paired" : NAMES[r])); done.result(r); });
    }

    /** same: the same for a message told again, with the picture that came later. picture: where it is (Photo.in), or null. */
    static void send(Context context, String app, String who, String room, String text, String same, Object picture, boolean reply, Done done) {
        JSONArray own = reply ? Phrases.MESSAGE.own(context) : null;
        String replies = own == null ? null : own.toString();
        put(context, () -> new JSONObject().put("app", app).put("who", cut(who, 60)).put("room", cut(room, 60)).put("text", cut(text, 1000)).put("emoji", Emoji.of(who, room, text, replies)).put("same", same).put("photo", photo(context, picture)).put("reply", reply).put("replies", own), code -> {
            if (code == OK && reply) listen(context);
            if (done != null) done.result(code);
        });
    }

    // ---- (1.5) a reply chosen in the car
    private static final int LISTEN_MS = 180000, ANSWER_MS = 32000;
    private static final ExecutorService WAITER = Executors.newSingleThreadExecutor();
    private static long until;
    private static boolean listening;

    /** After a message that can be answered: asks the car for 3 minutes whether the driver chose a reply. The car answers each
     *  request when there is one, or after 25 s. */
    private static synchronized void listen(Context context) {
        until = SystemClock.elapsedRealtime() + LISTEN_MS;
        if (listening) return;
        listening = true;
        Context c = context.getApplicationContext();
        WAITER.execute(() -> {
            PowerManager.WakeLock awake = c.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "hudmessage:reply");
            awake.setReferenceCounted(false);
            int failed = 0;
            try {
                while (more(failed)) {
                    awake.acquire(ANSWER_MS + 10000);
                    int code = UNREACHABLE;
                    try { code = ask(c); } catch (Exception e) { /* counted as failed */ }
                    failed = code == OK ? 0 : failed + 1;
                    if (code != OK) SystemClock.sleep(1000);
                }
            } finally { if (awake.isHeld()) awake.release(); synchronized (Car.class) { listening = false; } }
        });
    }
    private static synchronized boolean more(int failed) { boolean on = failed < 5 && SystemClock.elapsedRealtime() < until; if (!on) listening = false; return on; }

    private static int ask(Context c) throws Exception {
        String id = UUID.randomUUID().toString(), key = prefs(c).getString("key", null);
        String[] answer = new String[1];
        int code = now(c, "/msg/wait", new JSONObject().put("id", id).put("wait", true).toString(), ANSWER_MS, answer, new StringBuilder());
        if (code != OK || answer[0] == null || key == null) return code;
        String sealed = new JSONObject(answer[0]).optString("r");
        if (sealed.isEmpty()) return OK;
        JSONObject o = new JSONObject(Seal.open(key, sealed));
        // an answer to this very request: an old one sent again by someone else in the network is not a reply
        if (!id.equals(o.optString("for"))) return UNREACHABLE;
        Decline.Done told = ok -> put(c, () -> new JSONObject().put("app", "reply").put("replied", o.optString("rid")).put("ok", ok), null);
        // (1.11) act: something to do with a call
        if (o.has("act")) Decline.act(c, o.optString("same"), o.optString("act"), o.optString("text"), told); else told.result(Reply.send(c, o.optString("same"), o.optString("text")));
        return OK;
    }

    /** A call that rings (on), or is over; answered: because it was taken. offer: what the driver can do with it (Decline.offer), or
     *  null; the car is then asked what was chosen. */
    static void call(Context context, String app, String who, boolean video, boolean on, boolean answered, JSONObject offer, Done done) {
        put(context, () -> {
            JSONObject o = offer == null ? new JSONObject() : new JSONObject(offer.toString());
            return o.put("call", on ? "ring" : "end").put("app", app).put("who", cut(who, 60)).put("video", video).put("answered", answered).put("emoji", Emoji.of(who, o.optString("replies")));
        }, code -> { if (code == OK && offer != null) listen(context); if (done != null) done.result(code); });
    }

    /** The calendar's next days (Plan.java), only when the car's address is in a network this phone is in now.
     *  Switched off in the app: an empty list, and the car deletes its own. */
    static void plan(Context context, Done done) {
        Context c = context.getApplicationContext();
        QUEUE.execute(() -> {
            if (!maybeNear(c)) { if (done != null) done.result(NO_WIFI); return; }
            put(c, () -> new JSONObject().put("app", "plan").put("plan", Plan.on(c) ? Plan.read(c, System.currentTimeMillis(), ZoneId.systemDefault()) : new JSONArray()), code -> {
                if (code == OK) prefs(c).edit().putLong("planAt", System.currentTimeMillis()).apply();
                if (done != null) done.result(code);
            });
        });
    }

    /** (1.9) The phone's battery and the weather (Link.java), only in the car's network. A car's helper before 0.15.11 has no such
     *  page (404): said as unreachable. */
    static void link(Context context, Done done) {
        Context c = context.getApplicationContext();
        STATE.execute(() -> {
            int code = UNREACHABLE;
            try {
                Link.Ask ask = new Link.Ask() {
                    @Override public int car(JSONObject o, JSONObject[] answer) throws Exception { return exchange(c, o, answer); }
                    @Override public String web(String url) throws java.io.IOException { return Link.web(c, url); }
                };
                code = !maybeNear(c) ? NO_WIFI : Link.round(c, ask);
                if (code == UNREACHABLE || code == NO_WIFI) { int m = Moved.look(c, Auto.on); if (m == Moved.FOUND) code = Link.round(c, ask); else if (m == Moved.LOOKING) code = UNREACHABLE; }
            } catch (Exception e) { Note.add(c, "phone state: " + e.getClass().getSimpleName()); }
            done.result(code);
        });
    }
    // its own thread: a message never waits for the weather
    private static final ExecutorService STATE = Executors.newSingleThreadExecutor();
    private static int exchange(Context c, JSONObject o, JSONObject[] answer) throws Exception {
        String id = UUID.randomUUID().toString(), key = prefs(c).getString("key", null);
        String[] got = new String[1];
        answer[0] = null;
        int code = now(c, "/msg/link", o.put("id", id).toString(), 3000, got, new StringBuilder());
        if (code != OK || got[0] == null || key == null) return code;
        JSONObject r = new JSONObject(Seal.open(key, new JSONObject(got[0]).optString("r")));
        if (!id.equals(r.optString("for"))) return UNREACHABLE;   // an old answer sent again by someone else
        answer[0] = r;
        return OK;
    }

    /** (1.13) One question about the saved screens (Screens.java): the car's answer, or null and why in code[0]. It may take waitMs. */
    static JSONObject screens(Context c, JSONObject o, int waitMs, int[] code) throws Exception { return asked(c, Screens.PAGE, o, waitMs, code); }
    /** (1.44) The same for the lyrics' way (Lyrics.java). */
    static JSONObject lyrics(Context c, JSONObject o, int waitMs, int[] code) throws Exception { return asked(c, Lyrics.PAGE, o, waitMs, code); }
    private static JSONObject asked(Context c, String page, JSONObject o, int waitMs, int[] code) throws Exception {
        String id = UUID.randomUUID().toString(), key = prefs(c).getString("key", null);
        String[] got = new String[1];
        code[0] = now(c, page, o.put("id", id).toString(), waitMs, got, new StringBuilder());
        if (code[0] != OK || got[0] == null || key == null) return null;
        JSONObject r = new JSONObject(Seal.open(key, new JSONObject(got[0]).optString("r")));
        if (id.equals(r.optString("for"))) return r;
        code[0] = UNREACHABLE; return null;   // an old answer sent again by someone else
    }

    /** (1.24) A speed camera file to the car (Cams.java), or with null the question what it has: its answer, or null and why in code[0]. */
    static JSONObject cams(Context c, byte[] file, int[] code) throws Exception {
        String id = UUID.randomUUID().toString(), url = prefs(c).getString("url", null), key = prefs(c).getString("key", null);
        code[0] = NOT_PAIRED;
        if (url == null || key == null) return null;
        byte[] head = (new JSONObject().put("id", id).put("cams", file == null ? "ask" : "put") + "\n").getBytes(StandardCharsets.UTF_8), all = head;
        if (file != null) { all = Arrays.copyOf(head, head.length + file.length); System.arraycopy(file, 0, all, head.length, file.length); }
        String[] got = new String[1];
        code[0] = over(c, url + Cams.PAGE, Seal.seal(key, all), file == null ? 3000 : 30000, got, new StringBuilder());
        if (code[0] != OK || got[0] == null) return null;
        JSONObject r = new JSONObject(Seal.open(key, new JSONObject(got[0]).optString("r")));
        if (id.equals(r.optString("for"))) return r;
        code[0] = UNREACHABLE; return null;   // an old answer sent again by someone else
    }

    private static JSONObject photo(Context c, Object from) {
        JSONObject o = from == null ? null : Photo.of(c, from);
        if (from != null) Note.add(c, o == null ? "picture: not readable" : "picture: " + o.optInt("w") + " x " + o.optInt("h"));
        return o;   // null: left out of the JSON
    }

    private interface Json { JSONObject make() throws Exception; }

    private static void put(Context context, Json what, Done done) {
        Context c = context.getApplicationContext();
        QUEUE.execute(() -> {
            int code = UNREACHABLE;
            try {
                List<String> notes = Note.unsent(c);
                JSONObject o = what.make().put("id", UUID.randomUUID().toString()).put("log", new JSONArray(notes));
                long t = System.currentTimeMillis();
                StringBuilder way = new StringBuilder();
                code = now(c, "/msg/send", o.toString(), 3000, null, way);
                // a car's helper before 0.15.4 takes 16 KB: again without the pictures
                if (code == TOO_LONG) { o.remove("emoji"); o.remove("photo"); code = now(c, "/msg/send", o.toString(), 3000, null, way.append(", too long with its pictures, ")); }
                if (code == OK) Note.sent(c, notes);
                // a call says the same every 4 s: written the first time, when it fails and at its end
                String call = o.optString("call"), kind = o.optString("app") + (call.isEmpty() ? "" : " call " + call);
                if (!call.equals("ring") || code != OK || !kind.equals(lastKind)) Note.add(c, "send " + kind + ": " + NAMES[code] + ", " + way + ", " + (System.currentTimeMillis() - t) + " ms");
                lastKind = code == OK ? kind : null;
            } catch (Exception e) { /* said as unreachable */ }
            if (done != null) done.result(code);
        });
    }

    private static String cut(String s, int n) { return s == null ? "" : s.length() > n ? s.substring(0, n) : s; }

    private static final String[] NAMES = { "reached the car", "not paired", "no Wi-Fi", "car not reached", "off in the car", "another key", "too long for the car", "its Phone link screen is not open", "the car's helper is too old", "wrong digits", "wrong digits too often", "the registered car, found again" };
    private static String lastKind;

    /** way: the connections the phone had and the one that worked, no address. */
    private static int now(Context c, String path, String json, int readMs, String[] answer, StringBuilder way) throws Exception {
        String url = prefs(c).getString("url", null), key = prefs(c).getString("key", null);
        if (url == null || key == null) return NOT_PAIRED;
        return over(c, url + path, Seal.seal(key, json).getBytes(StandardCharsets.US_ASCII), readMs, answer, way);
    }
    /** To the car over each connection that may lead to it. body null: only asks whether it is there. */
    private static int over(Context c, String to, byte[] body, int readMs, String[] answer, StringBuilder way) throws Exception {
        ConnectivityManager cm = c.getSystemService(ConnectivityManager.class);
        int code = NO_WIFI, wifi = 0, other = 0;
        // the car's Wi-Fi may have no internet: the phone's own traffic then goes over mobile data, so the Wi-Fi is named
        for (Network n : cm.getAllNetworks()) {
            NetworkCapabilities caps = cm.getNetworkCapabilities(n);
            if (caps == null || !caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) { other++; continue; }
            code = twice(n, to, body, readMs, answer);
            if (code != UNREACHABLE) { way.append("by Wi-Fi"); return code; }
            wifi++;
        }
        // the car on this phone's own hotspot: no network of the phone's, only one of its interfaces
        boolean direct = inNetwork(new URL(to).getHost());
        way.append(direct ? "by hotspot or Wi-Fi Direct" : "none in the car's network").append(" (Wi-Fi ").append(wifi).append(", other ").append(other).append(')');
        return direct ? twice(null, to, body, readMs, answer) : code;
    }

    /** Whether the car's address is in a network the phone is in: quick, but another network can have the same numbers. */
    static boolean maybeNear(Context c) { try { String url = prefs(c).getString("url", null); return url != null && inNetwork(new URL(url).getHost()); } catch (Exception e) { return false; } }

    /** (1.8, the user: "it says connected though it is not") Whether the car answers now: OK, OFF (messages switched off there), or
     *  why not. Asks for a page that the car does not have, so nothing changes there. Waits up to 3 s: not on the screen's thread. */
    static int reach(Context c) {
        String url = prefs(c).getString("url", null);
        if (!paired(c) || url == null) return NOT_PAIRED;
        int r;
        try { r = over(c, url + "/msg/here", null, 3000, null, new StringBuilder()); } catch (Exception e) { r = UNREACHABLE; }
        return (r == UNREACHABLE || r == NO_WIFI) && Moved.look(c, Screens.open) == Moved.FOUND ? OK : r;
    }
    static boolean near(Context c) { int r = reach(c); return r == OK || r == OFF; }
    private static final ExecutorService LOOK = Executors.newSingleThreadExecutor();
    static void look(Context context, Done done) { Context c = context.getApplicationContext(); LOOK.execute(() -> done.result(reach(c))); }

    /** Whether one of the phone's own connections (Wi-Fi, its hotspot, Wi-Fi Direct) is in the car's network. */
    private static boolean inNetwork(String host) throws Exception {
        int car = ByteBuffer.wrap(InetAddress.getByName(host).getAddress()).getInt();
        for (NetworkInterface i : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!i.isUp() || i.isLoopback()) continue;
            for (InterfaceAddress a : i.getInterfaceAddresses()) {
                int bits = a.getNetworkPrefixLength();
                if (a.getAddress() instanceof Inet4Address && bits >= 16 && bits <= 30 && (ByteBuffer.wrap(a.getAddress().getAddress()).getInt() ^ car) >>> (32 - bits) == 0) return true;
            }
        }
        return false;
    }

    private static String read(InputStream in) throws java.io.IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[2048];
        for (int n; o.size() < 131072 && (n = in.read(b)) > 0; ) o.write(b, 0, n);
        return new String(o.toByteArray(), StandardCharsets.UTF_8);
    }

    private static int twice(Network n, String url, byte[] body, int readMs, String[] answer) {
        int code = post(n, url, body, readMs, answer);
        return code == UNREACHABLE && answer == null && body != null ? post(n, url, body, readMs, null) : code;
    }

    /** answer: gets what the car says with OK; null when it does not matter. */
    private static int post(Network n, String url, byte[] body, int readMs, String[] answer) {
        HttpURLConnection h = null;
        try {
            URL to = new URL(url);
            h = (HttpURLConnection) (n == null ? to.openConnection(Proxy.NO_PROXY) : n.openConnection(to, Proxy.NO_PROXY));
            h.setConnectTimeout(2000); h.setReadTimeout(readMs); h.setInstanceFollowRedirects(false);
            if (body != null) { h.setRequestMethod("POST"); h.setDoOutput(true); h.setFixedLengthStreamingMode(body.length); h.setRequestProperty("Content-Type", "text/plain"); try (OutputStream o = h.getOutputStream()) { o.write(body); } }
            int r = h.getResponseCode();
            if (r == 200) { if (answer != null) answer[0] = read(h.getInputStream()); return OK; }
            if (body == null && r == 404) return OK;
            if (r == 404 && (url.endsWith(Screens.PAGE) || url.endsWith(Cams.PAGE))) return OLD;   // a car's helper before 0.15.15, 0.15.30
            if (r == 413) return TOO_LONG;
            if (r != 403) return UNREACHABLE;
            byte[] b = new byte[200];
            int got = h.getErrorStream() == null ? 0 : h.getErrorStream().read(b);
            return got > 0 && new String(b, 0, got, StandardCharsets.UTF_8).contains("\"key\"") ? WRONG_KEY : OFF;
        } catch (java.io.IOException e) { return UNREACHABLE; } finally { if (h != null) h.disconnect(); }
    }
}
