package kr.hudredline.message;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** (1.45, the user: "is it not linked as soon as Android Auto is?") Whether Android Auto shows on a car now, as it tells every app
 *  (what androidx.car.app's CarConnection reads): its state is asked for at the start and each time it says that it changed. */
final class Auto {
    static final String TOLD = "androidx.car.app.connection.action.CAR_CONNECTION_UPDATED", COLUMN = "CarConnectionState";
    static final Uri STATE = Uri.parse("content://androidx.car.app.connection");
    private static final int PROJECTION = 2;
    private static final ExecutorService ASK = Executors.newSingleThreadExecutor();

    static volatile boolean on;

    private final Context c;
    private final Runnable changed;   // on the main thread, only when it changed
    private final Handler main = new Handler(Looper.getMainLooper());
    private BroadcastReceiver told;

    Auto(Context c, Runnable changed) { this.c = c; this.changed = changed; }

    void listen() {
        if (told == null) {
            told = new BroadcastReceiver() { @Override public void onReceive(Context x, Intent i) { look(); } };
            // from another app: exported. It carries nothing, the state is read from Android Auto itself
            if (Build.VERSION.SDK_INT >= 33) c.registerReceiver(told, new IntentFilter(TOLD), Context.RECEIVER_EXPORTED); else c.registerReceiver(told, new IntentFilter(TOLD));
        }
        look();
    }
    void close() { if (told != null) { c.unregisterReceiver(told); told = null; } on = false; }

    private void look() { ASK.execute(() -> { boolean now = read(c); main.post(() -> { if (told == null || on == now) return; on = now; Note.add(c, "Android Auto: " + (now ? "connected" : "not connected")); changed.run(); }); }); }

    /** No Android Auto on this phone, or one that does not say: false. */
    static boolean read(Context c) {
        try (Cursor q = c.getContentResolver().query(STATE, new String[] { COLUMN }, null, null, null)) {
            int i = q == null ? -1 : q.getColumnIndex(COLUMN);
            return i >= 0 && q.moveToNext() && q.getInt(i) == PROJECTION;
        } catch (RuntimeException e) { return false; }
    }
}
