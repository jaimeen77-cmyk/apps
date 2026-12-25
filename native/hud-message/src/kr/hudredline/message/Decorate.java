package kr.hudredline.message;

import android.annotation.SuppressLint;
import android.app.Activity;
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
import java.util.Collections;
import org.json.JSONException;

/** (1.13) The Decorate tab: a page from this app's own files (web/), because the HUD is drawn by the car app's own code, which is
 *  JavaScript. The page gets nothing from any network: whatever is not one of its files is refused here. */
final class Decorate {
    private static final String HOME = "https://decorate.invalid/";
    private final Activity a;
    private final WebView web;
    private boolean ready;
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
        if (type != null) try { in = a.getAssets().open("web/" + name); } catch (IOException e) { /* said as not there */ }
        return in != null ? new WebResourceResponse(type, "utf-8", in) : new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    /** The page's view, out of the tabs' last drawing. */
    View view() { ViewGroup p = (ViewGroup) web.getParent(); if (p != null) p.removeView(web); return web; }
    void close() { if (Screens.changed == changed) Screens.changed = null; view(); web.destroy(); }
    /** The back key: the page's own step back, or else what it does everywhere. */
    void back(Runnable other) { if (!ready) other.run(); else web.evaluateJavascript("goBack()", r -> { if (!"true".equals(r)) other.run(); }); }
    private void tell() { if (ready) try { web.evaluateJavascript("fromPhone(" + Screens.now(a) + ")", null); } catch (JSONException e) { /* not possible: only text and numbers */ } }

    // ---- called by the page, on a thread of the WebView's
    @JavascriptInterface public String load() { return Screens.load(a.getApplicationContext()); }
    @JavascriptInterface public boolean save(String text) { return Screens.save(a, text); }
    @JavascriptInterface public void ready() { a.runOnUiThread(() -> { ready = true; tell(); }); }
}
