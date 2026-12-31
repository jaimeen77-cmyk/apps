package kr.hudredline.message;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.InsetDrawable;
import android.graphics.drawable.RippleDrawable;
import android.graphics.drawable.StateListDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.Editable;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.OrientationEventListener;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import org.json.JSONObject;

/** (1.7, the user, from a mock-up) Tabs at the bottom: the messages (what is sent, the replies, a test), the calendar, and
 *  (1.13) the HUD's saved screens (Decorate.java), and the connection (the car, the notification access, updates, the notes for finding a fault). */
public final class MainActivity extends Activity {
    private static final int MESSAGE = 0, PLAN = 1, DECORATE = 2, LINK = 3;
    private static final String[] TABS = { "알림", "일정", "꾸미기", "연결" };
    private static final int[] ICONS = { R.drawable.tab_message, R.drawable.tab_plan, R.drawable.tab_decorate, R.drawable.tab_car };
    private static final int BACK = 0xFF111417, BAR = 0xFF1A1E22, FIELD = 0xFF1E2328, BUTTON = 0xFF2B3138, RED = 0xFFC32A39, ACCENT = 0xFFFF6674, WHITE = 0xFFECEEF1, GREY = 0xFFA3ABB5, AMBER = 0xFFFFB04A, GREEN = 0xFF5FCF86;

    private LinearLayout page;
    private ScrollView scroll;
    private int tab = MESSAGE, saidIn = LINK, insetTop, insetBottom, insetSide;
    private boolean typing, full;   // full: the Decorate tab shows the HUD's picture alone
    private Runnable fits;
    private int turned;             // by the Decorate tab's button: 1 on its side, 2 upright, 0 as the phone does it
    private OrientationEventListener upright;
    private String said = "";
    private float density;
    // (1.8) whether the car answers now, asked again every few seconds while the app is seen; -1: not known yet
    private static final int AGAIN_MS = 5000, SOON_MS = 2000;
    private int link = -1;
    private boolean seen;
    private TextView chip, now, cams;
    private final Runnable looking = this::look;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); Note.tidy(this); density = getResources().getDisplayMetrics().density;
        getWindow().setStatusBarColor(BACK); getWindow().setNavigationBarColor(BAR);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        if (b == null) link(getIntent()); else tab = b.getInt("tab");
    }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putInt("tab", tab); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); link(i); }
    @Override protected void onResume() { super.onResume(); Update.front = this; seen = Screens.open = true; Moved.again(); link = -1; show(); look(); Update.check(this, false); }
    @Override protected void onPause() { if (upright != null) turn(0); seen = Screens.open = false; getWindow().getDecorView().removeCallbacks(looking); if (Update.front == this) Update.front = null; super.onPause(); }

    /** The Decorate tab first: back to its list, or an open question closed. */
    @Override public void onBackPressed() { if (tab == DECORATE && decorate != null) decorate.back(super::onBackPressed); else super.onBackPressed(); }
    /** (1.19) The picture chosen in the Decorate tab. */
    @Override protected void onActivityResult(int request, int result, Intent i) { if (request == Cams.PICK) { if (result == RESULT_OK && i != null && i.getData() != null) { Cams.send(this, i.getData()); show(); } } else if (request == Decorate.PICK) { if (result == RESULT_OK && i != null && i.getData() != null && decorate != null) decorate.picked(i.getData()); } else super.onActivityResult(request, result, i); }
    @Override protected void onDestroy() { if (decorate != null) decorate.close(); super.onDestroy(); }
    private Decorate decorate;   // kept while the tabs change: a screen being made is still there

    private void look() {
        Car.look(this, code -> runOnUiThread(() -> {
            if (!seen) return;
            link = code; Cams.there(this, code == Car.OK); state(); if (code == Car.OK) Screens.wake(this); else if (code == Car.NOT_PAIRED) Screens.tell();
            View v = getWindow().getDecorView(); v.removeCallbacks(looking); v.postDelayed(looking, code == Car.OK ? AGAIN_MS : SOON_MS);
        }));
    }
    /** Only the words change: a text being written stays as it is. */
    private void state() {
        boolean paired = Car.paired(this);
        String s = !paired ? "차 등록 안 됨" : link == Car.OK ? "차와 연결됨" : link == Car.OFF ? "차에서 꺼져 있음" : link < 0 ? "확인하는 중" : "차와 연결 안 됨";
        int color = paired && link == Car.OK ? GREEN : !paired || link == Car.OFF ? AMBER : GREY;
        chip.setText("●  " + s); chip.setTextColor(color);
        if (cams != null) cams.setText(link != Car.OK || Cams.has == null ? link == Car.OK ? "확인하는 중" : "차와 연결되면 보임" : Cams.has.isEmpty() ? "없음" : Cams.has);
        if (now != null) { now.setText(!paired ? "안 됨" : link == Car.OK ? "연결됨" : link == Car.OFF ? "차에서 전화기 연동이 꺼짐" : link < 0 ? "확인하는 중" : "안 됨"); now.setTextColor(color); }
    }

    /** (1.24) What Cams.java learned; all: more than the one line changed. */
    void cams(boolean all) { if (isDestroyed() || tab != LINK) return; if (all) show(); else state(); }
    private void pickCams() {
        if (Cams.busy) return;
        // any kind: a phone may know a .bin or a zip by another name
        try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), Cams.PICK); }
        catch (ActivityNotFoundException e) { Cams.good = false; Cams.said = "이 폰에서 파일 고르는 화면을 열지 못했습니다."; show(); }
    }
    private void camera() {
        head("단속 카메라");
        cams = fact("차에 올린 파일", "", true); cams.setGravity(Gravity.END);
        button(Cams.busy ? "차에 올리는 중" : "단속 카메라 파일 올리기", Cams.busy ? BUTTON : RED, this::pickCams);
        if (!Cams.said.isEmpty()) note(Cams.said, Cams.good ? GREEN : AMBER);
        note("공공데이터 CSV(data.go.kr의 전국무인교통단속카메라표준데이터)나 speedcam.bin이 든 zip을 그대로 고르세요. 어떤 파일인지는 차가 구분합니다. 한 번 올리면 계속 쓰이고, 파일은 이 차에만 저장됩니다.", GREY);
    }

    private void link(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null) return;
        boolean ok = Car.pair(this, u);
        // paired and allowed: on to the test; else what is still to do
        tab = saidIn = ok && allowed() ? MESSAGE : LINK;
        said = !ok ? "연결 정보가 맞지 않습니다. 차 화면의 QR을 다시 찍어 주세요." : tab == MESSAGE ? "차를 등록했습니다. 시험 메시지를 보내 보세요." : "차를 등록했습니다. 이제 알림 접근을 허용해 주세요.";
    }

    private boolean free() { return getSystemService(android.os.PowerManager.class).isIgnoringBatteryOptimizations(getPackageName()); }
    private boolean allowed() { return getSystemService(NotificationManager.class).isNotificationListenerAccessGranted(new ComponentName(this, Listener.class)); }

    /** Drawn anew after each change; the same tab stays where it was scrolled to. */
    void show() {
        if (tab != DECORATE && turned != 0) turn(0);
        int y = scroll == null || !Integer.valueOf(tab).equals(scroll.getTag()) ? 0 : scroll.getScrollY();
        LinearLayout all = column(); all.setBackgroundColor(BACK); all.setFocusableInTouchMode(true);   // the first text is not chosen by itself
        boolean paired = Car.paired(this);

        LinearLayout top = row(); top.setPadding(dp(22), dp(20), dp(22), dp(10));
        TextView title = words(TABS[tab], 23, WHITE); title.setTypeface(Typeface.DEFAULT_BOLD); top.addView(title, wide());
        now = cams = null; chip = words("", 14, GREY); chip.setPadding(dp(8), dp(10), 0, dp(10)); chip.setOnClickListener(v -> go(LINK)); top.addView(chip);
        all.addView(top);

        page = column(); page.setPadding(dp(22), 0, dp(22), dp(24));
        if (tab == MESSAGE) messages(paired); else if (tab == PLAN) plan(paired); else if (tab == LINK) connection(paired);
        state();
        ScrollView s = scroll = new ScrollView(this); s.setTag(tab); s.addView(page);
        View body = s;
        if (tab == DECORATE) { if (decorate == null) decorate = new Decorate(this); body = decorate.view(); }
        all.addView(body, new LinearLayout.LayoutParams(-1, 0, 1));

        LinearLayout bar = row(); bar.setBackgroundColor(BAR);
        for (int i = 0; i < TABS.length; i++) {
            int at = i, color = i == tab ? ACCENT : GREY;
            LinearLayout t = column(); t.setGravity(Gravity.CENTER); t.setPadding(0, dp(12), 0, dp(12)); t.setBackground(press(BAR, 0)); t.setSelected(i == tab);
            ImageView icon = new ImageView(this); icon.setImageResource(ICONS[i]); icon.setImageTintList(ColorStateList.valueOf(color)); t.addView(icon, new LinearLayout.LayoutParams(dp(25), dp(25)));
            TextView name = words(TABS[i], 14, color); if (i == tab) name.setTypeface(Typeface.DEFAULT_BOLD); name.setPadding(0, dp(3), 0, 0); name.setGravity(Gravity.CENTER); t.addView(name);
            t.setOnClickListener(v -> go(at)); bar.addView(t, wide());
        }
        all.addView(bar);
        fits = () -> fit(all, top, bar); fits.run(); if (full) phoneBars();
        all.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets a = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()), k = in.getInsets(WindowInsets.Type.ime());
                typing = k.bottom > a.bottom; insetTop = a.top; insetBottom = Math.max(a.bottom, k.bottom); insetSide = Math.max(a.left, a.right);
                fit(all, top, bar);
            }
            return in;
        });
        setContentView(all);
        s.post(() -> s.scrollTo(0, y));
    }
    /** Clear of the phone's own bars; while the keyboard is up the tabs give their place to the text. */
    private void fit(View all, View top, View bar) {
        boolean alone = full && tab == DECORATE;
        all.setPadding(insetSide, insetTop, insetSide, typing || alone ? insetBottom : 0); all.setBackgroundColor(alone ? 0xFF000000 : BACK); top.setVisibility(alone ? View.GONE : View.VISIBLE);
        bar.setPadding(0, 0, 0, typing ? 0 : insetBottom); bar.setVisibility(typing || alone ? View.GONE : View.VISIBLE);
    }
    /** (1.29) Turned by the button. Upright stays so while the phone is still held on its side; once it is held upright, or the screen
     *  being made is left, the phone turns the display itself again. */
    void turn(int to) {
        turned = to; if (upright != null) { upright.disable(); upright = null; }
        setRequestedOrientation(to == 1 ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : to == 2 ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        if (to != 2 || Settings.System.getInt(getContentResolver(), Settings.System.ACCELEROMETER_ROTATION, 0) != 1) return;
        upright = new OrientationEventListener(this) { @Override public void onOrientationChanged(int d) { if (d != ORIENTATION_UNKNOWN && (d <= 30 || d >= 330)) turn(0); } };
        if (upright.canDetectOrientation()) upright.enable();
    }
    void full(boolean on) { full = on; phoneBars(); if (fits != null) fits.run(); }
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); if (full && c.orientation != Configuration.ORIENTATION_LANDSCAPE) full(false); }
    /** The phone's own bars: away while the picture is alone, a swipe from the edge brings them for a moment. */
    private void phoneBars() {
        boolean alone = full && tab == DECORATE; View v = getWindow().getDecorView();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = v.getWindowInsetsController(); if (c == null) return;
            if (alone) { c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); } else c.show(WindowInsets.Type.systemBars());
        } else v.setSystemUiVisibility(alone ? View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY : 0);
    }
    private void go(int to) { if (to != tab) said = ""; tab = to; show(); }

    // ---- the tabs
    private void messages(boolean paired) {
        JSONObject fresh = Update.newer(this);
        if (fresh != null) { note("새 버전 " + fresh.optString("name") + "이 있습니다.", AMBER); button("업데이트 보기", BUTTON, () -> go(LINK)); }
        if (!paired || !allowed()) { note(!paired ? "아직 차를 등록하지 않았습니다." : "알림 접근이 꺼져 있어 메시지를 보내지 못합니다.", AMBER); button("연결하러 가기", RED, () -> go(LINK)); }
        head("메시지와 전화");
        check("카톡", null, "kakao"); check("문자", null, "sms"); check("전화 온 사람", null, "tel"); check("보이스톡·페이스톡 온 사람", null, "talk");
        head("날씨");
        check("지금 날씨", "차의 날씨 자리에 나옵니다", "weather"); check("비 소식·눈 소식", "몇 시부터 오는지 미리 알립니다", "rain");
        if (Link.wanted(this)) weather();
        head("폰 배터리");
        check("배터리가 적을 때 알림", "15%가 되면 한 번 알립니다. 꺼도 잔량은 차로 갑니다", "battery");
        String sent = Link.lastBattery(this);
        fact("차로 보낸 잔량", sent == null ? "아직 없음" : sent, sent != null);
        note("차의 부가정보에서 휴대폰 배터리를 고르면 HUD에 계속 나옵니다. 차와 연결되면 저절로 보냅니다.", GREY);
        if (paired) button("배터리 지금 보내기", BUTTON, () -> { say(MESSAGE, "보내는 중"); Car.link(this, code -> runOnUiThread(() -> say(MESSAGE, code == Car.OK ? "차에 배터리를 보냈습니다." : result(code)))); });
        head("답장");
        check("차에서 고른 답장 보내기", "메시지에서 롤러를 길게 누르면 나옵니다", "reply");
        if (Car.prefs(this).getBoolean("reply", true)) phrases(Phrases.MESSAGE);
        if (paired) button("시험 메시지 보내기", RED, () -> {
            say(MESSAGE, "보내는 중");
            Car.send(this, "kakao", "시험", "", "폰에서 보낸 시험 메시지입니다. 이 글이 HUD에 보이면 연결이 잘 된 것입니다. 롤러를 길게 눌러 답장도 골라 보세요. 😀🚗❤️", Reply.TEST + Long.toHexString(System.currentTimeMillis()), null, true, code -> runOnUiThread(() -> say(MESSAGE, result(code))));
        });
        head("전화 거절 메시지");
        check("전화 거절하고 문자 보내기", "전화가 울릴 때 롤러를 길게 누르면 나옵니다", "decline");
        if (Decline.on(this)) {
            callRights(); phrases(Phrases.CALL);
            if (paired) button("시험 전화 보내기", RED, () -> { say(MESSAGE, "보내는 중"); Decline.test(this, code -> runOnUiThread(() -> say(MESSAGE, code == Car.OK ? "차에 시험 전화를 보냈습니다. 약 20초 동안 울립니다." : result(code)))); });
        }
        said(MESSAGE);
    }

    /** (1.11) What the phone must allow for it, each with what does not work without it. */
    private void callRights() {
        boolean calls = Decline.may(this, Decline.CALLS), number = Decline.may(this, Decline.NUMBER), text = Decline.may(this, Decline.TEXT);
        if (calls && number && text) { note("문자는 휴대폰 번호로 온 전화에만 보냅니다. 요금제에 따라 문자 요금이 나올 수 있습니다. 보이스톡은 그 사람의 카톡 알림에 답할 수 있을 때 카톡으로 보냅니다.", GREY); return; }
        fact("전화 권한", calls ? "허용됨" : "꺼짐: 거절 못 함", calls); fact("통화 기록 권한", number ? "허용됨" : "꺼짐: 번호를 모름", number); fact("문자 권한", text ? "허용됨" : "꺼짐: 문자 못 보냄", text);
        button("권한 허용하기", RED, this::askCalls);
        if (Car.prefs(this).getBoolean("callsAsked", false)) { note("문자 권한에서 '제한된 설정'이라고 나오거나 허용할 수 없으면, 앱 정보를 열고 오른쪽 위 ⋮ → '제한된 설정 허용'을 누른 뒤 다시 허용해 주세요.", GREY); button("앱 정보 열기", BUTTON, () -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, mine()))); }
    }
    private void askCalls() {
        List<String> l = new ArrayList<>();
        for (String[] some : new String[][] { Decline.CALLS, Decline.NUMBER, Decline.TEXT }) for (String p : some) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) l.add(p);
        boolean again = false;
        for (String p : l) again |= shouldShowRequestPermissionRationale(p);
        if (Car.prefs(this).getBoolean("callsAsked", false) && !again) startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, mine()));
        else if (!l.isEmpty()) requestPermissions(l.toArray(new String[0]), 2);
    }

    /** (1.9) When it last came, or what it waits for. */
    private void weather() {
        long at = Car.prefs(this).getLong("weatherAt", 0);
        fact("마지막으로 받은 때", at == 0 ? "아직 없음" : new SimpleDateFormat("M월 d일 HH:mm", Locale.KOREA).format(new Date(at)), true);
        String why = Link.said == Link.OFF ? "차의 전화기 연동에서 날씨가 꺼져 있습니다. 차 화면에서 켜 주세요." : Link.said == Link.NO_PLACE ? "차가 아직 위치를 모릅니다. 잠시 뒤 다시 물어봅니다." : Link.said == Link.FAILED ? "날씨를 받지 못했습니다. 폰의 인터넷 연결을 확인하세요." : null;
        if (why != null) note(why, AMBER);
        note("차의 대략 위치(약 5km 단위)만 날씨 서비스 Open-Meteo.com으로 보냅니다. 폰의 위치 권한은 쓰지 않습니다.", GREY);
    }

    private void plan(boolean paired) {
        head("캘린더");
        check("시동 걸 때 오늘 일정 보내기", "인사 아래에 오늘 일정이 나옵니다", "plan");
        if (!Car.prefs(this).getBoolean("plan", true)) { note("차에 있던 일정은 지금 차 Wi-Fi에 연결되어 있으면 지워집니다. 아니면 차 설정에서 '인사 아래 오늘 일정'을 끄세요.", GREY); return; }
        boolean ok = Plan.allowed(this);
        fact("캘린더 권한", ok ? "허용됨" : "꺼짐", ok);
        if (!ok) button("캘린더 허용하기", RED, this::askCalendar);
        else if (paired) {
            long at = Car.prefs(this).getLong("planAt", 0);
            fact("마지막으로 보낸 때", at == 0 ? "아직 없음" : new SimpleDateFormat("M월 d일 HH:mm", Locale.KOREA).format(new Date(at)), true);
            button("일정 지금 보내기", BUTTON, this::sendPlan);
        }
        said(PLAN);
        note("오늘부터 8일치의 제목과 시간만 차로 보냅니다. 차 Wi-Fi에 연결되면 저절로 보냅니다.", GREY);
    }

    private void connection(boolean paired) {
        boolean ok = allowed();
        said(LINK);
        head("연결과 권한");
        fact("차 등록", paired ? "등록됨" : "아직 안 됨", paired);
        now = fact("지금 연결", "", true);
        String last = Link.lastTimes(this);
        if (paired && last != null) fact("마지막 연결", last, true);
        if (paired) { fact("안드로이드 오토", Auto.on ? "연결됨" : "연결 안 됨", Auto.on); note("안드로이드 오토나 차 Wi-Fi에 연결되면 저절로 연결됩니다. 앱을 열지 않아도 됩니다.", GREY); }
        // (1.45) a phone saves battery by holding an app back while its screen is off: the user may let this one be
        if (paired && !free()) {
            button("화면이 꺼져 있어도 연결 유지하기", RED, () -> { try { startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, mine())); } catch (ActivityNotFoundException e) { startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); } });
            note("누른 뒤 '허용'을 고르세요. 배터리 절약 때문에 폰 화면이 꺼진 동안 연결이 늦어지는 것을 막습니다.", GREY);
        } else if (paired) fact("화면이 꺼져 있을 때", "연결 유지", true);
        if (!paired || again) register();
        else button("차 다시 등록하기", BUTTON, () -> { again = true; show(); });
        fact("알림 접근", ok ? "허용됨" : "꺼짐", ok);
        if (!ok) {
            button("알림 접근 허용하기", RED, () -> startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)));
            note("'제한된 설정'이라고 나오면 아래 버튼으로 앱 정보를 열고, 오른쪽 위 ⋮ → '제한된 설정 허용'을 누른 뒤 다시 켜세요.", GREY);
            button("앱 정보 열기", BUTTON, () -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, mine())));
        }
        if (paired) camera();
        update();
        head("문제 찾기");
        toggle("문제 찾기 기록", "끄면 기록이 지워집니다", Note.on(this), on -> { Note.set(this, on); show(); });
        if (Note.on(this)) {
            note("최근 기록 (이름과 내용은 남기지 않습니다)", WHITE);
            for (String l : Note.last(this, 12)) { TextView t = words(l, 13, GREY); t.setPadding(0, dp(3), 0, dp(3)); page.addView(t); }
        }
        note("카톡, 문자, 전화, 일정, 배터리, 단속 카메라 파일은 차의 HUD Redline으로만 보냅니다. 차에서 고른 답장은 카톡이나 문자 앱이 보냅니다. 전화 거절 메시지는 이 앱이 전화 건 사람에게 문자로 보냅니다. 전화번호는 차로 보내거나 저장하지 않습니다. 일정과 단속 카메라 목록만 차에 저장되고, 메시지와 전화는 저장하지 않습니다.", GREY);
    }

    // ---- (1.12, the user) registering without the QR: the car looked for, then the six digits on its screen
    private boolean again, finding, found;
    private String digits = "", trouble = "";
    private void register() {
        note("1. 폰을 차 Wi-Fi(핫스팟)에 연결하세요.\n2. 차 화면에서 HUD Redline을 열고 기본설정 → 차량 설정 → 소리 · 전화기 · 음악 → 전화기 연동을 열어 두세요. (안드로이드 오토 화면이 아닙니다)\n3. 아래 '차 찾기'를 누르세요.", GREY);
        if (!found) button(finding ? "찾는 중 (10초쯤 걸립니다)" : "차 찾기", finding ? BUTTON : RED, this::find);
        else {
            note("차를 찾았습니다. 차 화면에 나온 숫자 6자리를 넣으세요.", GREEN);
            EditText e = new EditText(this); e.setText(digits); e.setHint("숫자 6자리"); e.setTextSize(26); e.setTextColor(WHITE); e.setHintTextColor(0xFF7F8893); e.setGravity(Gravity.CENTER); e.setBackground(shape(FIELD, 9)); e.setMinHeight(dp(60)); e.setSingleLine(true); e.setSaveEnabled(false);
            e.setInputType(InputType.TYPE_CLASS_NUMBER); e.setImeOptions(EditorInfo.IME_ACTION_DONE | EditorInfo.IME_FLAG_NO_EXTRACT_UI); e.setFilters(new InputFilter[] { new InputFilter.LengthFilter(6) });
            e.addTextChangedListener(new TextWatcher() {
                @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
                @Override public void onTextChanged(CharSequence s, int a, int b, int c) { }
                @Override public void afterTextChanged(Editable s) { digits = s.toString(); }
            });
            e.setOnEditorActionListener((v, id, k) -> { if (id == EditorInfo.IME_ACTION_DONE) enter(); return false; });
            add(e, 10);
            button(finding ? "등록하는 중" : "등록하기", finding ? BUTTON : RED, this::enter);
        }
        if (!trouble.isEmpty()) note(trouble, AMBER);
        note("QR로 등록해도 됩니다. 같은 차 화면의 QR을 찍어 '설치한 앱에 연결하기'를 누르세요.", GREY);
    }
    private void find() {
        if (finding) return;
        finding = true; trouble = said = ""; show();
        Car.find(this, code -> runOnUiThread(() -> { finding = false; found = code == Car.OK; digits = "";
            if (code == Car.AGAIN) { again = false; link = -1; look(); say(LINK, "등록했던 차를 찾아 다시 연결했습니다. 숫자는 넣지 않아도 됩니다."); return; }
            trouble = found ? "" : trouble(code); if (!isDestroyed()) show(); }));
    }
    private void enter() {
        if (finding) return;
        if (!digits.matches("[0-9]{6}")) { trouble = "숫자 6자리를 모두 넣어 주세요."; show(); return; }
        finding = true; trouble = ""; show();
        Car.enter(this, digits, code -> runOnUiThread(() -> {
            finding = false; digits = "";
            if (code == Car.OK) { again = found = false; link = -1; look(); say(LINK, allowed() ? "차를 등록했습니다. 알림 탭에서 시험 메시지를 보내 보세요." : "차를 등록했습니다. 이제 알림 접근을 허용해 주세요."); return; }
            found = code == Car.WRONG_CODE; trouble = trouble(code); if (!isDestroyed()) show();
        }));
    }
    private static String trouble(int code) {
        switch (code) {
            case Car.NO_WIFI: return "폰이 Wi-Fi에 연결되어 있지 않습니다. 폰의 Wi-Fi 설정에서 차 Wi-Fi를 고른 뒤 다시 찾아 주세요. 안드로이드 오토로 음악이 나와도 Wi-Fi는 따로 연결해야 할 수 있습니다.";
            case Car.CLOSED: return "차를 찾았지만 등록 화면이 닫혀 있습니다. 차 화면에서 HUD Redline의 전화기 연동 화면을 열어 두고 다시 찾아 주세요.";
            case Car.OFF: return "차를 찾았지만 전화기 연동이 꺼져 있습니다. 차 화면에서 켜짐을 누른 뒤 다시 찾아 주세요.";
            case Car.OLD: return "차를 찾았지만 차의 앱이 옛 버전입니다. 차의 Store에서 HUD Redline을 업데이트하거나 QR로 등록해 주세요.";
            case Car.WRONG_CODE: return "숫자가 맞지 않습니다. 차 화면의 숫자를 다시 확인해 주세요.";
            case Car.TRIES: return "숫자가 여러 번 틀렸습니다. 차 화면의 전화기 연동을 닫았다가 다시 열고, 새 숫자로 해 주세요.";
            default: return "차를 찾지 못했습니다. 폰이 연결된 Wi-Fi가 차 Wi-Fi인지, 차 화면에서 전화기 연동이 켜져 있는지 확인하세요.";
        }
    }

    private void update() {
        JSONObject fresh = Update.newer(this);
        head("앱 업데이트");
        fact("버전", Update.mine(this).versionName, true);
        toggle("자동 업데이트", Update.silent() ? "새 버전이 나오면 차에 없을 때 저절로 설치합니다" : "이 폰은 안드로이드 12 미만이라 새 버전을 알려 주기만 합니다", Update.auto(this), on -> { Car.prefs(this).edit().putBoolean("update", on).apply(); show(); });
        boolean may = Update.allowed(this);
        if (!may && (fresh != null || Update.auto(this))) {
            note("처음 한 번, 이 앱이 업데이트를 설치하도록 허용해 주세요.", AMBER);
            button("업데이트 설치 허용하기", fresh == null ? BUTTON : RED, () -> startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, mine())));
        }
        if (fresh != null && may) button("새 버전 " + fresh.optString("name") + " 설치", RED, () -> Update.now(this));
        else if (fresh == null) button("새 버전 확인", BUTTON, () -> { if (!Update.busy) Update.check(this, true); });
        if (!Update.said.isEmpty()) note(Update.said, WHITE);
        note("새 버전은 GitHub에서 받고, 폰의 내용은 보내지 않습니다. 삼성폰의 '보안 위험 자동 차단'이 켜져 있으면 설치가 막힐 수 있습니다.", GREY);
    }
    private Uri mine() { return Uri.parse("package:" + getPackageName()); }

    /** Android stops asking after two refusals: then the app's own page of the settings. */
    private void askCalendar() {
        if (Car.prefs(this).getBoolean("planAsked", false) && !shouldShowRequestPermissionRationale(Manifest.permission.READ_CALENDAR)) startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, mine()));
        else requestPermissions(new String[] { Manifest.permission.READ_CALENDAR }, 1);
    }
    @Override public void onRequestPermissionsResult(int code, String[] what, int[] got) {
        super.onRequestPermissionsResult(code, what, got);
        if (code == 2) { if (got.length > 0) Car.prefs(this).edit().putBoolean("callsAsked", true).apply(); show(); return; }
        if (got.length > 0) Car.prefs(this).edit().putBoolean("planAsked", true).apply();
        if (Plan.on(this) && Car.paired(this)) sendPlan(); else show();
    }
    private void sendPlan() { say(PLAN, "보내는 중"); Car.plan(this, code -> runOnUiThread(() -> say(PLAN, code == Car.OK ? "일정을 차에 보냈습니다." : code == Car.WRONG_KEY ? "차의 HUD Redline을 1.6.73 이상으로 업데이트하거나, 차를 다시 등록해 주세요." : result(code)))); }

    static String result(int code) {
        switch (code) {
            case Car.OK: return "차에 보냈습니다.";
            case Car.NOT_PAIRED: return "먼저 차와 연결하세요.";
            case Car.NO_WIFI: return "차와 같은 Wi-Fi에 연결되어 있지 않습니다. 차 Wi-Fi에 연결하세요.";
            case Car.OFF: return "차에서 전화기 연동이 꺼져 있습니다.";
            case Car.WRONG_KEY: return "연결 정보가 바뀌었습니다. 연결 탭에서 차를 다시 등록해 주세요.";
            default: return "차를 찾지 못했습니다. 차 Wi-Fi에 연결되어 있는지, 차에서 전화기 연동이 켜져 있는지 확인하세요.";
        }
    }

    /** (1.6) The ready replies: each kept as it is written. */
    private void phrases(Phrases p) {
        List<String> l = p.rows(this);
        for (int i = 0; i < l.size(); i++) {
            int at = i;
            LinearLayout row = row(); row.setBackground(shape(FIELD, 9)); row.setPadding(dp(4), 0, dp(4), 0);
            EditText e = new EditText(this); e.setText(l.get(i)); e.setTextSize(16.5f); e.setTextColor(WHITE); e.setHintTextColor(0xFF7F8893); e.setBackground(null); e.setPadding(dp(10), 0, dp(4), 0); e.setMinHeight(dp(48)); e.setSingleLine(true); e.setHint(p == Phrases.CALL ? "거절 메시지" : "답장 문구"); e.setSaveEnabled(false);
            e.setFilters(new InputFilter[] { new InputFilter.LengthFilter(Phrases.LETTERS) });
            e.addTextChangedListener(new TextWatcher() {
                @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
                @Override public void onTextChanged(CharSequence s, int a, int b, int c) { }
                @Override public void afterTextChanged(Editable s) { l.set(at, s.toString()); p.keep(MainActivity.this, l); }
            });
            row.addView(e, wide());
            if (i > 0) small(row, "위로", () -> { Collections.swap(l, at, at - 1); p.keep(this, l); show(); });
            small(row, "지우기", () -> { l.remove(at); if (l.isEmpty()) p.reset(this); else p.keep(this, l); show(); });
            add(row, 8);
        }
        if (l.size() < Phrases.MOST) button("문구 더하기", BACK, () -> { l.add(""); p.keep(this, l); show(); });
        if (p.changed(this)) button("처음 문구로 되돌리기", BACK, () -> { p.reset(this); show(); });
    }
    private void small(LinearLayout row, String s, Runnable r) { TextView b = words(s, 14, GREY); b.setGravity(Gravity.CENTER); b.setMinHeight(dp(48)); b.setPadding(dp(10), 0, dp(10), 0); b.setBackground(press(FIELD, 9)); b.setOnClickListener(v -> r.run()); row.addView(b); }

    // ---- the parts
    private interface Set { void on(boolean on); }

    private void say(int where, String s) { said = s; saidIn = where; if (!isDestroyed()) show(); }
    private void said(int where) { if (!said.isEmpty() && saidIn == where) note(said, WHITE); }
    private void head(String s) { TextView t = words(s, 14, ACCENT); t.setTypeface(Typeface.DEFAULT_BOLD); add(t, 18); }
    private void note(String s, int color) { TextView t = words(s, 14.5f, color); t.setLineSpacing(0, 1.15f); add(t, 10); }
    private TextView fact(String s, String is, boolean good) { TextView t = words(is, 14, good ? GREY : AMBER); LinearLayout r = row(); r.setMinimumHeight(dp(48)); r.addView(words(s, 17, WHITE), wide()); r.addView(t); page.addView(r); return t; }
    private void button(String s, int color, Runnable r) {
        TextView b = words(s, color == BACK ? 15 : 16.5f, color == BACK ? GREY : WHITE); b.setGravity(Gravity.CENTER); b.setMinHeight(dp(48)); b.setPadding(dp(12), dp(8), dp(12), dp(8)); b.setBackground(press(color, 9)); b.setOnClickListener(v -> r.run()); add(b, 10);
    }
    private void check(String s, String more, String key) {
        toggle(s, more, Car.prefs(this).getBoolean(key, true), on -> { Car.prefs(this).edit().putBoolean(key, on).apply(); if (key.equals("reply") || key.equals("decline") || key.equals("weather") || key.equals("rain")) { Link.again(); show(); } if (key.equals("plan")) { show(); if (!on && Car.paired(this)) Car.plan(this, null); } });
    }
    /** The whole row switches it. */
    private void toggle(String s, String more, boolean now, Set set) {
        LinearLayout r = row(); r.setMinimumHeight(dp(50)); r.setPadding(0, dp(4), 0, dp(4));
        LinearLayout l = column(); l.addView(words(s, 17, WHITE)); if (more != null) l.addView(words(more, 13.5f, GREY)); r.addView(l, wide());
        Switch w = new Switch(this); w.setContentDescription(s); w.setChecked(now); w.setPadding(dp(12), 0, 0, 0);
        w.setTrackDrawable(either(size(shape(RED, 13), 46, 26), size(shape(0xFF454B53, 13), 46, 26))); w.setThumbDrawable(either(knob(Color.WHITE), knob(0xFFC3C8CE))); w.setTrackTintList(null); w.setThumbTintList(null); w.setBackground(null);
        w.setOnCheckedChangeListener((v, on) -> set.on(on)); r.addView(w); r.setOnClickListener(v -> w.toggle()); page.addView(r);
    }
    private int dp(float n) { return Math.round(density * n); }
    private TextView words(String s, float size, int color) { TextView t = new TextView(this); t.setText(s); t.setTextSize(size); t.setTextColor(color); return t; }
    private LinearLayout column() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); return l; }
    private LinearLayout row() { LinearLayout l = new LinearLayout(this); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    private static LinearLayout.LayoutParams wide() { return new LinearLayout.LayoutParams(0, -2, 1); }
    private void add(View v, int above) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.topMargin = dp(above); page.addView(v, p); }
    private Drawable shape(int color, int round) { GradientDrawable g = new GradientDrawable(); g.setColor(color); g.setCornerRadius(dp(round)); return g; }
    private Drawable size(Drawable d, int w, int h) { ((GradientDrawable) d).setSize(dp(w), dp(h)); return d; }
    private Drawable knob(int color) { return new InsetDrawable(size(shape(color, 10), 20, 20), dp(3)); }
    private static Drawable either(Drawable on, Drawable off) { StateListDrawable d = new StateListDrawable(); d.addState(new int[] { android.R.attr.state_checked }, on); d.addState(new int[0], off); return d; }
    private Drawable press(int color, int round) { return new RippleDrawable(ColorStateList.valueOf(0x33FFFFFF), shape(color, round), null); }
}
