plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
android {
    namespace = "com.hudredline.phone"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.hudredline.phone"
        minSdk = 29
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a") }
    }
    // The signing key stays out of the repository (it is public). Its hash is registered at Kakao, so keep the same key.
    val key = System.getenv("REDLINE_CAM_KEYSTORE")
    if (key != null) {
        signingConfigs.getByName("debug") { storeFile = file(key); storePassword = "android"; keyAlias = "redline"; keyPassword = "android" }
    }
    buildFeatures { buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}
dependencies {
    implementation("com.kakaomobility.knsdk:knsdk_ui:1.12.7")
    // used by the SDK, not declared by it
    implementation("androidx.constraintlayout:constraintlayout:2.1.4")
    implementation("androidx.databinding:viewbinding:8.7.3")
    testImplementation("junit:junit:4.13.2")
}
