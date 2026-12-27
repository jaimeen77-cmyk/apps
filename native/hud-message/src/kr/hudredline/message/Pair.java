package kr.hudredline.message;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.RouteInfo;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.Proxy;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorCompletionService;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** (1.12, the user: "a way without the QR too") The car found in the phone's own Wi-Fi or hotspot, and its key got with the six
 *  digits on its screen (Digits.java). Nothing leaves that network. */
final class Pair {
    static final int PORT = 18889;
    private static final int KNOWN_MS = 2000, EACH_MS = 700, AT_ONCE = 32;

    /** A car that answers: where, over which connection (null: this phone's hotspot), and whether its Phone link screen is open. */
    static final class Found {
        final String url; final Network net; final int code;
        Found(String url, Network net, int code) { this.url = url; this.net = net; this.code = code; }
    }

    /** code: OK, CLOSED (its screen is not open), OFF, OLD (its helper cannot do it), UNREACHABLE, NO_WIFI. Takes up to about 10 s. */
    static Found find(Context c) {
        // the likely ones first: the car is the one that gives out the Wi-Fi
        Map<String, Network> first = new LinkedHashMap<>(), rest = new LinkedHashMap<>();
        places(c, first, rest);
        if (first.isEmpty() && rest.isEmpty()) return new Found(null, null, Car.NO_WIFI);
        Found a = ask(first, KNOWN_MS);
        if (a != null && a.code == Car.OK) return a;
        rest.keySet().removeAll(first.keySet());
        Found b = ask(rest, EACH_MS);
        if (b != null && (a == null || b.code == Car.OK)) return b;
        return a != null ? a : new Found(null, null, Car.UNREACHABLE);
    }

    static void places(Context c, Map<String, Network> first, Map<String, Network> rest) {
        ConnectivityManager cm = c.getSystemService(ConnectivityManager.class);
        Set<String> taken = new HashSet<>();   // the interfaces of the phone's networks: never a mobile one's neighbours
        for (Network n : cm.getAllNetworks()) {
            LinkProperties l = cm.getLinkProperties(n);
            NetworkCapabilities caps = cm.getNetworkCapabilities(n);
            if (l == null) continue;
            if (l.getInterfaceName() != null) taken.add(l.getInterfaceName());
            if (caps == null || !caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) || caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) continue;
            for (RouteInfo r : l.getRoutes()) if (r.getGateway() instanceof Inet4Address && r.getGateway().isSiteLocalAddress()) first.put(r.getGateway().getHostAddress(), n);
            l.getLinkAddresses().forEach(a -> around(a.getAddress(), a.getPrefixLength(), n, rest));
        }
        try {
            for (NetworkInterface i : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!i.isUp() || i.isLoopback() || i.isPointToPoint() || taken.contains(i.getName()) || i.getName().matches("(v4-)?(rmnet|ccmni|pdp|tun|ppp).*")) continue;
                for (InterfaceAddress a : i.getInterfaceAddresses()) around(a.getAddress(), a.getNetworkPrefixLength(), null, rest);
            }
        } catch (IOException e) { /* the Wi-Fi's alone */ }
    }

    /** The other addresses beside this one: of its network, at most the 256 with the same first three numbers. */
    static void around(InetAddress me, int bits, Network n, Map<String, Network> to) {
        if (!(me instanceof Inet4Address) || !me.isSiteLocalAddress() || bits < 16 || bits > 30) return;
        byte[] b = me.getAddress();
        int mine = b[3] & 255, size = bits < 24 ? 256 : 1 << (32 - bits), from = mine / size * size;
        for (int i = from + 1; i < from + size - 1; i++) if (i != mine) to.put((b[0] & 255) + "." + (b[1] & 255) + "." + (b[2] & 255) + "." + i, n);
    }

    /** The first whose screen is open, else any car that answered, else null. */
    private static Found ask(Map<String, Network> where, int ms) {
        if (where.isEmpty()) return null;
        ExecutorService pool = Executors.newFixedThreadPool(Math.min(AT_ONCE, where.size()));
        ExecutorCompletionService<Found> done = new ExecutorCompletionService<>(pool);
        Found any = null;
        try {
            where.forEach((ip, n) -> done.submit(() -> there("http://" + ip + ":" + PORT, n, ms)));
            for (int i = 0; i < where.size(); i++) {
                Found f = null;
                try { f = done.take().get(); } catch (java.util.concurrent.ExecutionException e) { /* not a car */ }
                if (f != null && f.code == Car.OK) return f;
                if (f != null && (any == null || any.code == Car.OLD)) any = f;
            }
        } catch (InterruptedException e) { Thread.currentThread().interrupt(); } finally { pool.shutdownNow(); }
        return any;
    }

    /** (1.42) Every car that answers there. */
    static List<Found> cars(Map<String, Network> where, boolean first) {
        List<Found> all = Collections.synchronizedList(new ArrayList<>());
        if (where.isEmpty()) return all;
        ExecutorService pool = Executors.newFixedThreadPool(Math.min(AT_ONCE, where.size()));
        try {
            List<Callable<Void>> asks = new ArrayList<>();
            where.forEach((ip, n) -> asks.add(() -> { Found f = there("http://" + ip + ":" + PORT, n, first ? KNOWN_MS : EACH_MS); if (f != null) all.add(f); return null; }));
            pool.invokeAll(asks);
        } catch (InterruptedException e) { Thread.currentThread().interrupt(); } finally { pool.shutdownNow(); }
        return new ArrayList<>(all);
    }
    /** (1.42) Whether this car holds the key: it opens what is sealed with it and answers to that very request. */
    static boolean ours(Found f, String key) {
        try {
            String id = UUID.randomUUID().toString();
            String[] said = new String[1];
            int r = http(f.net, f.url + "/msg/link", Seal.seal(key, new JSONObject().put("link", true).put("id", id).toString()).getBytes(StandardCharsets.US_ASCII), 3000, said);
            return r == 200 && id.equals(new JSONObject(Seal.open(key, new JSONObject(said[0]).optString("r"))).optString("for"));
        } catch (Exception e) { return false; }
    }

    static Found there(String url, Network n, int ms) {
        String[] said = new String[1];
        int r;
        try { r = http(n, url + "/msg/find", null, ms, said); } catch (IOException e) { return null; }
        JSONObject o;
        try { o = new JSONObject(said[0]); } catch (org.json.JSONException e) { o = new JSONObject(); }
        if (r == 200 && "redline".equals(o.optString("hud"))) return new Found(url, n, o.optBoolean("pair") ? Car.OK : Car.CLOSED);
        if (r == 403 && "off".equals(o.optString("error"))) return new Found(url, n, Car.OFF);
        return r == 404 && said[0].isEmpty() ? new Found(url, n, Car.OLD) : null;   // a helper before 0.15.14
    }

    /** The key for the digits, kept when the car gave it. OK, WRONG_CODE, TRIES (too many wrong ones), CLOSED, OFF, UNREACHABLE. */
    static int enter(Context c, Found car, String digits) {
        try {
            Digits mine = new Digits(digits);
            JSONObject o = null;
            // one phone at a time: asked again when another was just before
            for (int i = 0; i < 4 && (o == null || "busy".equals(o.optString("error"))); i++) { if (i > 0) Thread.sleep(500); o = post(car, new JSONObject().put("a", mine.mine())); }
            if (!o.optBoolean("ok")) return why(o);
            String proof = mine.proof(o.getString("b"));
            o = post(car, new JSONObject().put("id", o.getString("id")).put("m", proof));
            if (!o.optBoolean("ok")) return why(o);
            return Car.register(c, car.url, new JSONObject(Seal.open(mine.key(), o.getString("r"))).getString("key")) ? Car.OK : Car.UNREACHABLE;
        } catch (Exception e) { return Car.UNREACHABLE; }
    }
    private static int why(JSONObject o) {
        switch (o.optString("error")) { case "code": return Car.WRONG_CODE; case "tries": return Car.TRIES; case "closed": return Car.CLOSED; case "off": return Car.OFF; default: return Car.UNREACHABLE; }
    }
    private static JSONObject post(Found car, JSONObject o) throws Exception {
        String[] said = new String[1];
        http(car.net, car.url + "/msg/pair", o.toString().getBytes(StandardCharsets.US_ASCII), 5000, said);
        return new JSONObject(said[0]);
    }

    private static int http(Network n, String url, byte[] body, int ms, String[] said) throws IOException {
        URL to = new URL(url);
        HttpURLConnection h = (HttpURLConnection) (n == null ? to.openConnection(Proxy.NO_PROXY) : n.openConnection(to, Proxy.NO_PROXY));
        try {
            h.setConnectTimeout(Math.min(ms, 2000)); h.setReadTimeout(Math.max(ms, 2000)); h.setInstanceFollowRedirects(false); h.setUseCaches(false);
            if (body != null) { h.setRequestMethod("POST"); h.setDoOutput(true); h.setFixedLengthStreamingMode(body.length); h.setRequestProperty("Content-Type", "text/plain"); try (OutputStream o = h.getOutputStream()) { o.write(body); } }
            int r = h.getResponseCode();
            ByteArrayOutputStream all = new ByteArrayOutputStream();
            try (InputStream in = r < 400 ? h.getInputStream() : h.getErrorStream()) {
                byte[] b = new byte[2048];
                for (int k; in != null && all.size() < 8192 && (k = in.read(b)) > 0; ) all.write(b, 0, k);
            }
            said[0] = new String(all.toByteArray(), StandardCharsets.UTF_8);
            return r;
        } finally { h.disconnect(); }
    }
}
