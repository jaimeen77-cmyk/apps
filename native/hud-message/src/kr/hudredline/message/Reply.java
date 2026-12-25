package kr.hudredline.message;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** (1.5) Answers a message through its own notification's reply action, as the phone's notification shade and a watch do:
 *  KakaoTalk or the text message app sends it. Kept in memory only, for the last messages. A notification without such an
 *  action, or a text from a business, is told to the car as one that cannot be answered. */
final class Reply {
    static final String TEST = "test";
    private static final int KEEP = 40;
    // bulk and automatic texts, which take no answer: marked by the carriers or by law, or a one-time code
    private static final Pattern BULK = Pattern.compile("^\\s*[\\[(]\\s*(web|국제|국외)\\s*발신|^\\s*[\\[(<]?\\s*광고\\s*[\\])>]|무료\\s*(수신)?\\s*거부|수신\\s*거부|인증\\s*(번호|코드)|verification code", Pattern.CASE_INSENSITIVE);
    // 15xx-18xx service numbers, 080 / 060, and short numbers: not a person's phone
    private static final Pattern SERVICE = Pattern.compile("1[5-8]\\d{6}|0[68]0\\d{6,8}|\\d{3,6}");

    private static final class Way {
        PendingIntent go; RemoteInput[] in; RemoteInput words; String key, chat, why, alone;
    }
    private static final Map<String, Way> ways = new LinkedHashMap<String, Way>() {
        @Override protected boolean removeEldestEntry(Map.Entry<String, Way> e) { return size() > KEEP; }
    };
    // the chat each notification shows now
    private static final Map<String, String> chats = new LinkedHashMap<String, String>() {
        @Override protected boolean removeEldestEntry(Map.Entry<String, String> e) { return size() > 100; }
    };

    /** Whether this message can be answered from the car; its way of answering is then kept under the token. */
    static synchronized boolean keep(Context c, String token, String key, String app, String chat, String who, String text, Notification n) {
        Way w = new Way();
        // the chat's own id when the app gives one
        w.alone = app.equals("kakao") && chat.equals(who) && !who.isEmpty() ? who : null;
        w.key = key; w.chat = n.getShortcutId() != null ? n.getShortcutId() : chat;
        chats.put(key, w.chat);
        if (!Car.prefs(c).getBoolean("reply", true)) w.why = "replies switched off";
        else if (app.equals("sms") && takesNone(who, text)) w.why = "no reply to a business text";
        else if (!find(n, w)) w.why = "no reply action";
        else if (Build.VERSION.SDK_INT >= 31 && w.go.isImmutable()) { w.go = null; w.why = "its reply action takes no text"; }
        ways.remove(token); ways.put(token, w);
        return w.go != null;
    }

    static boolean takesNone(String who, String text) { return BULK.matcher(text).find() || SERVICE.matcher(who.replaceAll("[\\s()+-]", "")).matches(); }

    /** (1.11) The token of the newest message in the chat with this person alone that can be answered; null: none, or two chats
     *  with someone of that name, where it could go to the wrong one. */
    static synchronized String to(String who) {
        String token = null, chat = null;
        for (Map.Entry<String, Way> e : ways.entrySet()) {
            Way w = e.getValue();
            if (w.go == null || w.alone == null || !w.alone.equals(who) || !w.chat.equals(chats.get(w.key))) continue;
            if (chat != null && !chat.equals(w.chat)) return null;
            token = e.getKey(); chat = w.chat;
        }
        return token;
    }

    /** For the notes: no name, no text. */
    static synchronized String why(String token) { Way w = ways.get(token); return w == null || w.why == null ? "can be answered" : w.why; }

    private static boolean find(Notification n, Way w) {
        List<Notification.Action> all = new ArrayList<>();
        if (n.actions != null) for (Notification.Action a : n.actions) all.add(a);
        all.addAll(new Notification.WearableExtender(n).getActions());
        // one that says it is the reply first, then any that takes words
        for (int pass = 0; pass < 2; pass++) for (Notification.Action a : all) {
            boolean says = Build.VERSION.SDK_INT >= 28 && a.getSemanticAction() == Notification.Action.SEMANTIC_ACTION_REPLY;
            if ((says || pass == 1) && take(w, a.actionIntent, a.getRemoteInputs())) return true;
        }
        Notification.CarExtender.UnreadConversation u = new Notification.CarExtender(n).getUnreadConversation();
        return u != null && u.getRemoteInput() != null && take(w, u.getReplyPendingIntent(), new RemoteInput[] { u.getRemoteInput() });
    }
    private static boolean take(Way w, PendingIntent go, RemoteInput[] in) {
        if (go == null || in == null) return false;
        for (RemoteInput i : in) if (i.getAllowFreeFormInput()) { w.go = go; w.in = in; w.words = i; return true; }
        return false;
    }

    /** True when the phone handed the words to the messenger. What the messenger then does is not told. */
    static synchronized boolean send(Context c, String token, String text) {
        if (token.startsWith(TEST)) { Note.add(c, "reply: the test's, nothing sent"); return true; }
        Way w = ways.get(token);
        String no = w == null ? "its message is not known any more" : w.go == null ? w.why : text.isEmpty() ? "no text"
                // the notification now shows another chat: its action may answer that one
                : !w.chat.equals(chats.get(w.key)) ? "its notification shows another chat now" : !Car.prefs(c).getBoolean("reply", true) ? "replies switched off" : null;
        if (no != null) { Note.add(c, "reply: not sent, " + no); return false; }
        try {
            Intent i = new Intent();
            Bundle b = new Bundle();
            b.putCharSequence(w.words.getResultKey(), text);
            RemoteInput.addResultsToIntent(w.in, i, b);
            if (Build.VERSION.SDK_INT >= 28) RemoteInput.setResultsSource(i, RemoteInput.SOURCE_FREE_FORM_INPUT);
            w.go.send(c, 0, i);
            Note.add(c, "reply: handed to the messenger, " + text.length() + " letters");
            return true;
        } catch (PendingIntent.CanceledException | RuntimeException e) { Note.add(c, "reply: not sent, " + e.getClass().getSimpleName()); return false; }
    }
}
