package com.bookmytable_app

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Native Android module for BookMyTable in-app APK updates.
 * - Reads actual installed versionName / versionCode from PackageManager.
 * - Downloads APK over HTTPS only with progress events.
 * - Verifies SHA-256 digest before allowing installation.
 * - Launches the native Android Package Installer via FileProvider.
 */
class BMTAppUpdaterModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val isDownloading = AtomicBoolean(false)
    private val cancelRequested = AtomicBoolean(false)

    @Volatile
    private var activeConnection: HttpURLConnection? = null

    override fun getName(): String = "BMTAppUpdater"

    override fun getConstants(): Map<String, Any> {
        val packageManager = reactContext.packageManager
        val packageName = reactContext.packageName
        return try {
            val info = packageManager.getPackageInfo(packageName, 0)
            mapOf(
                "versionName" to (info.versionName ?: "1.0"),
                "versionCode" to PackageInfoCompat.getLongVersionCode(info).toDouble(),
                "packageName" to packageName,
            )
        } catch (e: Exception) {
            mapOf(
                "versionName" to BuildConfig.VERSION_NAME,
                "versionCode" to BuildConfig.VERSION_CODE.toDouble(),
                "packageName" to packageName,
            )
        }
    }

    @ReactMethod
    fun addListener(eventName: String) {
        // Required for NativeEventEmitter compatibility.
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required for NativeEventEmitter compatibility.
    }

    @ReactMethod
    fun getInstalledVersion(promise: Promise) {
        try {
            val packageName = reactContext.packageName
            val info = reactContext.packageManager.getPackageInfo(packageName, 0)
            val result = Arguments.createMap().apply {
                putString("versionName", info.versionName ?: BuildConfig.VERSION_NAME)
                putDouble("versionCode", PackageInfoCompat.getLongVersionCode(info).toDouble())
                putString("packageName", packageName)
            }
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("VERSION_READ_ERROR", e.message ?: "Failed to read installed version", e)
        }
    }

    @ReactMethod
    fun canRequestPackageInstalls(promise: Promise) {
        try {
            val allowed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                reactContext.packageManager.canRequestPackageInstalls()
            } else {
                true
            }
            promise.resolve(allowed)
        } catch (e: Exception) {
            promise.reject("PERMISSION_CHECK_ERROR", e.message ?: "Failed to check install permission", e)
        }
    }

    @ReactMethod
    fun openUnknownAppSourcesSettings(promise: Promise) {
        try {
            val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:${reactContext.packageName}")
                )
            } else {
                Intent(Settings.ACTION_SECURITY_SETTINGS)
            }.apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("SETTINGS_OPEN_ERROR", e.message ?: "Could not open install settings", e)
        }
    }

    @ReactMethod
    fun cancelDownload() {
        cancelRequested.set(true)
        try {
            activeConnection?.disconnect()
        } catch (_: Exception) {
        }
    }

    @ReactMethod
    fun cleanupTempApks(promise: Promise) {
        try {
            val dir = File(reactContext.cacheDir, "updates")
            if (dir.exists()) {
                dir.listFiles()?.forEach { file ->
                    if (file.isFile) {
                        file.delete()
                    }
                }
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun downloadAndVerifyApk(
        downloadUrl: String,
        expectedSha256: String,
        versionCode: Double,
        promise: Promise,
    ) {
        val cleanUrl = downloadUrl.trim()
        val parsedUrl = try {
            URL(cleanUrl)
        } catch (e: Exception) {
            promise.reject("INVALID_URL", "Download URL is invalid.")
            return
        }

        if (!parsedUrl.protocol.equals("https", ignoreCase = true) || parsedUrl.host.isNullOrBlank()) {
            promise.reject("UNSAFE_URL", "Only HTTPS download URLs are permitted.")
            return
        }

        val normalizedExpected = expectedSha256.trim().lowercase()
        if (!Regex("^[a-f0-9]{64}$").matches(normalizedExpected)) {
            promise.reject("INVALID_CHECKSUM", "Expected SHA-256 checksum is invalid.")
            return
        }

        if (!isDownloading.compareAndSet(false, true)) {
            promise.reject("DOWNLOAD_IN_PROGRESS", "An update download is already in progress.")
            return
        }

        cancelRequested.set(false)

        Thread {
            val updatesDir = File(reactContext.cacheDir, "updates").apply { mkdirs() }
            val safeVersionCode = versionCode.toLong().coerceAtLeast(1L)
            val tempFile = File(updatesDir, "BookMyTable-$safeVersionCode.apk.tmp")
            val finalFile = File(updatesDir, "BookMyTable-$safeVersionCode.apk")
            var connection: HttpURLConnection? = null

            try {
                if (tempFile.exists()) tempFile.delete()
                if (finalFile.exists()) finalFile.delete()

                var currentUrl = parsedUrl
                var redirects = 0
                while (redirects < 5) {
                    if (!currentUrl.protocol.equals("https", ignoreCase = true)) {
                        throw SecurityException("Redirected to non-HTTPS URL; download rejected.")
                    }
                    connection = (currentUrl.openConnection() as HttpURLConnection).apply {
                        connectTimeout = 15000
                        readTimeout = 30000
                        instanceFollowRedirects = false
                        requestMethod = "GET"
                    }
                    activeConnection = connection
                    connection.connect()

                    val code = connection.responseCode
                    if (code in listOf(301, 302, 303, 307, 308)) {
                        val location = connection.getHeaderField("Location")
                            ?: throw IllegalStateException("Redirect missing Location header.")
                        connection.disconnect()
                        currentUrl = URL(currentUrl, location)
                        redirects += 1
                        continue
                    }

                    if (code !in 200..299) {
                        throw IllegalStateException("Server returned HTTP $code while downloading update.")
                    }
                    break
                }

                val conn = connection ?: throw IllegalStateException("Failed to open download connection.")
                if (redirects >= 5) {
                    throw IllegalStateException("Too many redirects while downloading update.")
                }

                val totalBytes = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    conn.contentLengthLong
                } else {
                    conn.contentLength.toLong()
                }

                val digest = MessageDigest.getInstance("SHA-256")
                var bytesWritten = 0L
                var lastEmitTime = 0L

                conn.inputStream.use { input ->
                    FileOutputStream(tempFile).use { output ->
                        val buffer = ByteArray(16 * 1024)
                        while (true) {
                            if (cancelRequested.get()) {
                                throw InterruptedException("Download cancelled by user.")
                            }
                            val read = input.read(buffer)
                            if (read == -1) break
                            output.write(buffer, 0, read)
                            digest.update(buffer, 0, read)
                            bytesWritten += read

                            val now = System.currentTimeMillis()
                            if (now - lastEmitTime >= 150L || (totalBytes > 0 && bytesWritten >= totalBytes)) {
                                lastEmitTime = now
                                val progress = if (totalBytes > 0) {
                                    (bytesWritten.toDouble() / totalBytes.toDouble()).coerceIn(0.0, 1.0)
                                } else {
                                    -1.0
                                }
                                emitProgress(progress, bytesWritten, totalBytes)
                            }
                        }
                        output.flush()
                    }
                }

                if (bytesWritten <= 0L) {
                    throw IllegalStateException("Downloaded APK file is empty.")
                }

                val actualSha256 = digest.digest().joinToString("") { "%02x".format(it) }
                if (!actualSha256.equals(normalizedExpected, ignoreCase = true)) {
                    tempFile.delete()
                    promise.reject(
                        "CHECKSUM_MISMATCH",
                        "Downloaded APK failed SHA-256 integrity verification and was deleted."
                    )
                    return@Thread
                }

                if (!tempFile.renameTo(finalFile)) {
                    tempFile.copyTo(finalFile, overwrite = true)
                    tempFile.delete()
                }

                emitProgress(1.0, bytesWritten, if (totalBytes > 0) totalBytes else bytesWritten)

                val result = Arguments.createMap().apply {
                    putString("filePath", finalFile.absolutePath)
                    putString("sha256", actualSha256)
                    putDouble("bytes", bytesWritten.toDouble())
                }
                promise.resolve(result)
            } catch (e: InterruptedException) {
                tempFile.delete()
                finalFile.delete()
                promise.reject("DOWNLOAD_CANCELLED", "Update download was cancelled.")
            } catch (e: SecurityException) {
                tempFile.delete()
                finalFile.delete()
                promise.reject("UNSAFE_URL", e.message ?: "Unsafe download URL.")
            } catch (e: Exception) {
                tempFile.delete()
                finalFile.delete()
                promise.reject("DOWNLOAD_FAILED", e.message ?: "Failed to download update APK.", e)
            } finally {
                try {
                    connection?.disconnect()
                } catch (_: Exception) {
                }
                activeConnection = null
                isDownloading.set(false)
            }
        }.start()
    }

    @ReactMethod
    fun installApk(filePath: String, promise: Promise) {
        try {
            val updatesDir = File(reactContext.cacheDir, "updates").canonicalFile
            val apkFile = File(filePath).canonicalFile
            if (!apkFile.path.startsWith(updatesDir.path) || !apkFile.exists()) {
                promise.reject("APK_NOT_FOUND", "Update APK file not found or invalid path.")
                return
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                !reactContext.packageManager.canRequestPackageInstalls()
            ) {
                promise.reject(
                    "INSTALL_PERMISSION_REQUIRED",
                    "Please allow BookMyTable to install updates from this source."
                )
                return
            }

            val apkUri = FileProvider.getUriForFile(
                reactContext,
                "${reactContext.packageName}.fileprovider",
                apkFile
            )

            val installIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(apkUri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }

            reactContext.startActivity(installIntent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("INSTALL_FAILED", e.message ?: "Could not launch package installer.", e)
        }
    }

    private fun emitProgress(progress: Double, bytesWritten: Long, totalBytes: Long) {
        if (!reactContext.hasActiveReactInstance()) return
        val params = Arguments.createMap().apply {
            putDouble("progress", progress)
            putDouble("bytesWritten", bytesWritten.toDouble())
            putDouble("totalBytes", totalBytes.toDouble())
        }
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("BMTAppUpdateProgress", params)
    }
}
