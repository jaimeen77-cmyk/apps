package kr.hudredline.message;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.icu.text.BreakIterator;
import android.util.Base64;
import java.nio.ByteBuffer;
import java.util.zip.Deflater;
import org.json.JSONException;
import org.json.JSONObject;

/** (1.2) The emoji in a message as small pictures drawn with the phone's own font: the car's fonts have none. */
final class Emoji {
    static final int PX = 44, MOST = 12, MOST_CHARS = 60000;

    /** {emoji: 44 x 44 RGBA, deflated, base64}, each once; the car finds them in the texts by their characters. */
    static JSONObject of(String... texts) {
        JSONObject out = new JSONObject();
        int chars = 0;
        for (String s : texts) {
            if (s == null) continue;
            BreakIterator b = BreakIterator.getCharacterInstance();
            b.setText(s);
            for (int i = b.first(), j = b.next(); j != BreakIterator.DONE; i = j, j = b.next()) {
                String e = s.substring(i, j);
                if (e.length() > 32 || !is(e) || out.has(e) || out.length() >= MOST) continue;
                String p = picture(e);
                if (p == null || (chars += p.length()) > MOST_CHARS) continue;
                try { out.put(e, p); } catch (JSONException x) { return out; }
            }
        }
        return out;
    }

    /** One sign the car cannot write: the same ranges it leaves out (phone-message.js plain), and digits in a keycap. */
    static boolean is(String e) {
        for (int i = 0; i < e.length(); i += Character.charCount(e.codePointAt(i))) {
            int c = e.codePointAt(i);
            if (c >= 0x1F000 && c <= 0x1FAFF || c >= 0x2300 && c <= 0x23FF || c >= 0x2600 && c <= 0x27BF || c >= 0x2B00 && c <= 0x2BFF || c == 0x20E3 || c == 0xFE0F) return true;
        }
        return false;
    }

    private static String picture(String e) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        p.setTextSize(100); p.setColor(Color.WHITE);   // white: a sign without colours of its own
        Rect r = new Rect();
        p.getTextBounds(e, 0, e.length(), r);
        if (r.isEmpty()) return null;
        float k = (PX - 2f) / Math.max(90, Math.max(r.width(), r.height()));
        Bitmap b = Bitmap.createBitmap(PX, PX, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.translate(PX / 2f, PX / 2f); c.scale(k, k);
        c.drawText(e, -r.exactCenterX(), -r.exactCenterY(), p);
        int[] v = new int[PX * PX];
        b.getPixels(v, 0, PX, 0, 0, PX, PX); b.recycle();
        ByteBuffer raw = ByteBuffer.allocate(v.length * 4);
        boolean any = false;
        // the lowest bits dropped: not seen, and it packs to about half
        for (int x : v) { any |= x >>> 24 != 0; raw.put((byte) (x >> 16 & 0xF8)).put((byte) (x >> 8 & 0xF8)).put((byte) (x & 0xF8)).put((byte) (x >>> 24 > 0xF7 ? 0xFF : x >>> 24 & 0xF8)); }
        if (!any) return null;
        Deflater d = new Deflater(9);
        d.setInput(raw.array()); d.finish();
        byte[] z = new byte[raw.capacity() + 100];
        int n = d.deflate(z);
        d.end();
        return Base64.encodeToString(z, 0, n, Base64.NO_WRAP);
    }
}
