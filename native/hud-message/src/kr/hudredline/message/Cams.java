package kr.hudredline.message;

import android.content.Context;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** (1.24, the user) A speed camera file of the driver's own, chosen on this phone, to the car: the zip or the speedcam.bin in it, or (1.43)
 *  the public list's CSV, as it is: the car finds out which. The car checks and keeps it (redline-lead/cams.js); this app keeps nothing of it. */
final class Cams {
    static final String PAGE = "/msg/cams";
    static final int PICK = 24;
    private static final int MOST = 16 * 1024 * 1024;   // as cams.js, MAX_BYTES
    private static final ExecutorService WORK = Executors.newSingleThreadExecutor();
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    /** What the car has: null: not known; "" words: none. Main thread only, as all below. */
    static String has;
    static String said = "";
    static boolean good, busy;
    private static boolean asked;

    /** The car is there, or gone: asked once each time it comes. */
    static void there(Context context, boolean on) {
        if (!on) { asked = false; if (!busy) has = null; return; }
        if (asked || busy) return;
        asked = true;
        Context c = context.getApplicationContext();
        WORK.execute(() -> {
            int[] code = { Car.UNREACHABLE }; JSONObject r = null;
            try { r = Car.cams(c, null, code); } catch (Exception e) { /* not known */ }
            JSONObject now = r == null ? null : r.optJSONObject("now");
            // (1.43) the public list, uploaded the same way, on its own line
            JSONObject open = r == null ? null : r.optJSONObject("public");
            String s = code[0] == Car.OLD ? "차의 앱 업데이트 필요" : r == null ? null : open == null ? now == null ? "" : words(now) : "공공데이터 " + brief(open) + (now == null ? "" : "\nspeedcam " + brief(now));
            MAIN.post(() -> { if (asked && !busy) has = s; if (s == null) asked = false; tell(false); });   // no answer: asked again with the next look
        });
    }

    static void send(Context context, Uri from) {
        if (busy) return;
        busy = true; said = "";
        Context c = context.getApplicationContext();
        WORK.execute(() -> {
            String bad, kept = null;
            try {
                byte[] file = read(c, from);
                if (file == null) bad = why("too_large");
                else {
                    int[] code = { Car.UNREACHABLE };
                    JSONObject r = Car.cams(c, file, code);
                    bad = r == null ? unsent(code[0]) : r.optBoolean("ok") ? null : why(r.optString("error"));
                    if (bad == null) kept = r.optBoolean("public") ? "공공데이터 " : "";
                }
            } catch (Exception | OutOfMemoryError e) { bad = "파일을 읽지 못했습니다. 다시 골라 주세요."; }
            String b = bad, k = kept;
            Note.add(c, "speed camera file: " + (b == null ? "sent" : "not sent"));
            MAIN.post(() -> { busy = false; good = b == null; said = good ? k + "파일을 차에 올렸습니다. 바뀐 카메라 개수는 차의 단속 카메라 화면에 나옵니다." : b; asked = false; tell(true); if (good) there(c, true); });
        });
    }
    private static void tell(boolean all) { MainActivity a = Update.front; if (a != null) a.cams(all); }

    /** The file's bytes; null: larger than the car takes. */
    private static byte[] read(Context c, Uri from) throws java.io.IOException {
        try (InputStream in = c.getContentResolver().openInputStream(from)) {
            if (in == null) throw new java.io.IOException("no file");
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > MOST) return null; }
            return o.toByteArray();
        }
    }
    /** The same in a few letters: two of them stand beside the row's name. */
    private static String brief(JSONObject o) {
        String n = String.format(Locale.US, "%,d", o.optInt("count")) + "곳"; int d = o.optInt("date");
        return d == 0 ? n : d / 10000 + "." + d / 100 % 100 + "." + d % 100 + " · " + n;
    }
    private static String words(JSONObject o) {
        int d = o.optInt("date"); String n = String.format(Locale.KOREA, "%,d곳", o.optInt("count"));
        return d == 0 ? n : d / 10000 + "년 " + d / 100 % 100 + "월 " + d % 100 + "일 자료 · " + n;
    }
    private static String why(String error) {
        switch (error) {
            case "not_cams": return "읽을 수 없는 파일입니다. 공공데이터 CSV나 speedcam.bin이 들어 있는 zip을 골라 주세요. 쓰던 목록은 그대로입니다.";
            case "not_csv": return "CSV 파일이 아닙니다. 공공데이터포털에서 CSV로 받아 올려 주세요. 쓰던 목록은 그대로입니다.";
            case "not_all": return "전국 자료가 아닙니다. 전국무인교통단속카메라표준데이터 CSV를 올려 주세요. 쓰던 목록은 그대로입니다.";
            case "broken": return "파일이 깨져 있습니다. 다시 받아서 올려 주세요. 쓰던 목록은 그대로입니다.";
            case "too_large": return "파일이 너무 큽니다. 16MB까지 올릴 수 있습니다. 공공데이터는 CSV로 받아 주세요.";
            default: return "차에 저장하지 못했습니다. 잠시 뒤에 다시 올려 주세요.";
        }
    }
    private static String unsent(int code) {
        switch (code) {
            case Car.OLD: return "차의 Store에서 HUD Redline과 앞차 도우미를 업데이트한 뒤 다시 올려 주세요.";
            case Car.TOO_LONG: return why("too_large");
            default: return MainActivity.result(code);
        }
    }
}
