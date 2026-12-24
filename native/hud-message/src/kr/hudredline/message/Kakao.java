package kr.hudredline.message;

import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** (1.3) KakaoTalk's own emoji reach a notification only by their names, as "(슬픔)": the closest ordinary emoji in their place.
 *  A name not known here stays as it is written. */
final class Kakao {
    private static final Pattern NAME = Pattern.compile("\\(([가-힣]{1,5})\\)");
    private static final Map<String, String> EMOJI = new HashMap<>();
    private static void put(String emoji, String names) { for (String n : names.split(" ")) EMOJI.put(n, emoji); }
    static {
        put("😄", "하하 헤헤 방긋 미소 웃음 해해");
        put("😆", "크크 푸하하 키키 깔깔");
        put("😊", "발그레 뿌듯 흐뭇");
        put("☺️", "수줍 쑥스 부끄");
        put("😏", "씨익");
        put("😉", "찡긋 윙크");
        put("😘", "뽀뽀 쪽쪽");
        put("😍", "하트뿅 반함 사랑");
        put("🥰", "행복");
        put("🥹", "감동");
        put("🥳", "신나 신남 축하");
        put("🤩", "꺄아 우와 와우");
        put("👍", "굿 좋아 최고 따봉");
        put("👌", "오케이 오키");
        put("👏", "박수 짝짝");
        put("👋", "안녕 바이");
        put("🙏", "제발 부탁 감사");
        put("💪", "파이팅 화이팅");
        put("😢", "슬픔 훌쩍");
        put("😭", "흑흑 엉엉 대성통곡 눈물");
        put("😮", "헉 깜짝 놀람 허걱");
        put("😱", "절규 충격");
        put("🤯", "멘붕");
        put("😐", "정색");
        put("😟", "심각 걱정");
        put("😩", "힘듦 피곤");
        put("😤", "흥 빠직");
        put("😠", "짜증 화남");
        put("😡", "열받아 분노 버럭");
        put("😴", "졸려 졸림 쿨쿨");
        put("🥺", "아잉 애교");
        put("😰", "부르르 당황 땀땀");
        put("🤔", "궁금 생각");
        put("❤️", "하트");
        put("💔", "깨진하트");
        put("🎂", "케이크 케익");
        put("🎁", "선물");
        put("✌️", "브이");
    }

    static String emoji(String text) {
        Matcher m = NAME.matcher(text);
        StringBuffer out = new StringBuffer();
        while (m.find()) { String e = EMOJI.get(m.group(1)); m.appendReplacement(out, Matcher.quoteReplacement(e == null ? m.group() : e)); }
        return m.appendTail(out).toString();
    }
}
