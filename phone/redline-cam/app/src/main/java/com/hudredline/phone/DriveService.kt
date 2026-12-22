package com.hudredline.phone

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder

/** Keeps the drive going with another navigation in front or the screen off; asks for the car every 5 s. */
class DriveService : Service() {
    companion object {
        const val STOP = "stop"
        @Volatile var running = false; private set
        @Volatile var car = "아직 확인 안 함"; private set
        @Volatile var internet = false; private set
        @Volatile var tries = 0; private set
        @Volatile var answers = 0; private set
    }

    private var thread: HandlerThread? = null

    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        if (i?.action == STOP) { stopSelf(); return START_NOT_STICKY }
        if (running) return START_NOT_STICKY
        getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel("drive", "운전 중 카메라 확인", NotificationManager.IMPORTANCE_LOW))
        val f = PendingIntent.FLAG_IMMUTABLE
        val n = Notification.Builder(this, "drive").setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentTitle("레드라인 카메라 확인 중").setOngoing(true)
            .setContentIntent(PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), f))
            .addAction(Notification.Action.Builder(null, "끄기", PendingIntent.getService(this, 1, Intent(this, DriveService::class.java).setAction(STOP), f)).build())
            .build()
        startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
        running = true; tries = 0; answers = 0
        val p = getSharedPreferences("app", Context.MODE_PRIVATE)
        Guide.start(this, p.getString("key", "").orEmpty())
        val t = HandlerThread("car").also { it.start() }; thread = t
        val h = Handler(t.looper)
        h.post(object : Runnable {
            override fun run() {
                internet = CarLink.internet(this@DriveService)
                val r = CarLink.check(this@DriveService, p.getString("car", "").orEmpty())
                car = r.text; tries++; if (r.ok) answers++
                if (running) h.postDelayed(this, 5000)
            }
        })
        return START_NOT_STICKY
    }

    override fun onDestroy() { running = false; thread?.quitSafely(); Guide.stop(); super.onDestroy() }
}
