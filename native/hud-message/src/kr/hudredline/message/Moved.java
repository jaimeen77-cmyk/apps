package kr.hudredline.message;

import android.content.Context;
import android.net.Network;
import android.os.SystemClock;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

/** (1.42, the user: "Android Auto is connected, but the app does not link with the car") The registered car answers at another
 *  address than the one kept with its key: it is looked for in the network the phone is in now, and its new address is kept once
 *  it has proved to hold the same key. Nothing is registered anew. In the background only the one that gives out the Wi-Fi and the
 *  neighbours on this phone's own hotspot are asked; all of a Wi-Fi's addresses only while the app is on the screen or (1.45)
 *  Android Auto is connected. */
final class Moved {
    static final int NO = 0, LOOKING = 1, FOUND = 2;
    private static final long EVERY_MS = 20000;
    static final int MOST = 18, ALL_EACH = 3;   // about 6 minutes in one network: the car's side may start late

    /** Where to look and who is there; replaced in the test. */
    interface Around {
        void places(Context c, Map<String, Network> first, Map<String, Network> rest);
        List<Pair.Found> cars(Map<String, Network> where, boolean first);
        boolean ours(Pair.Found car, String key);
    }
    static Around around = new Around() {
        @Override public void places(Context c, Map<String, Network> first, Map<String, Network> rest) { Pair.places(c, first, rest); }
        @Override public List<Pair.Found> cars(Map<String, Network> where, boolean first) { return Pair.cars(where, first); }
        @Override public boolean ours(Pair.Found car, String key) { return Pair.ours(car, key); }
    };

    private static String network = "";
    private static int tries;
    private static long at = -EVERY_MS;

    /** A Wi-Fi came, or the app was opened: all tries again. */
    static synchronized void again() { tries = 0; at = -EVERY_MS; }

    /** NO: no network a car could be in, or looked for often enough there. LOOKING: not found yet. FOUND: its new address is kept. */
    static synchronized int look(Context c, boolean open) {
        String key = Car.prefs(c).getString("key", null);
        if (key == null) return NO;
        Map<String, Network> first = new LinkedHashMap<>(), rest = new LinkedHashMap<>();
        around.places(c, first, rest);
        rest.keySet().removeAll(first.keySet());
        TreeSet<String> nets = new TreeSet<>(first.keySet());
        rest.keySet().forEach(ip -> nets.add(ip.substring(0, ip.lastIndexOf('.'))));
        if (!nets.toString().equals(network)) { network = nets.toString(); again(); }
        if (!open) rest.values().removeIf(n -> n != null);
        if (first.isEmpty() && rest.isEmpty() || tries >= MOST) return NO;
        long now = SystemClock.elapsedRealtime();
        if (now - at < EVERY_MS) return LOOKING;
        if (tries++ % ALL_EACH != 0) rest.values().removeIf(n -> n != null);
        boolean found = take(c, key, first, true) || take(c, key, rest, false);
        at = SystemClock.elapsedRealtime();
        return found ? FOUND : LOOKING;
    }
    private static boolean take(Context c, String key, Map<String, Network> where, boolean first) {
        if (where.isEmpty()) return false;
        for (Pair.Found f : around.cars(where, first)) if (take(c, f, key)) return true;
        return false;
    }
    /** The car's address kept when it is the registered one. */
    static boolean take(Context c, Pair.Found f, String key) {
        if (f == null || f.url == null || key == null || f.code != Car.OK && f.code != Car.CLOSED || !around.ours(f, key)) return false;
        boolean other = !f.url.equals(Car.prefs(c).getString("url", null));
        if (!Car.register(c, f.url, key)) return false;
        if (other) { Car.prefs(c).edit().putLong("wifiAt", System.currentTimeMillis()).remove("metAt").apply(); Note.add(c, "the car has another address now: found again"); }
        return true;
    }
}
