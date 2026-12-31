package com.bookmytable_app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.modules.core.DeviceEventManagerModule

/**
 * Lightweight native Android speech-to-text module backed by
 * `android.speech.SpeechRecognizer`.
 *
 * - Zero third-party dependencies (compatible with RN 0.89 / New Architecture).
 * - Supports partial (interim) results and selectable BCP-47 locales (e.g. `en-IN`, `hi-IN`).
 * - Prevents duplicate concurrent sessions and releases resources on unmount / invalidate.
 */
class BMTSpeechRecognitionModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private var speechRecognizer: SpeechRecognizer? = null
    private var isListening = false

    override fun getName(): String = "BMTSpeechRecognition"

    private fun emit(event: String, params: Map<String, Any?> = emptyMap()) {
        if (!reactContext.hasActiveReactInstance()) {
            return
        }
        val map = Arguments.createMap()
        map.putString("type", event)
        for ((key, value) in params) {
            when (value) {
                null -> map.putNull(key)
                is String -> map.putString(key, value)
                is Boolean -> map.putBoolean(key, value)
                is Int -> map.putInt(key, value)
                is Double -> map.putDouble(key, value)
                else -> map.putString(key, value.toString())
            }
        }
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(EVENT_NAME, map)
    }

    private fun mapErrorCode(error: Int): Pair<String, String> = when (error) {
        SpeechRecognizer.ERROR_AUDIO -> "audio" to "Audio recording error. Please check your microphone."
        SpeechRecognizer.ERROR_CLIENT -> "client" to "Voice recognition was cancelled."
        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ->
            "permission_denied" to "Microphone permission is required for voice input."
        SpeechRecognizer.ERROR_NETWORK -> "network" to "Network error during speech recognition. Please try again."
        SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "timeout" to "Speech recognition timed out. Please try again."
        SpeechRecognizer.ERROR_NO_MATCH -> "no_match" to "Didn't catch that. Please try speaking clearly."
        SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "busy" to "Voice recognizer is busy. Please try again in a moment."
        SpeechRecognizer.ERROR_SERVER -> "server" to "Speech recognition service error. Please try again."
        SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "timeout" to "No speech detected. Tap the mic and try again."
        else -> "unknown" to "Speech recognition failed. Please try again."
    }

    private fun createListener(): RecognitionListener = object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) {
            emit("ready")
        }

        override fun onBeginningOfSpeech() {
            emit("start")
        }

        override fun onRmsChanged(rmsdB: Float) {
            // Avoid spamming JS bridge with raw audio levels
        }

        override fun onBufferReceived(buffer: ByteArray?) {}

        override fun onEndOfSpeech() {
            emit("end")
        }

        override fun onError(error: Int) {
            isListening = false
            val (code, message) = mapErrorCode(error)
            emit("error", mapOf("code" to code, "message" to message))
        }

        override fun onResults(results: Bundle?) {
            isListening = false
            val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
            val transcript = matches?.firstOrNull()?.trim().orEmpty()
            emit("result", mapOf("transcript" to transcript))
        }

        override fun onPartialResults(partialResults: Bundle?) {
            val matches = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
            val transcript = matches?.firstOrNull()?.trim().orEmpty()
            if (transcript.isNotEmpty()) {
                emit("partial", mapOf("transcript" to transcript))
            }
        }

        override fun onEvent(eventType: Int, params: Bundle?) {}
    }

    @ReactMethod
    fun isAvailable(promise: Promise) {
        try {
            val available = SpeechRecognizer.isRecognitionAvailable(reactContext)
            promise.resolve(available)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun startListening(language: String?, promise: Promise) {
        val hasPerm = ContextCompat.checkSelfPermission(
            reactContext,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED

        if (!hasPerm) {
            promise.reject("PERMISSION_DENIED", "Microphone permission is required for voice input.")
            return
        }

        UiThreadUtil.runOnUiThread {
            try {
                if (!SpeechRecognizer.isRecognitionAvailable(reactContext)) {
                    promise.reject("UNAVAILABLE", "Speech recognition is not available on this device.")
                    return@runOnUiThread
                }

                // Tear down any previous session to guarantee only one active recognizer
                if (isListening) {
                    try {
                        speechRecognizer?.cancel()
                    } catch (_: Exception) {}
                    isListening = false
                }
                if (speechRecognizer == null) {
                    speechRecognizer = SpeechRecognizer.createSpeechRecognizer(reactContext).apply {
                        setRecognitionListener(createListener())
                    }
                }

                val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                    putExtra(
                        RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                        RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
                    )
                    putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                    putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
                    putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, reactContext.packageName)
                    if (!language.isNullOrBlank()) {
                        putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
                        putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, language)
                    }
                }

                isListening = true
                speechRecognizer?.startListening(intent)
                promise.resolve(true)
            } catch (e: Exception) {
                isListening = false
                promise.reject("START_FAILED", e.message ?: "Failed to start voice recognition.")
            }
        }
    }

    @ReactMethod
    fun stopListening(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                speechRecognizer?.stopListening()
                isListening = false
                promise.resolve(true)
            } catch (e: Exception) {
                isListening = false
                promise.resolve(false)
            }
        }
    }

    @ReactMethod
    fun cancelListening(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                speechRecognizer?.cancel()
                isListening = false
                promise.resolve(true)
            } catch (e: Exception) {
                isListening = false
                promise.resolve(false)
            }
        }
    }

    @ReactMethod
    fun destroyRecognizer(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            cleanup()
            promise.resolve(true)
        }
    }

    @ReactMethod
    fun addListener(eventName: String) {
        // Required for NativeEventEmitter compatibility
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required for NativeEventEmitter compatibility
    }

    private fun cleanup() {
        isListening = false
        try {
            speechRecognizer?.cancel()
            speechRecognizer?.destroy()
        } catch (_: Exception) {
        } finally {
            speechRecognizer = null
        }
    }

    override fun invalidate() {
        UiThreadUtil.runOnUiThread { cleanup() }
        super.invalidate()
    }

    companion object {
        const val EVENT_NAME = "bmtSpeechEvent"
    }
}
