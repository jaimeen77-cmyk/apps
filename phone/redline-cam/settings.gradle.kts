pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }
dependencyResolutionManagement {
    repositories {
        google(); mavenCentral()
        maven("https://devrepo.kakaomobility.com/repository/kakao-mobility-android-knsdk-public/")
        maven("https://www.jitpack.io")   // a dependency of the Kakao SDK
    }
}
rootProject.name = "redline-cam"
include(":app")
