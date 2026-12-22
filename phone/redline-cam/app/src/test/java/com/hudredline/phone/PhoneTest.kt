package com.hudredline.phone

import org.junit.Assert.*
import org.junit.Test

class PhoneTest {
    @Test fun carAddress() {
        assertEquals("192.168.10.1", CarLink.host(" http://192.168.10.1:18889/gif "))
        assertEquals("172.16.250.248", CarLink.host("172.16.250.248"))
        listOf("", "8.8.8.8", "example.com", "192.168.1", "192.168.1.300", "172.32.0.1").forEach { assertNull(it, CarLink.host(it)) }
    }
    @Test fun labels() {
        assertEquals("신호·과속", Cams.label("KNSafetyCode_SignalAndSpeedViolationCamera"))
        assertEquals("과속 (후면)", Cams.label("SpeedViolationBackwardCamera"))
        assertEquals("구간 단속 시작", Cams.label("SpeedViolationSectionInOnlyCamera"))
        assertEquals("구간 단속 끝 (후면)", Cams.label("SpeedViolationSectionOutBackwardCamera"))
        assertEquals("구간 단속 중", Cams.label("SpeedViolationSectionHalf"))
        assertNull(Cams.label("Hump")); assertNull(Cams.label("ParkingViolationCamera"))
        assertEquals("과속 · 320m · 제한 80", Cams.line(Cams.Cam("SpeedViolationCamera", 320, 80, 0)))
    }
}
