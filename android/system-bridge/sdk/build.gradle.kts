plugins { id("com.android.library") }

android {
    namespace = "io.liguni.bridge.sdk"
    compileSdk = 37
    defaultConfig {
        minSdk = 29
    }
    buildFeatures { aidl = true }
}

dependencies { testImplementation("junit:junit:4.13.2") }
