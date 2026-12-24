package kr.hudredline.message;

import android.content.Context;
import android.content.SharedPreferences;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/** What happened to each notification, for finding out where one was lost: seen, left out and why, sent and over which
 *  connection. Never a name, a number or a text, only their lengths. The last lines show in the app; each goes to the car's
 *  message.log with the next message that reaches it. (1.1, the user: nothing piled up) Only while switched on in the app; off,
 *  as at first, nothing is kept, and what was is deleted. */
final class Note {
    private static final int KEEP = 200, SEND = 40;

    static boolean on(Context c) { return Car.prefs(c).getBoolean("note", false); }
    static synchronized void set(Context c, boolean on) { Car.prefs(c).edit().putBoolean("note", on).apply(); tidy(c); }
    /** Off: what 1.0 or an earlier look kept goes. */
    static synchronized void tidy(Context c) { if (!on(c)) Car.prefs(c).edit().remove("log").remove("unsent").apply(); }

    static synchronized void add(Context c, String what) {
        if (!on(c)) return;
        String line = new SimpleDateFormat("MM-dd HH:mm:ss", Locale.US).format(new Date()) + " " + what;
        SharedPreferences p = Car.prefs(c);
        p.edit().putString("log", join(tail(lines(p, "log"), line))).putString("unsent", join(tail(lines(p, "unsent"), line))).apply();
    }
    private static List<String> tail(List<String> l, String line) { l.add(line); return l.size() > KEEP ? l.subList(l.size() - KEEP, l.size()) : l; }
    private static List<String> lines(SharedPreferences p, String key) { String s = p.getString(key, ""); return s.isEmpty() ? new ArrayList<>() : new ArrayList<>(Arrays.asList(s.split("\n"))); }
    private static String join(List<String> l) { return String.join("\n", l); }

    /** The newest first, for the screen. */
    static synchronized List<String> last(Context c, int n) { List<String> l = lines(Car.prefs(c), "log"); Collections.reverse(l); return l.subList(0, Math.min(n, l.size())); }
    static synchronized List<String> unsent(Context c) { List<String> l = lines(Car.prefs(c), "unsent"); return new ArrayList<>(l.subList(0, Math.min(SEND, l.size()))); }
    /** Taken by the car: not sent again. */
    static synchronized void sent(Context c, List<String> done) {
        List<String> l = lines(Car.prefs(c), "unsent"); l.removeAll(done);
        Car.prefs(c).edit().putString("unsent", join(l)).apply();
    }
}
