package com.hudredline.phone

import android.app.Application
import com.kakaomobility.knsdk.KNSDK

class App : Application() {
    override fun onCreate() { super.onCreate(); KNSDK.install(this, "$filesDir/knsdk") }
}
