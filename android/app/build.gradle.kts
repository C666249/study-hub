plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "io.github.c666249.studyhub"
    compileSdk = 35

    defaultConfig {
        applicationId = "io.github.c666249.studyhub"
        minSdk = 26
        targetSdk = 35
        // Chapter-only orientation release; build from the synchronized web contract.
        versionCode = 13
        versionName = "1.2.8"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }
}
