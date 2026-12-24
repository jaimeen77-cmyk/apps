package kr.hudredline.message;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** (1.7, the user: "can the phone app not update by itself?") New versions of this app, from its public repository. Nothing is
 *  sent there. Android 12 and later let an app update itself without asking (PackageInstaller, USER_ACTION_NOT_REQUIRED) once
 *  the user allowed it to install apps; else the phone asks, only while this app is open. Android takes an update only when it
 *  is signed with the same key as the installed app. */
public final class Update extends BroadcastReceiver {
    private static final String FROM = "https://raw.githubusercontent.com/jaimeen77-cmyk/apps/main/native/", NEWS = FROM + "hud-message/latest.json", APK = FROM + "redline-lead/hud-message.apk";
    private static final long CHECK_MS = 6 * 3600000L, NUDGE_MS = 30 * 60000;
    private static final int MOST = 8 << 20;
    private static final ExecutorService QUEUE = Executors.newSingleThreadExecutor();
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static long nudged = -NUDGE_MS;
    static MainActivity front;   // the app's screen while it is seen
    static String said = "";
    static boolean busy;

    /** latest.json: {"code": 8, "name": "1.7", "sha256": "…"}; null: not one. */
    static JSONObject news(String s) {
        try {
            JSONObject o = new JSONObject(s);
            return o.getInt("code") > 0 && o.getString("name").matches("[0-9.]{1,12}") && o.getString("sha256").matches("[0-9a-f]{64}") ? o : null;
        } catch (org.json.JSONException e) { return null; }
    }

    static PackageInfo mine(Context c) { try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0); } catch (android.content.pm.PackageManager.NameNotFoundException e) { throw new IllegalStateException(e); } }
    static boolean silent() { return Build.VERSION.SDK_INT >= 31; }
    static boolean allowed(Context c) { return c.getPackageManager().canRequestPackageInstalls(); }
    static boolean auto(Context c) { return Car.prefs(c).getBoolean("update", true); }

    /** The newer version last heard of, or null. */
    static JSONObject newer(Context c) { JSONObject o = news(Car.prefs(c).getString("updateNews", "")); return o != null && o.optInt("code") > mine(c).versionCode ? o : null; }

    /** The app is opened (soon: at most every 6 hours) or the button is pressed (now). */
    static void check(Context context, boolean now) {
        Context c = context.getApplicationContext();
        if (!now && !due(c)) return;
        if (now) say("확인하는 중", true);
        QUEUE.execute(() -> { boolean ok = ask(c); say(!now ? said : !ok ? "새 버전을 확인하지 못했습니다. 인터넷 연결을 확인하세요." : newer(c) == null ? "최신 버전입니다." : "", false); });
    }
    private static boolean due(Context c) { long ago = System.currentTimeMillis() - Car.prefs(c).getLong("updateAt", 0); return ago < 0 || ago > CHECK_MS; }

    private static boolean ask(Context c) {
        try {
            String s = new String(get(NEWS, 4096), StandardCharsets.UTF_8);
            if (news(s) == null) return false;
            Car.prefs(c).edit().putString("updateNews", s).putLong("updateAt", System.currentTimeMillis()).apply();
            return true;
        } catch (IOException e) { return false; }
    }

    /** From the background, as notifications come: installs by itself where the phone lets it without asking, and not while the
     *  phone is with the car. A version the phone wanted to ask about, or refused, waits for the button. */
    static void nudge(Context context) {
        Context c = context.getApplicationContext();
        long t = SystemClock.elapsedRealtime();
        if (t - nudged < NUDGE_MS || front != null || !silent() || !auto(c) || !allowed(c)) return;
        nudged = t;
        QUEUE.execute(() -> {
            if (due(c)) ask(c);
            JSONObject o = newer(c);
            if (o == null || o.optInt("code") == Car.prefs(c).getInt("updateAsk", 0) || Car.near(c)) return;
            try { install(c, o); } catch (Exception e) { Note.add(c, "update: " + e.getClass().getSimpleName()); }
        });
    }

    /** The button. */
    static void now(Context context) {
        Context c = context.getApplicationContext();
        JSONObject o = newer(c);
        if (o == null || busy) return;
        say("새 버전을 받는 중", true);
        QUEUE.execute(() -> {
            try { install(c, o); say("설치하는 중. 끝나면 앱이 닫힙니다. 다시 열면 새 버전입니다.", true); }
            catch (Exception e) { Note.add(c, "update: " + e.getClass().getSimpleName()); ask(c); say("새 버전을 받지 못했습니다. 잠시 뒤 다시 눌러 주세요.", false); }
        });
    }

    private static void install(Context c, JSONObject o) throws Exception {
        byte[] apk = get(APK, MOST);
        if (!hex(MessageDigest.getInstance("SHA-256").digest(apk)).equals(o.getString("sha256"))) throw new IOException("another file");
        File f = new File(c.getCacheDir(), "update.apk");
        try {
            try (OutputStream w = new FileOutputStream(f)) { w.write(apk); }
            PackageInfo p = c.getPackageManager().getPackageArchiveInfo(f.getPath(), 0);
            if (p == null || !c.getPackageName().equals(p.packageName) || p.versionCode <= mine(c).versionCode) throw new IOException("not an update");
        } finally { f.delete(); }
        PackageInstaller in = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams how = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        how.setAppPackageName(c.getPackageName());
        if (silent()) how.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = in.createSession(how);
        try (PackageInstaller.Session s = in.openSession(id)) {
            try (OutputStream w = s.openWrite("app", 0, apk.length)) { w.write(apk); s.fsync(w); }
            Intent back = new Intent(c, Update.class).putExtra("code", o.getInt("code"));
            // the installer adds its answer to it: mutable
            s.commit(PendingIntent.getBroadcast(c, id, back, PendingIntent.FLAG_UPDATE_CURRENT | (silent() ? PendingIntent.FLAG_MUTABLE : 0)).getIntentSender());
        } catch (Exception e) { try { in.abandonSession(id); } catch (RuntimeException gone) { /* ended already */ } throw e; }
    }

    /** What the phone's installer says. */
    @Override public void onReceive(Context c, Intent i) {
        int status = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        Note.add(c, "update: installer says " + status);
        if (status == PackageInstaller.STATUS_SUCCESS) { say("", false); return; }
        Car.prefs(c).edit().putInt("updateAsk", i.getIntExtra("code", 0)).apply();
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (front != null && ask != null) { say("폰이 물으면 업데이트를 눌러 주세요. 끝나면 앱이 닫힙니다.", false); front.startActivity(ask); return; }
            try { c.getPackageManager().getPackageInstaller().abandonSession(i.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, 0)); } catch (RuntimeException e) { /* ended already */ }
            say("", false);
        } else say(status == PackageInstaller.STATUS_FAILURE_ABORTED ? "설치를 취소했습니다." : "폰이 설치를 막았습니다. 삼성폰은 설정 → 보안 및 개인정보 보호 → 보안 위험 자동 차단을 끄고 다시 눌러 주세요.", false);
    }

    private static void say(String s, boolean works) { MAIN.post(() -> { said = s; busy = works; if (front != null) front.show(); }); }

    private static byte[] get(String url, int most) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        try {
            h.setConnectTimeout(8000); h.setReadTimeout(15000); h.setUseCaches(false);
            if (h.getResponseCode() != 200) throw new IOException("answer " + h.getResponseCode());
            ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384];
            try (InputStream in = h.getInputStream()) { for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > most) throw new IOException("too large"); } }
            return o.toByteArray();
        } finally { h.disconnect(); }
    }
    private static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); return s.toString(); }
}
