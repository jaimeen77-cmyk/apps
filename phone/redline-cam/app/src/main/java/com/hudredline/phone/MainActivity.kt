package com.hudredline.phone

import android.Manifest
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.InputType
import android.util.Base64
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import java.security.MessageDigest

class MainActivity : Activity() {
    private lateinit var key: EditText
    private lateinit var car: EditText
    private lateinit var go: Button
    private lateinit var live: TextView
    private val ui = Handler(Looper.getMainLooper())
    private val tick = object : Runnable { override fun run() { show(); ui.postDelayed(this, 500) } }
    private val prefs get() = getSharedPreferences("app", Context.MODE_PRIVATE)

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        val pad = (16 * resources.displayMetrics.density).toInt()
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(pad, pad, pad, pad) }
        fun text(s: String, size: Float = 15f) = TextView(this).apply { text = s; textSize = size; setPadding(0, pad / 2, 0, pad / 4); box.addView(this) }
        fun copy(label: String, v: String) = text("$label (누르면 복사)\n$v").setOnClickListener {
            getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText(label, v))
            Toast.makeText(this, "복사했습니다", Toast.LENGTH_SHORT).show()
        }
        text("레드라인 카메라 확인 ${BuildConfig.VERSION_NAME}", 20f)
        go = Button(this).apply { setOnClickListener { if (DriveService.running) stop() else start() }; box.addView(this) }
        live = text("", 18f)
        text("카카오 네이티브 앱 키")
        key = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            setText(prefs.getString("key", "")); box.addView(this)
        }
        text("차 주소 (차의 QR 페이지 주소, 예: 192.168.x.x)")
        car = EditText(this).apply { inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI; setText(prefs.getString("car", "")); box.addView(this) }
        text("카카오 개발자 사이트에 등록할 값", 17f)
        copy("패키지명", packageName)
        copy("키 해시", keyHash())
        setContentView(ScrollView(this).apply {
            fitsSystemWindows = true
            addView(box)
        })
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_HIDDEN)
    }

    override fun onResume() { super.onResume(); ui.post(tick) }
    override fun onPause() { ui.removeCallbacks(tick); save(); super.onPause() }

    private fun save() = prefs.edit().putString("key", key.text.toString().trim()).putString("car", car.text.toString().trim()).apply()

    private fun start() {
        save()
        if (key.text.isBlank()) { Toast.makeText(this, "카카오 키를 먼저 넣어 주세요", Toast.LENGTH_LONG).show(); return }
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            val w = mutableListOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
            if (Build.VERSION.SDK_INT >= 33) w += Manifest.permission.POST_NOTIFICATIONS
            requestPermissions(w.toTypedArray(), 1); return
        }
        startForegroundService(Intent(this, DriveService::class.java))
    }

    private fun stop() { stopService(Intent(this, DriveService::class.java)) }

    override fun onRequestPermissionsResult(code: Int, p: Array<String>, r: IntArray) {
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) start()
        else Toast.makeText(this, "정확한 위치 권한이 필요합니다", Toast.LENGTH_LONG).show()
    }

    private fun show() {
        val on = DriveService.running
        go.text = if (on) "끄기" else "시작"
        key.isEnabled = !on; car.isEnabled = !on
        val age = if (Guide.lastAt > 0) (System.currentTimeMillis() - Guide.lastAt) / 1000 else -1
        live.text = buildString {
            append("카카오: ").append(Guide.state)
            if (on && age > 5) append(" (").append(age).append("초째 소식 없음)")
            append("\n속도: ").append(if (Guide.speed >= 0) "${Guide.speed} km/h" else "-")
            append("\n인터넷: ").append(if (!on) "-" else if (DriveService.internet) "됨" else "안 됨")
            append("\n차: ").append(if (on) "${DriveService.car} (${DriveService.answers}/${DriveService.tries})" else "-")
            append("\n\n앞쪽 카메라 ").append(Guide.cams.size).append("대")
            Guide.cams.take(5).forEach { append("\n").append(Cams.line(it)) }
        }
        live.setTextColor(if (Guide.cams.isNotEmpty()) Color.rgb(255, 120, 90) else key.currentTextColor)
    }

    private fun keyHash(): String {
        val s = packageManager.getPackageInfo(packageName, PackageManager.GET_SIGNING_CERTIFICATES).signingInfo!!.apkContentsSigners[0]
        return Base64.encodeToString(MessageDigest.getInstance("SHA").digest(s.toByteArray()), Base64.NO_WRAP)
    }
}
