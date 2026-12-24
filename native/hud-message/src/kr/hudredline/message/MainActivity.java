package kr.hudredline.message;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.text.Editable;
import android.text.InputFilter;
import android.text.TextWatcher;
import android.view.Gravity;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.text.SimpleDateFormat;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/** The one screen: the car, the notification access, what is sent, a test. */
public final class MainActivity extends Activity {
    private LinearLayout page;
    private ScrollView scroll;
    private String said = "";

    @Override protected void onCreate(Bundle b) { super.onCreate(b); Note.tidy(this); if (b == null) link(getIntent()); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); link(i); }
    @Override protected void onResume() { super.onResume(); show(); }

    private void link(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u != null) said = Car.pair(this, u) ? "차와 연결했습니다. 시험 메시지를 보내 보세요." : "연결 정보가 맞지 않습니다. 차 화면의 QR을 다시 찍어 주세요.";
    }

    private boolean allowed() { return getSystemService(NotificationManager.class).isNotificationListenerAccessGranted(new ComponentName(this, Listener.class)); }

    private void show() {
        int d = Math.round(getResources().getDisplayMetrics().density * 20);
        page = new LinearLayout(this); page.setOrientation(LinearLayout.VERTICAL); page.setPadding(d, d, d, d);
        text("HUD 메시지 1.6", 28); text("카톡, 문자, 전화 온 사람과 캘린더 일정을 차의 HUD Redline으로 보냅니다. 다른 곳으로는 보내지 않습니다. 차에서 롤러로 고른 답장은 카톡이나 문자 앱의 알림 답장으로 보냅니다. 일정만 차에 저장되고, 메시지와 전화는 저장하지 않습니다.", 16);
        boolean paired = Car.paired(this), ok = allowed();
        text("1. 차와 연결: " + (paired ? "연결됨" : "아직 안 됨"), 20);
        if (!paired) text("폰을 차 Wi-Fi(핫스팟)에 연결하고, 차 화면(기본설정 → HUD 표시등 → 메시지 알림)의 QR을 찍어 '설치한 앱에 연결하기'를 누르세요.", 16);
        text("2. 알림 접근: " + (ok ? "허용됨" : "꺼짐"), 20);
        if (!ok) {
            button("알림 접근 허용하기", () -> startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)));
            text("'제한된 설정'이라고 나오면 아래 버튼으로 앱 정보를 열고, 오른쪽 위 ⋮ → '제한된 설정 허용'을 누른 뒤 다시 켜세요.", 16);
            button("앱 정보 열기", () -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))));
        }
        text("3. 보낼 것", 20); check("카톡", "kakao"); check("문자", "sms"); check("전화 온 사람", "tel"); check("보이스톡·페이스톡 온 사람", "talk"); check("캘린더 일정", "plan"); check("차에서 고른 답장 보내기", "reply");
        if (Car.prefs(this).getBoolean("plan", true)) {
            if (!Plan.allowed(this)) { text("시동을 걸 때 인사 아래에 오늘 일정이 나옵니다. 오늘부터 8일치의 제목과 시간만 보냅니다.", 16); button("캘린더 허용하기", this::askCalendar); }
            else if (paired) {
                long at = Car.prefs(this).getLong("planAt", 0);
                text(at == 0 ? "일정: 아직 보내지 않음. 차 Wi-Fi에 연결되면 저절로 보냅니다." : "일정: " + new SimpleDateFormat("M월 d일 HH:mm", Locale.KOREA).format(new Date(at)) + "에 차로 보냄", 16);
                button("일정 지금 보내기", this::sendPlan);
            }
        } else text("차에 있던 일정은 지금 차 Wi-Fi에 연결되어 있으면 지워집니다. 아니면 차 설정에서 '인사 아래 오늘 일정'을 끄세요.", 16);
        if (Car.prefs(this).getBoolean("reply", true)) phrases();
        if (paired) button("시험 메시지 보내기", () -> {
            say("보내는 중");
            Car.send(this, "kakao", "시험", "", "폰에서 보낸 시험 메시지입니다. 이 글이 HUD에 보이면 연결이 잘 된 것입니다. 롤러를 길게 눌러 답장도 골라 보세요. 😀🚗❤️", Reply.TEST + Long.toHexString(System.currentTimeMillis()), null, true, code -> runOnUiThread(() -> say(result(code))));
        });
        if (!said.isEmpty()) text(said, 18);
        CheckBox note = new CheckBox(this); note.setText("문제 찾기 기록 (끄면 기록이 지워집니다)"); note.setTextSize(18); note.setChecked(Note.on(this));
        note.setOnCheckedChangeListener((v, on) -> { Note.set(this, on); show(); }); page.addView(note);
        if (Note.on(this)) {
            text("최근 기록 (이름과 내용은 남기지 않습니다)", 20);
            for (String l : Note.last(this, 12)) text(l, 13);
        }
        // drawn anew after each button: where it was scrolled to
        int y = scroll == null ? 0 : scroll.getScrollY();
        ScrollView s = scroll = new ScrollView(this); s.setFitsSystemWindows(true); s.addView(page); setContentView(s); s.post(() -> s.scrollTo(0, y));
    }

    /** Android stops asking after two refusals: then the app's own page of the settings. */
    private void askCalendar() {
        if (Car.prefs(this).getBoolean("planAsked", false) && !shouldShowRequestPermissionRationale(Manifest.permission.READ_CALENDAR)) startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        else requestPermissions(new String[] { Manifest.permission.READ_CALENDAR }, 1);
    }
    @Override public void onRequestPermissionsResult(int code, String[] what, int[] got) {
        super.onRequestPermissionsResult(code, what, got);
        if (got.length > 0) Car.prefs(this).edit().putBoolean("planAsked", true).apply();
        if (Plan.on(this) && Car.paired(this)) sendPlan(); else show();
    }
    private void sendPlan() { say("보내는 중"); Car.plan(this, code -> runOnUiThread(() -> say(code == Car.OK ? "일정을 차에 보냈습니다." : code == Car.WRONG_KEY ? "차의 HUD Redline을 1.6.73 이상으로 업데이트하거나, 차 화면의 QR을 다시 찍어 주세요." : result(code)))); }

    private static String result(int code) {
        switch (code) {
            case Car.OK: return "차에 보냈습니다.";
            case Car.NOT_PAIRED: return "먼저 차와 연결하세요.";
            case Car.NO_WIFI: return "차와 같은 Wi-Fi에 연결되어 있지 않습니다. 차 Wi-Fi에 연결하세요.";
            case Car.OFF: return "차에서 메시지 알림이 꺼져 있습니다.";
            case Car.WRONG_KEY: return "연결 정보가 바뀌었습니다. 차 화면의 QR을 다시 찍어 주세요.";
            default: return "차를 찾지 못했습니다. 차 Wi-Fi에 연결되어 있는지, 차에서 메시지 알림이 켜져 있는지 확인하세요.";
        }
    }

    /** (1.6) The ready replies: each kept as it is written. */
    private void phrases() {
        text("4. 답장 문구", 20); text("차에서 롤러를 길게 누르면 이 순서로 나옵니다. 고치면 바로 저장되고, 다음 메시지부터 차에 나옵니다.", 16);
        List<String> l = Phrases.rows(this);
        for (int i = 0; i < l.size(); i++) {
            int at = i;
            LinearLayout row = new LinearLayout(this); row.setGravity(Gravity.CENTER_VERTICAL);
            EditText e = new EditText(this); e.setText(l.get(i)); e.setTextSize(18); e.setSingleLine(true); e.setHint("답장 문구"); e.setSaveEnabled(false);
            e.setFilters(new InputFilter[] { new InputFilter.LengthFilter(Phrases.LETTERS) });
            e.addTextChangedListener(new TextWatcher() {
                @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
                @Override public void onTextChanged(CharSequence s, int a, int b, int c) { }
                @Override public void afterTextChanged(Editable s) { l.set(at, s.toString()); Phrases.keep(MainActivity.this, l); }
            });
            row.addView(e, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
            if (i > 0) small(row, "위로", () -> { Collections.swap(l, at, at - 1); Phrases.keep(this, l); show(); });
            small(row, "지우기", () -> { l.remove(at); if (l.isEmpty()) Phrases.reset(this); else Phrases.keep(this, l); show(); });
            page.addView(row);
        }
        if (l.size() < Phrases.MOST) button("문구 더하기", () -> { l.add(""); Phrases.keep(this, l); show(); });
        if (Car.prefs(this).contains("phrases")) button("처음 문구로 되돌리기", () -> { Phrases.reset(this); show(); });
    }
    private void small(LinearLayout row, String s, Runnable r) { Button b = new Button(this); b.setText(s); b.setAllCaps(false); b.setTextSize(15); b.setMinWidth(0); b.setMinimumWidth(0); b.setOnClickListener(v -> r.run()); row.addView(b); }

    private void say(String s) { said = s; if (!isDestroyed()) show(); }
    private void text(String s, int size) { TextView t = new TextView(this); t.setText(s); t.setTextSize(size); t.setPadding(0, 12, 0, 12); page.addView(t); }
    private void button(String s, Runnable r) { Button b = new Button(this); b.setText(s); b.setAllCaps(false); b.setTextSize(18); b.setOnClickListener(v -> r.run()); page.addView(b); }
    private void check(String s, String key) { CheckBox c = new CheckBox(this); c.setText(s); c.setTextSize(18); c.setChecked(Car.prefs(this).getBoolean(key, true)); c.setOnCheckedChangeListener((v, on) -> { Car.prefs(this).edit().putBoolean(key, on).apply(); if (key.equals("reply")) show(); if (key.equals("plan")) { show(); if (!on && Car.paired(this)) Car.plan(this, null); } }); page.addView(c); }
}
