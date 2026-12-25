package kr.hudredline.message;

import android.app.Notification;
import android.app.Person;
import android.content.Context;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.telecom.TelecomManager;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;

/** A phone call or a KakaoTalk call that rings: who, to the car, again every 4 s while it rings, and once when it is over.
 *  Read from the ringing notification; what the driver can do with the call: Decline (1.11).
 *  (1.1, the user: KakaoTalk shows, a phone call does not) See ringing(). A call's notification can also come before the phone says that it rings,
 *  and without the call category: looked at again for some seconds, and once more when the phone's sound turns to ringing
 *  (Android 12+). With no notification to read then, the call still shows, without a name. */
final class Calls {
    private static final int EVERY_MS = 4000, MOST_MS = 90000;
    private static final List<String> DIALERS = Arrays.asList("com.samsung.android.incallui", "com.samsung.android.dialer", "com.google.android.dialer", "com.android.incallui", "com.android.dialer", "com.android.server.telecom", "com.skt.prod.dialer");
    private static final Pattern VIDEO = Pattern.compile("페이스톡|face ?talk|영상", Pattern.CASE_INSENSITIVE), TALK = Pattern.compile("보이스톡|페이스톡|voice ?talk|face ?talk", Pattern.CASE_INSENSITIVE);
    // words of the notification itself, not a name
    private static final Pattern WORDS = Pattern.compile("수신|걸려온|전화가|보이스톡|페이스톡|카카오톡|영상 ?통화|음성 ?통화|incoming|voice ?talk|face ?talk", Pattern.CASE_INSENSITIVE);
    private final Context c;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable again = this::tick;
    private String key, app, who, noted, token;   // token: this call's name for the car (Decline)
    private android.content.BroadcastReceiver ear;
    private boolean video, busy;
    private Notification note;
    private long since;
    private static final Pattern PHONE = Pattern.compile("call|dial|phone|telecom|kakao");
    private static final String NAMELESS = "ringing, no notification";
    private static final int[] LOOK_MS = { 300, 1000, 2500 };
    private final NotificationListenerService all;
    private AudioManager.OnModeChangedListener modes;
    private String waits;          // a call's notification that does not say yet whether it rings
    private Runnable recheck;

    Calls(NotificationListenerService s) { c = s; all = s; }

    /** Told when the phone's sound turns to ringing and back. */
    void listen() {
        if (ear == null) ear = Decline.listen(c, () -> { if (key != null && app.equals("tel")) send(true); });
        if (Build.VERSION.SDK_INT < 31 || modes != null) return;
        modes = mode -> { if (mode == AudioManager.MODE_RINGTONE) look(0); else if (key != null) { main.removeCallbacks(again); tick(); } };
        c.getSystemService(AudioManager.class).addOnModeChangedListener(c.getMainExecutor(), modes);
    }
    void close() {
        if (ear != null) c.unregisterReceiver(ear);
        ear = null;
        if (Build.VERSION.SDK_INT >= 31 && modes != null) c.getSystemService(AudioManager.class).removeOnModeChangedListener(modes);
        modes = null; stopWaiting(); main.removeCallbacksAndMessages(null); end();
    }
    private int mode() { return c.getSystemService(AudioManager.class).getMode(); }

    /** The phone rings: its notification found among those shown, now or a little later; the last time shown without one. */
    private void look(int n) {
        main.postDelayed(() -> {
            if (mode() != AudioManager.MODE_RINGTONE || key != null) return;
            boolean seen = false;
            StringBuilder from = new StringBuilder();
            try {
                for (StatusBarNotification s : all.getActiveNotifications()) {
                    Notification x = s.getNotification(); String pkg = s.getPackageName(); boolean kakao = Listener.KAKAO.equals(pkg);
                    if (posted(s.getKey(), pkg, kakao, x)) { seen = true; if (key != null) return; }
                    if (PHONE.matcher(pkg).find()) from.append(' ').append(pkg);
                }
            } catch (RuntimeException e) { from.append(" not readable"); }
            if (n + 1 < LOOK_MS.length) { look(n + 1); return; }
            Note.add(c, "the phone rings, " + (seen ? "its notification says otherwise or is switched off here" : "no call notification") + "; shown by:" + from);
            // one seen but not taken is switched off here, or KakaoTalk's: left alone
            if (seen || !Car.paired(c) || !Car.prefs(c).getBoolean("tel", true)) return;
            key = NAMELESS; app = "tel"; who = ""; video = false; note = null; since = System.currentTimeMillis(); token = named(key);
            send(true); main.removeCallbacks(again); main.postDelayed(again, EVERY_MS);
        }, LOOK_MS[n]);
    }
    private void stopWaiting() { if (recheck != null) main.removeCallbacks(recheck); recheck = null; waits = null; }
    /** Neither the notification nor the sound says yet that it rings: looked at again. */
    private void wait(String k, String pkg, boolean kakao, Notification n, int i) {
        stopWaiting(); if (i >= LOOK_MS.length) return;
        waits = k; recheck = () -> { recheck = null; take(k, pkg, kakao, n, i + 1); }; main.postDelayed(recheck, LOOK_MS[i]);
    }

    /** Whether this notification is a call's (then it is not a message, ringing or not). */
    boolean posted(String k, String pkg, boolean kakao, Notification n) {
        String title = str(n, Notification.EXTRA_TITLE), text = str(n, Notification.EXTRA_TEXT);
        boolean dialer = !kakao && (DIALERS.contains(pkg) || pkg.equals(c.getSystemService(TelecomManager.class).getDefaultDialerPackage()));
        boolean call = Notification.CATEGORY_CALL.equals(n.category) || kakao && n.fullScreenIntent != null && TALK.matcher(title + " " + text).find()
                || dialer && (n.extras.getInt("android.callType", 0) != 0 || n.fullScreenIntent != null || pkg.contains("incallui") && (n.flags & Notification.FLAG_ONGOING_EVENT) != 0);
        if (!call) return false;
        // another app's: only while the phone itself rings (a dialer not known here)
        if (!kakao && !dialer && mode() != AudioManager.MODE_RINGTONE) { String is = "call notification of " + pkg + ": left out, the phone does not ring"; if (!is.equals(noted)) { noted = is; Note.add(c, is); } return true; }
        take(k, pkg, kakao, n, 0);
        return true;
    }
    private void take(String k, String pkg, boolean kakao, Notification n, int tries) {
        String title = str(n, Notification.EXTRA_TITLE), text = str(n, Notification.EXTRA_TEXT);
        if (k.equals(waits)) stopWaiting();
        String is = (kakao ? "kakao" : "tel " + pkg) + " call notification: " + (ringing(n) ? "rings" : "does not ring") + ", type " + n.extras.getInt("android.callType", 0) + ", sound mode " + mode() + (n.fullScreenIntent != null ? ", full screen" : "") + ", name " + name(n, title, text).length() + " letters";
        if (!is.equals(noted)) { noted = is; Note.add(c, is); }
        if (!Car.paired(c) || !Car.prefs(c).getBoolean(kakao ? "talk" : "tel", true) || !ringing(n)) {
            String before = noted; removed(k); noted = before;
            if (mode() == AudioManager.MODE_NORMAL) wait(k, pkg, kakao, n, tries);
            return;
        }
        if (!k.equals(key)) {
            // the same call, its notification found at last: what the driver is choosing for it stays good
            String same = NAMELESS.equals(key) && !kakao ? token : null;
            if (same == null) end();
            since = System.currentTimeMillis(); token = same == null ? named(k) : same;
        }
        key = k; app = kakao ? "kakao" : "tel"; note = n; who = name(n, title, text); video = VIDEO.matcher(title + " " + text).find();
        send(true); main.removeCallbacks(again); main.postDelayed(again, EVERY_MS);
    }
    void removed(String k) { noted = null; if (k.equals(waits)) stopWaiting(); if (k.equals(key)) end(); }

    private void tick() {
        if (key == null) return;
        if (!(note == null ? mode() == AudioManager.MODE_RINGTONE : ringing(note)) || System.currentTimeMillis() - since > MOST_MS) { end(); return; }
        if (!busy) send(true);
        main.postDelayed(again, EVERY_MS);
    }
    void end() { if (key == null) return; main.removeCallbacks(again); send(false); key = null; note = null; }
    private String named(String k) { return Integer.toHexString((k + since).hashCode()); }
    private void send(boolean on) {
        busy = true;
        if (!on) Decline.over(token);
        int m = mode();
        boolean answered = !on && (m == AudioManager.MODE_IN_CALL || m == AudioManager.MODE_IN_COMMUNICATION);
        Car.call(c, app, who, video, on, answered, on ? Decline.offer(c, token, app, who, note) : null, code -> main.post(() -> busy = false));
    }

    /** Coming in and not answered: when the phone's sound is ringing, whatever the notification's type says. The user's phone (a
     *  Samsung, message.log 2026-12) gives a phone call that rings as type 2, ongoing; KakaoTalk gives 1, incoming. */
    private boolean ringing(Notification n) {
        int type = n.extras.getInt("android.callType", 0);
        int mode = mode();
        if (mode == AudioManager.MODE_RINGTONE) return true;
        if (type != 0) return type == 1;
        return mode == AudioManager.MODE_NORMAL && n.fullScreenIntent != null;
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
