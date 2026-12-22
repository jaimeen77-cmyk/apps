package com.hudredline.phone

import android.content.Context
import android.os.Handler
import android.os.Looper
import com.kakaomobility.knsdk.KNLanguageType
import com.kakaomobility.knsdk.KNSDK
import com.kakaomobility.knsdk.common.objects.KNError
import com.kakaomobility.knsdk.guidance.knguidance.KNDriveGuidance
import com.kakaomobility.knsdk.guidance.knguidance.KNGuidance
import com.kakaomobility.knsdk.guidance.knguidance.KNGuidance_GuideStateDelegate
import com.kakaomobility.knsdk.guidance.knguidance.KNGuidance_LocationGuideDelegate
import com.kakaomobility.knsdk.guidance.knguidance.KNGuidance_SafetyGuideDelegate
import com.kakaomobility.knsdk.guidance.knguidance.KNGuidance_VoiceGuideDelegate
import com.kakaomobility.knsdk.guidance.knguidance.KNGuideRouteChangeReason
import com.kakaomobility.knsdk.guidance.knguidance.common.KNLocation
import com.kakaomobility.knsdk.guidance.knguidance.locationguide.KNGuide_Location
import com.kakaomobility.knsdk.guidance.knguidance.routeguide.objects.KNMultiRouteInfo
import com.kakaomobility.knsdk.guidance.knguidance.safetyguide.KNGuide_Safety
import com.kakaomobility.knsdk.guidance.knguidance.safetyguide.objects.KNSafety
import com.kakaomobility.knsdk.guidance.knguidance.safetyguide.objects.KNSafety_Camera
import com.kakaomobility.knsdk.guidance.knguidance.safetyguide.objects.KNSafety_Section
import com.kakaomobility.knsdk.guidance.knguidance.voiceguide.KNGuide_Voice
import com.kakaomobility.knsdk.trip.kntrip.knroute.KNRoute
import kotlin.math.hypot

/** Kakao's drive without a destination: the cameras ahead. What it says is only shown, never kept (Kakao's terms). */
object Guide : KNGuidance_GuideStateDelegate, KNGuidance_LocationGuideDelegate, KNGuidance_SafetyGuideDelegate, KNGuidance_VoiceGuideDelegate {
    private val main = Handler(Looper.getMainLooper())
    private var ready = false
    private var guidance: KNGuidance? = null

    var state = "꺼짐"; private set
    var speed = -1; private set
    var cams: List<Cams.Cam> = emptyList(); private set
    var updates = 0; private set
    var lastAt = 0L; private set

    fun start(c: Context, key: String) {
        if (guidance != null) return
        if (ready) return drive()
        state = "카카오 연결 중"
        KNSDK.initializeWithAppKey(
            aAppKey = key, aClientVersion = BuildConfig.VERSION_NAME,
            aLangType = KNLanguageType.KNLanguageType_KOREAN,
            aCompletion = { e: KNError? ->
                main.post {
                    ready = e == null
                    if (e != null) state = "카카오 오류 ${e.code}: ${e.msg}" else if (DriveService.running) drive() else state = "꺼짐"
                }
            },
        )
    }

    private fun drive() {
        val g = KNSDK.sharedGuidance() as? KNDriveGuidance ?: run { state = "카카오 안내를 열지 못함"; return }
        g.guideStateDelegate = this; g.locationGuideDelegate = this
        g.safetyGuideDelegate = this; g.voiceGuideDelegate = this
        g.useBackgroundUpdate = true
        guidance = g; updates = 0; lastAt = 0
        state = "GPS 기다리는 중"
        g.startWithoutTrip()
    }

    fun stop() {
        guidance?.let { runCatching { it.stop() } }
        guidance = null; cams = emptyList(); speed = -1; state = "꺼짐"
    }

    override fun guidanceDidUpdateLocation(g: KNGuidance, loc: KNGuide_Location) {
        val gps = loc.gpsMatched
        val here = loc.location
        val list = g.safetyGuide?.safetiesOnGuide.orEmpty().filter { !it.passed && Cams.label(it.code.name) != null }.map { s ->
            // on the road when the SDK knows the road, else straight (its coordinates are metres)
            val d = here?.distToLocation(s.location) ?: hypot(s.location.pos.x.toDouble() - gps.pos.x, s.location.pos.y.toDouble() - gps.pos.y).toInt()
            Cams.Cam(s.code.name, d, (s as? KNSafety_Camera)?.speedLimit ?: 0, (s as? KNSafety_Section)?.sectionAvrSpeed ?: 0)
        }.sortedBy { it.distance }
        val v = gps.speed
        main.post {
            if (guidance == null) return@post
            state = "받는 중"; speed = v; cams = list; updates++; lastAt = System.currentTimeMillis()
        }
    }

    override fun shouldPlayVoiceGuide(g: KNGuidance, v: KNGuide_Voice, data: MutableList<ByteArray>) = false   // the navigation speaks, not we
    override fun willPlayVoiceGuide(g: KNGuidance, v: KNGuide_Voice) {}
    override fun didFinishPlayVoiceGuide(g: KNGuidance, v: KNGuide_Voice) {}
    override fun guidanceDidUpdateSafetyGuide(g: KNGuidance, s: KNGuide_Safety?) {}
    override fun guidanceDidUpdateAroundSafeties(g: KNGuidance, s: List<KNSafety>?) {}
    override fun guidanceGuideStarted(g: KNGuidance) {}
    override fun guidanceCheckingRouteChange(g: KNGuidance) {}
    override fun guidanceRouteUnchanged(g: KNGuidance) {}
    override fun guidanceRouteUnchangedWithError(g: KNGuidance, e: KNError) {}
    override fun guidanceOutOfRoute(g: KNGuidance) {}
    override fun guidanceRouteChanged(g: KNGuidance, from: KNRoute, fromLoc: KNLocation, to: KNRoute, toLoc: KNLocation, reason: KNGuideRouteChangeReason) {}
    override fun guidanceGuideEnded(g: KNGuidance) { main.post { if (g === guidance) state = "카카오가 안내를 끝냄" } }
    override fun guidanceDidUpdateRoutes(g: KNGuidance, routes: List<KNRoute>, info: KNMultiRouteInfo?) {}
    override fun guidanceDidUpdateIndoorRoute(g: KNGuidance, route: KNRoute?) {}
}
