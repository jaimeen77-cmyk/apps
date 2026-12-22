package com.hudredline.phone

/** What the Kakao SDK calls a camera (KNSafetyCode name) -> the words on the screen. null: not a camera we show. */
object Cams {
    class Cam(val code: String, val distance: Int, val limit: Int, val average: Int)

    fun label(code: String): String? {
        val c = code.removePrefix("KNSafetyCode_")
        val back = if (c.contains("Backward")) " (후면)" else ""
        return when {
            c.startsWith("SpeedViolationSectionIn") -> "구간 단속 시작$back"
            c.startsWith("SpeedViolationSectionOut") -> "구간 단속 끝$back"
            c.startsWith("SpeedViolationSection") -> "구간 단속 중"
            c.startsWith("SignalAndSpeedViolation") -> "신호·과속$back"
            c == "SignalViolationCamera" -> "신호"
            c.startsWith("MovableSpeedViolation") -> "이동식 과속"
            c.startsWith("BoxedSpeedViolation") -> "박스형 과속"
            c.startsWith("SpeedViolation") -> "과속$back"
            else -> null
        }
    }

    fun line(c: Cam): String = buildString {
        append(label(c.code)).append(" · ").append(c.distance).append("m")
        if (c.limit > 0) append(" · 제한 ").append(c.limit)
        if (c.average > 0) append(" · 평균 ").append(c.average)
    }
}
