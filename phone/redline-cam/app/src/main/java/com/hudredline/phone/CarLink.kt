package com.hudredline.phone

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import java.net.HttpURLConnection
import java.net.URL

/** Can the phone reach the helper in the car, and does it still have the internet while on the car's Wi-Fi? */
object CarLink {
    const val PORT = 18889

    class Result(val ok: Boolean, val text: String)

    /** "http://192.168.10.1:18889/gif", "192.168.10.1" ... -> "192.168.10.1"; only addresses of a private network */
    fun host(typed: String): String? {
        val h = typed.trim().removePrefix("http://").substringBefore('/').substringBefore(':')
        val p = h.split('.').map { it.toIntOrNull() ?: return null }
        if (p.size != 4 || p.any { it !in 0..255 }) return null
        val own = p[0] == 10 || (p[0] == 172 && p[1] in 16..31) || (p[0] == 192 && p[1] == 168)
        return if (own) p.joinToString(".") else null
    }

    fun internet(c: Context): Boolean {
        val m = c.getSystemService(ConnectivityManager::class.java)
        return m.getNetworkCapabilities(m.activeNetwork)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true
    }

    // The car's Wi-Fi may have no internet: Android then sends traffic over mobile data, so ask for the Wi-Fi itself.
    @Suppress("DEPRECATION")
    private fun wifi(c: Context): Network? {
        val m = c.getSystemService(ConnectivityManager::class.java)
        return m.allNetworks.firstOrNull { m.getNetworkCapabilities(it)?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true }
    }

    /** Off the main thread. Only asks for the page; nothing is sent to the car in this version. */
    fun check(c: Context, typed: String): Result {
        val h = host(typed) ?: return Result(false, "차 주소가 없거나 틀림")
        val w = wifi(c) ?: return Result(false, "휴대폰이 Wi-Fi에 연결되지 않음")
        val t = System.nanoTime()
        var conn: HttpURLConnection? = null
        return try {
            conn = w.openConnection(URL("http://$h:$PORT/")) as HttpURLConnection
            conn.connectTimeout = 3000; conn.readTimeout = 3000; conn.instanceFollowRedirects = false
            val code = conn.responseCode
            val ours = code == 200 && conn.inputStream.bufferedReader().use { it.readText() }.contains("Redline")
            val ms = (System.nanoTime() - t) / 1_000_000
            if (ours) Result(true, "차 도우미 응답 ${ms}ms") else Result(false, "다른 응답 ($code)")
        } catch (e: Exception) {
            Result(false, "응답 없음 (${e.javaClass.simpleName})")
        } finally { conn?.disconnect() }
    }
}
