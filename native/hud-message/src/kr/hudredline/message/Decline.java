package kr.hudredline.message;

import android.Manifest;
import android.app.Activity;
import android.app.Notification;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.telecom.TelecomManager;
import android.telephony.SmsManager;
import android.telephony.TelephonyManager;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;
import org.json.JSONException;
import org.json.JSONObject;

/** (1.11, the user: "holding it, not answer but send a message") What the car may do with a call that rings: decline it, answer it,
 *  and send the caller one of the ready texts. A phone call: the phone's own calls to decline and answer, and a text message to the
 *  caller's number. A KakaoTalk call: its notification's own decline button, and a reply in the caller's chat when one of its
 *  notifications can be answered. The number is kept in memory only and never written to the notes or sent to the car. */
final class Decline {
    static final String[] CALLS = { Manifest.permission.ANSWER_PHONE_CALLS, Manifest.permission.READ_PHONE_STATE }, NUMBER = { Manifest.permission.READ_CALL_LOG }, TEXT = { Manifest.permission.SEND_SMS };
    private static final int SENT_MS = 10000;
    // only a Korean mobile phone gets a text: no service number, no landline
    private static final Pattern MOBILE = Pattern.compile("(\\+?82|0)1[016789]\\d{7,8}");
    private static final Pattern NO = Pattern.compile("거절|거부|decline|reject", Pattern.CASE_INSENSITIVE);

    interface Done { void result(boolean ok); }

    private static final class Ring { String app, number, reply; int line = -1; PendingIntent no; boolean declined; }
    private static final Map<String, Ring> rings = new LinkedHashMap<String, Ring>() {
        @Override protected boolean removeEldestEntry(Map.Entry<String, Ring> e) { return size() > 8; }
    };
    private static String live, number;   // the call shown as ringing now; the number the phone gives with it
    private static int line = -1;

    static boolean on(Context c) { return Car.prefs(c).getBoolean("decline", true); }
    static boolean may(Context c, String[] all) { for (String p : all) if (c.checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) return false; return true; }
    static boolean mobile(String n) { return n != null && MOBILE.matcher(n.replaceAll("[\\s()-]", "")).matches(); }

    // ---- what the phone tells of a call
    /** The phone's word that a call comes in, with its number (only with the permission for the call log). told: something new. */
    static BroadcastReceiver listen(Context c, Runnable told) {
        BroadcastReceiver r = new BroadcastReceiver() { @Override public void onReceive(Context x, Intent i) { if (state(i)) told.run(); } };
        c.registerReceiver(r, new IntentFilter(TelephonyManager.ACTION_PHONE_STATE_CHANGED));
        return r;
    }
    static synchronized boolean state(Intent i) {
        String s = i.getStringExtra(TelephonyManager.EXTRA_STATE), n = i.getStringExtra(TelephonyManager.EXTRA_INCOMING_NUMBER);
        if (!TelephonyManager.EXTRA_STATE_RINGING.equals(s)) { number = null; line = -1; return false; }
        if (n == null || n.isEmpty() || n.equals(number)) return false;
        number = n; line = i.getIntExtra("android.telephony.extra.SUBSCRIPTION_INDEX", i.getIntExtra("subscription", -1));
        return true;
    }

    /** What can be done with this call, for the car; null: nothing. Asked again each time the call is told. */
    static synchronized JSONObject offer(Context c, String token, String app, String who, Notification n) {
        live = token;
        if (!on(c)) return null;
        Ring r = rings.get(token);
        if (r == null) rings.put(token, r = new Ring());
        r.app = app;
        boolean tel = app.equals("tel"), text;
        if (tel) {
            if (!may(c, CALLS)) return null;
            if (number != null) { r.number = number; r.line = line; }
            text = mobile(r.number) && may(c, TEXT);
        } else {
            r.no = button(n);
            if (r.no == null) return null;
            r.reply = Reply.to(who); text = r.reply != null;
        }
        return json(token, tel, text, c);
    }
    private static JSONObject json(String token, boolean answer, boolean text, Context c) {
        try { return new JSONObject().put("same", token).put("decline", true).put("answer", answer).put("text", text).put("replies", text ? Phrases.CALL.own(c) : null); } catch (JSONException e) { return null; }
    }
    static synchronized void over(String token) { if (token != null && token.equals(live)) live = null; }

    /** The decline button of a call's notification: Android's own field for it, or the button that says so. */
    static PendingIntent button(Notification n) {
        if (n == null) return null;
        Object p = n.extras.getParcelable("android.declineIntent");
        if (p instanceof PendingIntent) return (PendingIntent) p;
        if (n.actions != null) for (Notification.Action a : n.actions) if (a.title != null && a.actionIntent != null && NO.matcher(a.title).find()) return a.actionIntent;
        return null;
    }

    // ---- what the driver chose
    /** what: answer, decline, or text (declines too when that has not happened yet). Never a call that is being talked on. */
    static void act(Context c, String token, String what, String words, Done done) {
        if (token.startsWith(Reply.TEST)) { trial = null; Note.add(c, "call: the test's, " + what); done.result(true); return; }
        Ring r;
        synchronized (Decline.class) { r = rings.get(token); }
        boolean ok = false;
        try {
            if (r == null || !on(c)) Note.add(c, "call: " + what + " not done, " + (r == null ? "the call is not known any more" : "switched off"));
            else if (what.equals("answer")) ok = answer(c, r, token);
            else if (!decline(c, r, token)) Note.add(c, "call: not declined");
            else if (what.equals("text")) { text(c, r, words, done); return; }
            else ok = true;
        } catch (RuntimeException | PendingIntent.CanceledException e) { Note.add(c, "call: " + what + " not done, " + e.getClass().getSimpleName()); ok = false; }
        done.result(ok);
    }
    private static synchronized boolean rings(String token) { return token.equals(live); }

    private static boolean answer(Context c, Ring r, String token) {
        if (!r.app.equals("tel") || !rings(token) || !may(c, CALLS) || phone(c) != TelephonyManager.CALL_STATE_RINGING) return false;
        c.getSystemService(TelecomManager.class).acceptRingingCall();
        Note.add(c, "call: answered from the car");
        return true;
    }
    /** True when it no longer rings: declined now or before, or the caller gave up. False when it was answered, or cannot be declined. */
    private static boolean decline(Context c, Ring r, String token) throws PendingIntent.CanceledException {
        if (r.declined) return true;
        if (r.app.equals("tel")) {
            if (!may(c, CALLS)) return false;
            int s = phone(c);
            if (s == TelephonyManager.CALL_STATE_OFFHOOK) return false;
            // rings, and it is this one: another caller's call is left alone
            if (s == TelephonyManager.CALL_STATE_RINGING && rings(token) && !c.getSystemService(TelecomManager.class).endCall()) return false;
        } else {
            int m = c.getSystemService(AudioManager.class).getMode();
            if (rings(token)) r.no.send(); else if (m == AudioManager.MODE_IN_COMMUNICATION || m == AudioManager.MODE_IN_CALL) return false;
        }
        r.declined = true;
        Note.add(c, "call: declined from the car");
        return true;
    }
    private static int phone(Context c) { return c.getSystemService(TelephonyManager.class).getCallState(); }

    private static void text(Context c, Ring r, String words, Done done) {
        if (words.isEmpty()) { done.result(false); return; }
        if (!r.app.equals("tel")) { done.result(r.reply != null && Reply.send(c, r.reply, words)); return; }
        if (!mobile(r.number) || !may(c, TEXT)) { Note.add(c, "call: no text, " + (r.number == null ? "no number" : "not a mobile phone, or not allowed")); done.result(false); return; }
        // the phone says whether it went: the car hears that, not only that it was handed over
        String said = c.getPackageName() + ".SENT." + Long.toHexString(System.nanoTime());
        Handler main = new Handler(Looper.getMainLooper());
        BroadcastReceiver[] ear = new BroadcastReceiver[1];
        Runnable late = () -> { if (ear[0] == null) return; c.unregisterReceiver(ear[0]); ear[0] = null; Note.add(c, "call: the phone did not say whether the text went"); };
        ear[0] = new BroadcastReceiver() {
            @Override public void onReceive(Context x, Intent i) {
                if (ear[0] == null) return;
                boolean went = getResultCode() == Activity.RESULT_OK;
                main.removeCallbacks(late); c.unregisterReceiver(this); ear[0] = null;
                Note.add(c, "call: text " + (went ? "sent" : "not sent, " + getResultCode())); done.result(went);
            }
        };
        if (Build.VERSION.SDK_INT >= 33) c.registerReceiver(ear[0], new IntentFilter(said), null, main, Context.RECEIVER_NOT_EXPORTED); else c.registerReceiver(ear[0], new IntentFilter(said), null, main);
        try {
            SmsManager m = manager(c, r.line);
            ArrayList<String> parts = m.divideMessage(words);
            ArrayList<PendingIntent> sent = new ArrayList<>(Collections.nCopies(parts.size(), (PendingIntent) null));
            sent.set(parts.size() - 1, PendingIntent.getBroadcast(c, 0, new Intent(said).setPackage(c.getPackageName()), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_ONE_SHOT));
            main.postDelayed(late, SENT_MS);
            m.sendMultipartTextMessage(r.number, null, parts, sent, null);
        } catch (RuntimeException e) {
            main.removeCallbacks(late);
            if (ear[0] != null) { c.unregisterReceiver(ear[0]); ear[0] = null; }
            throw e;
        }
    }
    /** With two numbers in the phone: from the one that was called. */
    private static SmsManager manager(Context c, int line) {
        if (Build.VERSION.SDK_INT >= 31) { SmsManager m = c.getSystemService(SmsManager.class); return line < 0 ? m : m.createForSubscriptionId(line); }
        return line < 0 ? SmsManager.getDefault() : SmsManager.getSmsManagerForSubscriptionId(line);
    }

    // ---- the test call: rings on the HUD for 24 s, declines and sends nothing
    private static final int TRIAL_MS = 4000, TRIAL_TIMES = 6;
    private static volatile String trial;
    static void test(Context c, Car.Done told) {
        String token = trial = Reply.TEST + Long.toHexString(System.currentTimeMillis());
        ring(c.getApplicationContext(), new Handler(Looper.getMainLooper()), token, 0, told);
    }
    private static void ring(Context c, Handler h, String token, int n, Car.Done told) {
        boolean on = token.equals(trial) && n < TRIAL_TIMES;
        if (!on && trial != null && !token.equals(trial)) return;   // a newer test rings
        Car.call(c, "tel", "시험", false, on, false, on ? json(token, true, true, c) : null, n == 0 ? told : null);
        if (on) h.postDelayed(() -> ring(c, h, token, n + 1, null), TRIAL_MS); else trial = null;
    }
}
