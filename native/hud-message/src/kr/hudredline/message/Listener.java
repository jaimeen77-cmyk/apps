package kr.hudredline.message;

import android.app.Notification;
import android.app.Person;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Parcelable;
import android.provider.Telephony;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** KakaoTalk's and the text message app's notifications, read as the phone shows them, to the car; calls: Calls. All others
 *  are left alone. */
public final class Listener extends NotificationListenerService {
    static final String KAKAO = "com.kakao.talk";
    private static final List<String> SMS = Arrays.asList("com.samsung.android.messaging", "com.google.android.apps.messaging", "com.android.mms");
    // the last message of each notification: apps post the same one again when something else about it changes
    private final Map<String, String> seen = new LinkedHashMap<String, String>() {
        @Override protected boolean removeEldestEntry(Map.Entry<String, String> e) { return size() > 100; }
    };

    private static final String PICTURE = "\nwith its picture";
    private Calls calls;
    private Plan plan;
    private Link link;

    @Override public void onCreate() { super.onCreate(); Note.tidy(this); calls = new Calls(this); link = new Link(this); plan = new Plan(this, link); link.met = plan::met; }
    @Override public void onListenerConnected() { Note.add(this, "notification access on"); calls.listen(); plan.listen(); link.listen(); }
    @Override public void onListenerDisconnected() { Note.add(this, "notification access off"); calls.close(); plan.close(); link.close(); }
    @Override public void onDestroy() { calls.close(); plan.close(); link.close(); super.onDestroy(); }
    @Override public void onNotificationRemoved(StatusBarNotification s) { calls.removed(s.getKey()); }
    @Override public void onNotificationPosted(StatusBarNotification s) {
        plan.nudge(); link.nudge(); Update.nudge(this);
        String pkg = s.getPackageName(), app = KAKAO.equals(pkg) ? "kakao" : SMS.contains(pkg) || pkg.equals(Telephony.Sms.getDefaultSmsPackage(this)) ? "sms" : null;
        Notification n = s.getNotification();
        if (n == null || calls.posted(s.getKey(), pkg, KAKAO.equals(pkg), n)) return;
        if (app == null || !Car.paired(this)) return;
        SharedPreferences p = Car.prefs(this);
        if (!p.getBoolean(app, true)) return;
        String what = app + " notification";
        if ( (n.flags & (Notification.FLAG_GROUP_SUMMARY | Notification.FLAG_ONGOING_EVENT)) != 0) { Note.add(this, what + ": left out, a summary or a running one"); return; }
        Bundle x = n.extras;
        String who = str(x, Notification.EXTRA_TITLE), text = str(x, Notification.EXTRA_BIG_TEXT), room = str(x, Notification.EXTRA_CONVERSATION_TITLE);
        if (text.isEmpty()) text = str(x, Notification.EXTRA_TEXT);
        if (room.isEmpty()) room = str(x, Notification.EXTRA_SUB_TEXT);
        long when = n.when;
        Uri image = null; String kinds = "";
        Parcelable[] all = x.getParcelableArray(Notification.EXTRA_MESSAGES);
        if (all != null && all.length > 0) {
            List<Notification.MessagingStyle.Message> list = Notification.MessagingStyle.Message.getMessagesFromBundleArray(all);
            if (!list.isEmpty()) {
                Notification.MessagingStyle.Message m = list.get(list.size() - 1);
                for (Notification.MessagingStyle.Message i : list.subList(Math.max(0, list.size() - 3), list.size())) kinds += " " + (i.getDataUri() == null ? "words" : i.getDataMimeType() + " " + i.getDataUri().getScheme());
                CharSequence from = m.getSender();
                if (Build.VERSION.SDK_INT >= 28) { Person person = m.getSenderPerson(); if (person != null) from = person.getName(); }
                if (from == null) { Note.add(this, what + ": left out, written by the phone's own user"); return; }
                who = from.toString(); when = m.getTimestamp();
                if (m.getText() != null) text = m.getText().toString();
                if (m.getDataUri() != null && !String.valueOf(m.getDataMimeType()).matches("(audio|video|text)/.*")) image = m.getDataUri();
            }
        }
        Object picture = Photo.in(n, image);
        if (picture != null) what += image != null ? ", a picture with the message" : ", a picture";
        if (who.isEmpty() && text.isEmpty()) { Note.add(this, what + ": left out, no name and no text"); return; }
        String same = who + "\n" + text + "\n" + when;
        String token = Integer.toHexString((s.getKey() + same).hashCode());
        // before the look at whether it is new: posted again, its reply action may be a new one
        boolean reply = Reply.keep(this, token, s.getKey(), app, room.isEmpty() ? who : room, who, text, n);
        // the same again: only when it has its picture now and had none before
        synchronized (seen) {
            String had = seen.get(s.getKey());
            if ((same + PICTURE).equals(had) || same.equals(had) && picture == null) return;
            seen.put(s.getKey(), picture == null ? same : same + PICTURE);
        }
        Note.add(this, what + ": name " + who.length() + " letters, text " + text.length() + (all != null && all.length > 0 ? ", as a chat" : "") + ", " + Reply.why(token));
        if (Note.on(this)) Note.add(this, "pictures in it: " + Photo.places(n) + (kinds.isEmpty() ? "" : "; last messages:" + kinds));
        Car.send(this, app, who, room, app.equals("kakao") ? Kakao.emoji(text) : text, token, picture, reply, null);
    }

    private static String str(Bundle b, String k) { CharSequence v = b.getCharSequence(k); return v == null ? "" : v.toString().trim(); }
}
