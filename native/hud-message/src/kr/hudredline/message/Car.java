package kr.hudredline.message;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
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
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/** The paired car: its address and key, and sending one message to it. Nothing is kept or sent anywhere else. */
final class Car {
    static final int OK = 0, NOT_PAIRED = 1, NO_WIFI = 2, UNREACHABLE = 3, OFF = 4, WRONG_KEY = 5, TOO_LONG = 6;
    private static final ExecutorService QUEUE = Executors.newSingleThreadExecutor();

    interface Done { void result(int code); }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("car", Context.MODE_PRIVATE); }

    static boolean paired(Context c) { return prefs(c).getString("key", null) != null; }

    /** redlinemsg://pair?u=http://192.168.x.x:18889&k=KEY; only a private IPv4 address is taken. */
    static boolean pair(Context c, Uri link) {
        String u = link.getQueryParameter("u"), k = link.getQueryParameter("k");
        if (u == null || k == null || !k.matches("[\\w-]{43}")
                || !u.matches("http://(10\\.\\d{1,3}|192\\.168|172\\.(1[6-9]|2\\d|3[01]))\\.\\d{1,3}\\.\\d{1,3}:\\d{2,5}")) return false;
        prefs(c).edit().putString("url", u).putString("key", k).apply();
        return true;
    }

    /** same: the same for a message told again, with the picture that came later. picture: where it is (Photo.in), or null. */
    static void send(Context context, String app, String who, String room, String text, String same, Object picture, Done done) {
        put(context, () -> new JSONObject().put("app", app).put("who", cut(who, 60)).put("room", cut(room, 60)).put("text", cut(text, 1000)).put("emoji", Emoji.of(who, room, text)).put("same", same).put("photo", photo(context, picture)), done);
    }

    /** A call that rings (on), or is answered or over. */
    static void call(Context context, String app, String who, boolean video, boolean on, Done done) {
        put(context, () -> new JSONObject().put("call", on ? "ring" : "end").put("app", app).put("who", cut(who, 60)).put("video", video).put("emoji", Emoji.of(who)), done);
    }

    /** The calendar's next days (Plan.java), only when the car's address is in a network this phone is in now.
     *  Switched off in the app: an empty list, and the car deletes its own. */
    static void plan(Context context, Done done) {
        Context c = context.getApplicationContext();
        QUEUE.execute(() -> {
            boolean near = false;
            try { String url = prefs(c).getString("url", null); near = url != null && inNetwork(new URL(url).getHost()); } catch (Exception e) { /* not near */ }
            if (!near) { if (done != null) done.result(NO_WIFI); return; }
            put(c, () -> new JSONObject().put("app", "plan").put("plan", Plan.on(c) ? Plan.read(c, System.currentTimeMillis(), ZoneId.systemDefault()) : new JSONArray()), code -> {
                if (code == OK) prefs(c).edit().putLong("planAt", System.currentTimeMillis()).apply();
                if (done != null) done.result(code);
            });
        });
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
                code = now(c, o.toString(), way);
                // a car's helper before 0.15.4 takes 16 KB: again without the pictures
                if (code == TOO_LONG) { o.remove("emoji"); o.remove("photo"); code = now(c, o.toString(), way.append(", too long with its pictures, ")); }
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

    private static final String[] NAMES = { "reached the car", "not paired", "no Wi-Fi", "car not reached", "off in the car", "another key", "too long for the car" };
    private static String lastKind;

    /** way: the connections the phone had and the one that worked, no address. */
    private static int now(Context c, String json, StringBuilder way) throws Exception {
        String url = prefs(c).getString("url", null), key = prefs(c).getString("key", null);
        if (url == null || key == null) return NOT_PAIRED;
        byte[] body = Seal.seal(key, json).getBytes(StandardCharsets.US_ASCII);
        ConnectivityManager cm = c.getSystemService(ConnectivityManager.class);
        int code = NO_WIFI, wifi = 0, other = 0;
        // the car's Wi-Fi may have no internet: the phone's own traffic then goes over mobile data, so the Wi-Fi is named
        for (Network n : cm.getAllNetworks()) {
            NetworkCapabilities caps = cm.getNetworkCapabilities(n);
            if (caps == null || !caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) { other++; continue; }
            code = twice(n, url, body);
            if (code != UNREACHABLE) { way.append("by Wi-Fi"); return code; }
            wifi++;
        }
        // the car on this phone's own hotspot: no network of the phone's, only one of its interfaces
        boolean direct = inNetwork(new URL(url).getHost());
        way.append(direct ? "by hotspot or Wi-Fi Direct" : "none in the car's network").append(" (Wi-Fi ").append(wifi).append(", other ").append(other).append(')');
        return direct ? twice(null, url, body) : code;
    }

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

    private static int twice(Network n, String url, byte[] body) {
        int code = post(n, url, body);
        return code == UNREACHABLE ? post(n, url, body) : code;
    }

    private static int post(Network n, String url, byte[] body) {
        HttpURLConnection h = null;
        try {
            URL to = new URL(url + "/msg/send");
            h = (HttpURLConnection) (n == null ? to.openConnection(Proxy.NO_PROXY) : n.openConnection(to, Proxy.NO_PROXY));
            h.setConnectTimeout(3000); h.setReadTimeout(3000); h.setRequestMethod("POST"); h.setDoOutput(true);
            h.setInstanceFollowRedirects(false); h.setFixedLengthStreamingMode(body.length); h.setRequestProperty("Content-Type", "text/plain");
            try (OutputStream o = h.getOutputStream()) { o.write(body); }
            int r = h.getResponseCode();
            if (r == 200) return OK;
            if (r == 413) return TOO_LONG;
            if (r != 403) return UNREACHABLE;
            byte[] b = new byte[200];
            int got = h.getErrorStream() == null ? 0 : h.getErrorStream().read(b);
            return got > 0 && new String(b, 0, got, StandardCharsets.UTF_8).contains("\"key\"") ? WRONG_KEY : OFF;
        } catch (java.io.IOException e) { return UNREACHABLE; } finally { if (h != null) h.disconnect(); }
    }
}
