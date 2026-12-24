package kr.hudredline.message;

import android.content.Context;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;

/** (1.6, the user: "let me edit them in the app") The ready replies: these three until something is changed, then the user's own.
 *  They go to the car with each message that can be answered; unchanged, the car shows its own, the same three. */
final class Phrases {
    static final int MOST = 8, LETTERS = 40;
    private static final List<String> FIRST = Arrays.asList("전화할게요", "운전 중이에요", "10분 뒤 도착해요");

    /** The rows of the screen, empty ones too. */
    static List<String> rows(Context c) {
        List<String> l = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(Car.prefs(c).getString("phrases", ""));
            for (int i = 0; i < a.length() && i < MOST; i++) l.add(a.getString(i));
            return l;
        } catch (JSONException e) { return new ArrayList<>(FIRST); }
    }
    static void keep(Context c, List<String> l) { Car.prefs(c).edit().putString("phrases", new JSONArray(l).toString()).apply(); }
    static void reset(Context c) { Car.prefs(c).edit().remove("phrases").apply(); }

    /** For the car: the written ones; null (left out) while nothing was changed or all are empty. */
    static JSONArray own(Context c) {
        if (!Car.prefs(c).contains("phrases")) return null;
        JSONArray a = new JSONArray();
        for (String s : rows(c)) if (!s.trim().isEmpty()) a.put(s.trim());
        return a.length() == 0 ? null : a;
    }
}
