package com.bookmytable_app

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule

/**
 * Exposes build-time environment configuration (injected by Gradle as
 * BuildConfig fields) to the JavaScript layer as `NativeModules.BMTBuildConfig`.
 */
class BMTBuildConfigModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "BMTBuildConfig"

    override fun getConstants(): Map<String, Any> =
        mapOf(
            "apiUrl" to BuildConfig.BMT_API_URL,
            "socketUrl" to BuildConfig.BMT_SOCKET_URL,
            "environment" to BuildConfig.BMT_ENVIRONMENT,
        )
}
