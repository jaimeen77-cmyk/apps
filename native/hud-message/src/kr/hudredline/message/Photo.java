package kr.hudredline.message;

import android.app.Notification;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.util.zip.Deflater;
import org.json.JSONObject;

/** (1.2) The picture of a message, when its notification holds one: made small for the HUD. Nothing is kept. */
final class Photo {
    static final int SIDE = 190, MOST_BYTES = 24 * 1024 * 1024;

    /** Where the notification has it: with its last message, or as its large picture; null without one. */
    static Object in(Notification n, Uri message) {
        if (message != null) return message;
        Bundle x = n.extras;
        Object p = x.getParcelable(Notification.EXTRA_PICTURE);
        if (p == null) p = x.getParcelable("android.pictureIcon");
        Bundle watch = x.getBundle("android.wearable.EXTENSIONS");   // a watch's own picture
        if (p == null && watch != null) p = watch.getParcelable("background");
        return p instanceof Bitmap || p instanceof Icon ? p : null;
    }

    /** (1.3) For the record: every place of the notification with a picture, by Android's names for them, and its size. */
    static String places(Notification n) {
        StringBuilder s = new StringBuilder();
        places(s, "", n.extras, 0);
        if (n.contentView != null) s.append(" own view");
        if (n.bigContentView != null) s.append(" own large view");
        return s.length() == 0 ? "none" : s.substring(1);
    }
    private static void places(StringBuilder s, String in, Bundle x, int deep) {
        for (String k : new java.util.TreeSet<>(x.keySet())) {
            Object v = x.get(k);
            String name = in + k.replace("android.", "");
            if (v instanceof Bitmap) s.append(' ').append(name).append(' ').append(((Bitmap) v).getWidth()).append('x').append(((Bitmap) v).getHeight());
            else if (v instanceof Icon) s.append(' ').append(name).append(" icon");
            else if (v instanceof Uri) s.append(' ').append(name).append(" link");
            else if (v instanceof Bundle && deep < 2) places(s, name + "/", (Bundle) v, deep + 1);
        }
    }

    /** {w, h, z: RGB rows, deflated, base64}, at most 190 on its longer side; null when it cannot be read. On black: clear on the HUD. */
    static JSONObject of(Context c, Object from) {
        try {
            Bitmap b = bitmap(c, from);
            if (b == null || b.getWidth() < 1 || b.getHeight() < 1) return null;
            float k = Math.min(1f, (float) SIDE / Math.max(b.getWidth(), b.getHeight()));
            int w = Math.max(1, Math.round(b.getWidth() * k)), h = Math.max(1, Math.round(b.getHeight() * k));
            // halved until close to the size first, or a large one loses its fine lines
            while (b.getWidth() >= 2 * w && b.getHeight() >= 2 * h) b = Bitmap.createScaledBitmap(b, Math.max(w, b.getWidth() / 2), Math.max(h, b.getHeight() / 2), true);
            Bitmap out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            Canvas v = new Canvas(out);
            v.drawColor(Color.BLACK);
            Matrix m = new Matrix(); m.setScale((float) w / b.getWidth(), (float) h / b.getHeight());
            v.drawBitmap(b, m, new Paint(Paint.FILTER_BITMAP_FLAG));
            int[] px = new int[w * h];
            out.getPixels(px, 0, w, 0, 0, w, h);
            ByteBuffer raw = ByteBuffer.allocate(px.length * 3);
            for (int p : px) raw.put((byte) (p >> 16 & 0xFC)).put((byte) (p >> 8 & 0xFC)).put((byte) (p & 0xFC));
            Deflater d = new Deflater(9);
            d.setInput(raw.array()); d.finish();
            byte[] z = new byte[raw.capacity() + 200];
            int n = d.deflate(z);
            d.end();
            return new JSONObject().put("w", w).put("h", h).put("z", Base64.encodeToString(z, 0, n, Base64.NO_WRAP));
        } catch (Exception | OutOfMemoryError e) { return null; }   // gone with its notification, not allowed, not a picture
    }

    private static Bitmap bitmap(Context c, Object from) throws Exception {
        if (from instanceof Bitmap) {
            Bitmap b = (Bitmap) from;
            // one kept by the graphics chip cannot be drawn here
            return b.getConfig() == Bitmap.Config.HARDWARE ? b.copy(Bitmap.Config.ARGB_8888, false) : b;
        }
        if (from instanceof Icon) {
            Drawable d = ((Icon) from).loadDrawable(c);
            if (d == null || d.getIntrinsicWidth() < 1 || d.getIntrinsicHeight() < 1) return null;
            float k = Math.min(1f, 800f / Math.max(d.getIntrinsicWidth(), d.getIntrinsicHeight()));
            Bitmap b = Bitmap.createBitmap(Math.max(1, Math.round(d.getIntrinsicWidth() * k)), Math.max(1, Math.round(d.getIntrinsicHeight() * k)), Bitmap.Config.ARGB_8888);
            d.setBounds(0, 0, b.getWidth(), b.getHeight()); d.draw(new Canvas(b));
            return b;
        }
        Uri u = (Uri) from;
        if (!"content".equals(u.getScheme())) return null;
        ByteArrayOutputStream all = new ByteArrayOutputStream();
        try (InputStream in = c.getContentResolver().openInputStream(u)) {
            byte[] part = new byte[65536];
            for (int n; in != null && (n = in.read(part)) > 0; ) { all.write(part, 0, n); if (all.size() > MOST_BYTES) return null; }
        }
        byte[] file = all.toByteArray();
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(file, 0, file.length, o);
        o.inJustDecodeBounds = false; o.inSampleSize = 1;
        while (Math.max(o.outWidth, o.outHeight) / (o.inSampleSize * 2) >= SIDE * 2) o.inSampleSize *= 2;
        return BitmapFactory.decodeByteArray(file, 0, file.length, o);
    }
}
