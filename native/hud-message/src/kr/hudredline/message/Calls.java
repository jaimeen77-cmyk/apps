package kr.hudredline.message;

import android.app.Notification;
import android.app.Person;
import android.content.Context;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.telecom.TelecomManager;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;

/** A phone call or a KakaoTalk call that rings: who, to the car, again every 4 s while it rings, and once when it is over.
 *  Read from the ringing notification only: no access to the calls, the contacts or the call log. */
final class Calls {
    private static final int EVERY_MS = 4000, MOST_MS = 90000;
    private static final List<String> DIALERS = Arrays.asList("com.samsung.android.incallui", "com.samsung.android.dialer", "com.google.android.dialer", "com.android.incallui", "com.android.dialer", "com.android.server.telecom");
    private static final Pattern VIDEO = Pattern.compile("페이스톡|face ?talk|영상", Pattern.CASE_INSENSITIVE), TALK = Pattern.compile("보이스톡|페이스톡|voice ?talk|face ?talk", Pattern.CASE_INSENSITIVE);
    // words of the notification itself, not a name
    private static final Pattern WORDS = Pattern.compile("수신|걸려온|전화가|보이스톡|페이스톡|카카오톡|영상 ?통화|음성 ?통화|incoming|voice ?talk|face ?talk", Pattern.CASE_INSENSITIVE);
    private final Context c;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable again = this::tick;
    private String key, app, who, noted;
    private boolean video, busy;
    private Notification note;
    private long since;

    Calls(Context c) { this.c = c; }

    /** Whether this notification is a call's (then it is not a message, ringing or not). */
    boolean posted(String k, String pkg, boolean kakao, Notification n) {
        String title = str(n, Notification.EXTRA_TITLE), text = str(n, Notification.EXTRA_TEXT);
        boolean call = Notification.CATEGORY_CALL.equals(n.category) || kakao && n.fullScreenIntent != null && TALK.matcher(title + " " + text).find();
        if (!call) return false;
        if (!kakao && !DIALERS.contains(pkg) && !pkg.equals(c.getSystemService(TelecomManager.class).getDefaultDialerPackage())) return true;
        String is = (kakao ? "kakao" : "tel") + " call notification: " + (ringing(n) ? "rings" : "does not ring") + ", type " + n.extras.getInt("android.callType", 0) + ", sound mode " + c.getSystemService(AudioManager.class).getMode() + (n.fullScreenIntent != null ? ", full screen" : "") + ", name " + name(n, title, text).length() + " letters";
        if (!is.equals(noted)) { noted = is; Note.add(c, is); }
        if (!Car.paired(c) || !Car.prefs(c).getBoolean(kakao ? "talk" : "tel", true) || !ringing(n)) { removed(k); return true; }
        if (!k.equals(key)) { end(); since = System.currentTimeMillis(); }
        key = k; app = kakao ? "kakao" : "tel"; note = n; who = name(n, title, text); video = VIDEO.matcher(title + " " + text).find();
        send(true); main.removeCallbacks(again); main.postDelayed(again, EVERY_MS);
        return true;
    }
    void removed(String k) { noted = null; if (k.equals(key)) end(); }

    private void tick() {
        if (key == null) return;
        if (!ringing(note) || System.currentTimeMillis() - since > MOST_MS) { end(); return; }
        if (!busy) send(true);
        main.postDelayed(again, EVERY_MS);
    }
    void end() { if (key == null) return; main.removeCallbacks(again); send(false); key = null; note = null; }
    private void send(boolean on) { busy = true; Car.call(c, app, who, video, on, code -> main.post(() -> busy = false)); }

    /** Coming in and not answered: as the notification says (Android 12+), else as the phone's sound is. */
    private boolean ringing(Notification n) {
        int type = n.extras.getInt("android.callType", 0);
        if (type != 0) return type == 1;
        int mode = c.getSystemService(AudioManager.class).getMode();
        return mode == AudioManager.MODE_RINGTONE || mode == AudioManager.MODE_NORMAL && n.fullScreenIntent != null;
    }
    private static String name(Notification n, String title, String text) {
        if (Build.VERSION.SDK_INT >= 28) {
            Object p = n.extras.getParcelable("android.callPerson");
            if (p instanceof Person && ((Person) p).getName() != null) return ((Person) p).getName().toString();
        }
        for (String s : new String[] { title, text }) if (!s.isEmpty() && !WORDS.matcher(s).find()) return s;
        return title;
    }
    private static String str(Notification n, String k) { Bundle b = n.extras; CharSequence v = b.getCharSequence(k); return v == null ? "" : v.toString().trim(); }
}
