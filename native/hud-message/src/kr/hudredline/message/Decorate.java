package kr.hudredline.message;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Collections;
import java.util.Date;
import java.util.Locale;
import org.json.JSONException;
import org.json.JSONObject;

/** (1.13) The Decorate tab: a page from this app's own files (web/), because the HUD is drawn by the car app's own code, which is
 *  JavaScript. The page gets nothing from any network: whatever is not one of its files is refused here.
 *  (1.19) Also a screen's picture out to another app or the gallery, one chosen by the user in, and the clipboard. */
final class Decorate {
    private static final String HOME = "https://decorate.invalid/";
    private final Activity a;
    private final WebView web;
    private boolean ready;
    private volatile Uri picked;   // the one picture the user chose, only for the page
    static final int PICK = 3;     // MainActivity's request for it
    private final Runnable changed = this::tell;

    @SuppressLint("SetJavaScriptEnabled")
    Decorate(Activity a) {
        this.a = a; web = new WebView(a); web.setBackgroundColor(0xFF111417); web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100); s.setSupportZoom(false);
        web.addJavascriptInterface(this, "Phone");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return file(r.getUrl().toString()); }
        });
        Screens.changed = changed;
        web.loadUrl(HOME + "index.html");
    }

    WebResourceResponse file(String url) {
        String name = url.startsWith(HOME) ? url.substring(HOME.length()) : "", type = name.equals("index.html") ? "text/html" : name.equals("app.js") ? "text/javascript" : name.equals("app.css") ? "text/css" : null;
        InputStream in = null;
        if (name.startsWith("picked?") && picked != null) try { in = a.getContentResolver().openInputStream(picked); type = a.getContentResolver().getType(picked); if (type == null || !type.startsWith("image/")) type = "image/jpeg"; } catch (IOException | RuntimeException e) { /* said as not there */ }
        else if (type != null) try { in = a.getAssets().open("web/" + name); } catch (IOException e) { /* said as not there */ }
        return in != null ? new WebResourceResponse(type, type.startsWith("image") ? null : "utf-8", in) : new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    /** The page's view, out of the tabs' last drawing. */
    View view() { ViewGroup p = (ViewGroup) web.getParent(); if (p != null) p.removeView(web); return web; }
    void close() { if (Screens.changed == changed) Screens.changed = null; view(); web.destroy(); }
    /** The back key: the page's own step back, or else what it does everywhere. */
    void back(Runnable other) { if (!ready) other.run(); else web.evaluateJavascript("goBack()", r -> { if (!"true".equals(r)) other.run(); }); }
    /** (1.23) The page shows the HUD's picture alone, the phone lying on its side: this app's bars and the phone's away. */
    @JavascriptInterface public void full(boolean on) { a.runOnUiThread(() -> { if (a instanceof MainActivity) ((MainActivity) a).full(on); }); }
    /** (1.29) The display turned by the page's button, also while the phone's auto-rotate is off: 1 on its side, 2 upright, 0 as the phone does it. */
    @JavascriptInterface public void turn(int to) { a.runOnUiThread(() -> { if (a instanceof MainActivity) ((MainActivity) a).turn(to); }); }
    private void tell() { if (ready) try { web.evaluateJavascript("fromPhone(" + Screens.now(a) + ")", null); } catch (JSONException e) { /* not possible: only text and numbers */ } }

    // ---- called by the page, on a thread of the WebView's
    @JavascriptInterface public String load() { return Screens.load(a.getApplicationContext()); }
    @JavascriptInterface public boolean save(String text) { return Screens.save(a, text); }
    @JavascriptInterface public void ready() { a.runOnUiThread(() -> { ready = true; tell(); }); }
    /** (1.19) A picture goes to the gallery by the system's own store, which needs no permission from Android 10 on. */
    @JavascriptInterface public boolean canShare() { return Build.VERSION.SDK_INT >= 29; }
    /** The PNG into the gallery (Pictures/HUD Redline), then the system's list of apps to send it with. */
    @JavascriptInterface public boolean share(String png) {
        if (!canShare()) return false;
        Uri u = null;
        try {
            byte[] b = Base64.decode(png, Base64.DEFAULT); if (b.length == 0) return false;
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, "hud-redline-" + new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(new Date()) + ".png");
            v.put(MediaStore.MediaColumns.MIME_TYPE, "image/png"); v.put(MediaStore.MediaColumns.RELATIVE_PATH, "Pictures/HUD Redline"); v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            u = a.getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (u == null) return false;
            try (OutputStream o = a.getContentResolver().openOutputStream(u)) { if (o == null) throw new IOException("no stream"); o.write(b); }
            v.clear(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); a.getContentResolver().update(u, v, null, null);
        } catch (IOException | RuntimeException e) {
            if (u != null) try { a.getContentResolver().delete(u, null, null); } catch (RuntimeException x) { /* nothing more to do */ }
            Note.add(a, "share a screen: not saved, " + e.getClass().getSimpleName()); return false;
        }
        Intent i = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(ClipData.newRawUri("HUD Redline", u));
        a.runOnUiThread(() -> { try { a.startActivity(Intent.createChooser(i, "HUD 화면 공유하기")); } catch (RuntimeException e) { Note.add(a, "share a screen: no app for it"); } });
        return true;
    }
    @JavascriptInterface public boolean copy(String text) {
        try { a.getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("HUD Redline", text)); return true; } catch (RuntimeException e) { return false; }
    }
    /** The clipboard is read only when the user pressed for it; the page looks for a code in it and keeps nothing else. */
    @JavascriptInterface public void paste() {
        a.runOnUiThread(() -> {
            String t = "";
            try { ClipData d = a.getSystemService(ClipboardManager.class).getPrimaryClip(); CharSequence s = d == null || d.getItemCount() == 0 ? null : d.getItemAt(0).coerceToText(a); if (s != null) t = s.length() > 20000 ? s.subSequence(0, 20000).toString() : s.toString(); } catch (RuntimeException e) { /* as an empty one */ }
            web.evaluateJavascript("fromClipboard(" + JSONObject.quote(t) + ")", null);
        });
    }
    /** One picture, with the system's own chooser: no permission for the others. */
    @JavascriptInterface public void pick() {
        a.runOnUiThread(() -> { try { a.startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE), PICK); } catch (RuntimeException e) { Note.add(a, "a shared screen: no app to choose a picture with"); } });
    }
    void picked(Uri u) { picked = u; if (u != null && ready) web.evaluateJavascript("fromPicture()", null); }
}
