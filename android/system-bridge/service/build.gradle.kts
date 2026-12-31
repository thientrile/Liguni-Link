plugins { id("com.android.application") }

android {
    namespace = "io.liguni.bridge.service"
    compileSdk = 37
    defaultConfig {
        minSdk = 29
        applicationId = "io.liguni.bridge.service"
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies { implementation(project(":system-bridge:sdk")) }
