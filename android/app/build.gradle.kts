import java.util.Properties

plugins {
    id("com.android.application")
}

// Release signing: ~/.android/burgers-il.properties (storeFile, storePassword, keyAlias, keyPassword),
// or the env vars BURGERS_KEYSTORE / _PASSWORD / _ALIAS / _KEY_PASSWORD (CI). Never committed.
val signing = Properties().apply {
    val f = File(System.getProperty("user.home"), ".android/burgers-il.properties")
    if (f.exists()) f.inputStream().use { load(it) }
    System.getenv("BURGERS_KEYSTORE")?.let { setProperty("storeFile", it) }
    System.getenv("BURGERS_KEYSTORE_PASSWORD")?.let { setProperty("storePassword", it) }
    System.getenv("BURGERS_KEY_ALIAS")?.let { setProperty("keyAlias", it) }
    System.getenv("BURGERS_KEY_PASSWORD")?.let { setProperty("keyPassword", it) }
}

android {
    namespace = "io.github.dor2500.burgersil"
    compileSdk = 35

    defaultConfig {
        applicationId = "io.github.dor2500.burgersil"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    signingConfigs {
        create("release") {
            if (signing.getProperty("storeFile") != null) {
                storeFile = file(signing.getProperty("storeFile"))
                storePassword = signing.getProperty("storePassword")
                keyAlias = signing.getProperty("keyAlias")
                keyPassword = signing.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (signing.getProperty("storeFile") != null) signingConfig = signingConfigs.getByName("release")
        }
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.core:core-splashscreen:1.0.1")
    implementation("androidx.work:work-runtime:2.9.1")
}
