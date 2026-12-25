package kr.hudredline.message;

import android.content.Context;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;

/** (1.6, the user: "let me edit them in the app") The ready replies: these three until something is changed, then the user's own.
 *  They go to the car with each message that can be answered; unchanged, the car shows its own, the same three.
 *  (1.11, the user) Those for a declined call are a list of their own. */
final class Phrases {
    static final int MOST = 8, LETTERS = 40;
    static final Phrases MESSAGE = new Phrases("phrases", "전화할게요", "운전 중이에요", "10분 뒤 도착해요"), CALL = new Phrases("declines", "운전 중이라 못 받아요", "곧 전화할게요", "문자로 남겨 주세요");
    private final String key;
    private final List<String> first;
    private Phrases(String key, String... first) { this.key = key; this.first = Arrays.asList(first); }

    /** The rows of the screen, empty ones too. */
    List<String> rows(Context c) {
        List<String> l = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(Car.prefs(c).getString(key, ""));
            for (int i = 0; i < a.length() && i < MOST; i++) l.add(a.getString(i));
            return l;
        } catch (JSONException e) { return new ArrayList<>(first); }
    }
    void keep(Context c, List<String> l) { Car.prefs(c).edit().putString(key, new JSONArray(l).toString()).apply(); }
    void reset(Context c) { Car.prefs(c).edit().remove(key).apply(); }
    boolean changed(Context c) { return Car.prefs(c).contains(key); }

    /** For the car: the written ones; null (left out) while nothing was changed or all are empty. */
    JSONArray own(Context c) {
        if (!changed(c)) return null;
        JSONArray a = new JSONArray();
        for (String s : rows(c)) if (!s.trim().isEmpty()) a.put(s.trim());
        return a.length() == 0 ? null : a;
    }
}
