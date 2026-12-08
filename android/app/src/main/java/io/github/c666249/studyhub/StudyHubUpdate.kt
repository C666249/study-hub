package io.github.c666249.studyhub

import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.net.URL
import java.security.MessageDigest
import java.util.Locale
import javax.net.ssl.HttpsURLConnection

internal class StudyHubUpdate(private val activity: Activity, dark: () -> Boolean) {
    private val glass = StudyUpdateGlass(activity, dark)
    fun dispose() { glass.dismiss() }
    private var busy = false
    private val directory = File(activity.cacheDir, "studyhub-update")

    fun cleanInterruptedDownload() {
        directory.listFiles()?.filter { it.name.endsWith(".apk") && it != activeDownload }
            ?.forEach { it.delete() }
    }

    fun check() {
        if (busy) return
        cleanInterruptedDownload()
        glass.state("检查更新", "当前版本 " + BuildConfig.VERSION_NAME + " · 正在连接更新服务器…", cancel = false, checking = true)
        runTask {
            val manifest = connect(MANIFEST_URL) { connection ->
                JSONObject(connection.inputStream.use { stream ->
                    val output = ByteArrayOutputStream()
                    val buffer = ByteArray(4096)
                    while (true) {
                        val count = stream.read(buffer)
                        if (count < 0) break
                        require(output.size() + count <= 16384) { "更新清单过大" }
                        output.write(buffer, 0, count)
                    }
                    output.toString(Charsets.UTF_8.name())
                })
            }
            val version = manifest.getString("versionName")
            val versionCode = manifest.getLong("versionCode")
            val url = manifest.getString("apkUrl")
            val expectedUrl = "https://github.com/C666249/study-hub/releases/download/study-hub-v$version/StudyHub-$version.apk"
            val expectedSize = manifest.getLong("bytes")
            val expectedHash = manifest.getString("sha256")
            val certificate = manifest.getString("certificateSha256")
            require(manifest.getInt("schemaVersion") == 1 && manifest.getString("channel") == "stable"
                && manifest.getString("packageName") == activity.packageName && version.matches(Regex("[0-9]+\\.[0-9]+\\.[0-9]+"))
                && url == expectedUrl && expectedSize in 1..MAX_APK_BYTES
                && versionCode in 1..Int.MAX_VALUE.toLong() && expectedHash.matches(Regex("[a-f0-9]{64}"))) { "更新清单无效" }
            if (versionCode <= BuildConfig.VERSION_CODE) {
                finish("当前已是最新版本")
                return@runTask
            }
            require(certificate == installedCertificate()) { "更新签名与已安装版本不一致" }
            activity.runOnUiThread {
                busy = false
                if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread
                val size = String.format(Locale.ROOT, "%.2f MB", expectedSize / 1048576.0)
                glass.state("发现新版本", "Study Hub $version · $size\n覆盖安装，保留学习记录和本地题库。", "下载并安装", onAction = {
                    if (activity.packageManager.canRequestPackageInstalls()) {
                        downloadAndInstall(url, expectedSize, expectedHash, certificate, versionCode)
                    } else {
                        glass.dismiss()
                        activity.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${activity.packageName}")))
                        Toast.makeText(activity, "授权后请再次点击检查更新", Toast.LENGTH_LONG).show()
                    }
                })
            }
        }
    }

    private fun downloadAndInstall(url: String, expectedSize: Long, expectedHash: String, certificate: String, versionCode: Long) {
        glass.state("正在下载", "0.0% · 请保持网络连接", cancel = false, fraction = 0)
        runTask {
            directory.mkdirs()
            val apk = File.createTempFile("studyhub-", ".apk", directory)
            activeDownload = apk
            try {
                val digest = MessageDigest.getInstance("SHA-256")
                var bytes = 0L
                var lastShown = 0L
                connect(url) { connection ->
                    connection.inputStream.use { input ->
                        apk.outputStream().buffered().use { output ->
                            val buffer = ByteArray(64 * 1024)
                            while (true) {
                                val count = input.read(buffer)
                                if (count < 0) break
                                bytes += count
                                require(bytes <= expectedSize) { "安装包大小与清单不符" }
                                digest.update(buffer, 0, count)
                                output.write(buffer, 0, count)
                                val now = android.os.SystemClock.elapsedRealtime()
                                if (now - lastShown >= 150 || bytes == expectedSize) {
                                    lastShown = now
                                    val percent = String.format(Locale.ROOT, "%.1f%%", bytes * 100.0 / expectedSize)
                                    activity.runOnUiThread { glass.downloadProgress(percent + " · 正在下载", (bytes * 1000 / expectedSize).toInt()) }
                                }
                            }
                        }
                    }
                }
                require(bytes == expectedSize && digest.digest().hex() == expectedHash) { "安装包下载不完整或校验失败" }
                activity.runOnUiThread { glass.downloadProgress("100.0% · 正在校验安装包…", 1000) }
                @Suppress("DEPRECATION")
                val info = activity.packageManager.getPackageArchiveInfo(apk.path, signatureFlags())
                require(info != null && info.packageName == activity.packageName && packageVersion(info) == versionCode
                    && certificate(info) == certificate) { "APK 的包名、版本或签名与清单不一致" }
                submitInstall(apk, expectedSize)
                finish(null)
            } finally {
                apk.delete()
                activeDownload = null
            }
        }
    }

    private fun submitInstall(apk: File, size: Long) {
        val installer = activity.packageManager.packageInstaller
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
        params.setAppPackageName(activity.packageName)
        params.setSize(size)
        if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED)
        val id = installer.createSession(params)
        try {
            installer.openSession(id).use { session ->
                session.openWrite("base.apk", 0, size).use { output ->
                    apk.inputStream().use { it.copyTo(output) }
                    session.fsync(output)
                }
                val callback = Intent(activity, StudyHubInstallResult::class.java)
                val flags = PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
                val pending = PendingIntent.getBroadcast(activity, id, callback, flags)
                session.commit(pending.intentSender)
            }
        } catch (error: Exception) {
            installer.abandonSession(id)
            throw error
        }
    }

    private fun <T> connect(address: String, read: (HttpsURLConnection) -> T): T {
        val connection = URL(address).openConnection() as HttpsURLConnection
        connection.connectTimeout = 12000
        connection.readTimeout = 20000
        connection.setRequestProperty("Accept-Encoding", "identity")
        try {
            require(connection.responseCode == 200) { "更新服务器返回 HTTP ${connection.responseCode}" }
            return read(connection)
        } finally {
            connection.disconnect()
        }
    }

    private fun runTask(work: () -> Unit) {
        busy = true
        Thread {
            try { work() } catch (error: Exception) {
                activity.runOnUiThread {
                    busy = false
                    if (!activity.isDestroyed && !activity.isFinishing) {
                        glass.state("更新暂不可用", error.message ?: "网络连接异常，请重试", "重新检查", onAction = { check() })
                    }
                }
            }
        }.start()
    }

    private fun finish(message: String?) = activity.runOnUiThread {
        busy = false
        if (activity.isDestroyed || activity.isFinishing) return@runOnUiThread
        if (message == null) glass.dismiss()
        else glass.state("已是最新版本", "Study Hub " + BuildConfig.VERSION_NAME + "\n" + message)
    }

    @Suppress("DEPRECATION")
    private fun signatureFlags() = if (Build.VERSION.SDK_INT >= 28) PackageManager.GET_SIGNING_CERTIFICATES else PackageManager.GET_SIGNATURES

    @Suppress("DEPRECATION")
    private fun packageVersion(info: android.content.pm.PackageInfo) = if (Build.VERSION.SDK_INT >= 28) info.longVersionCode else info.versionCode.toLong()

    @Suppress("DEPRECATION")
    private fun installedCertificate() = certificate(activity.packageManager.getPackageInfo(activity.packageName, signatureFlags()))

    @Suppress("DEPRECATION")
    private fun certificate(info: android.content.pm.PackageInfo): String? {
        val signer = if (Build.VERSION.SDK_INT >= 28) info.signingInfo?.apkContentsSigners?.singleOrNull() else info.signatures?.singleOrNull()
        return signer?.let { MessageDigest.getInstance("SHA-256").digest(it.toByteArray()).hex() }
    }

    private fun ByteArray.hex() = joinToString("") { "%02x".format(it) }

    companion object {
        @Volatile private var activeDownload: File? = null
        private const val MAX_APK_BYTES = 150L * 1024 * 1024
        private const val MANIFEST_URL = "https://raw.githubusercontent.com/C666249/study-hub/studyhub-android-channel/stable.json"
    }
}

class StudyHubInstallResult : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                @Suppress("DEPRECATION")
                val confirmation = intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
                confirmation?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)?.let { context.startActivity(it) }
            }
            PackageInstaller.STATUS_SUCCESS -> Toast.makeText(context, "Study Hub 更新完成", Toast.LENGTH_SHORT).show()
            PackageInstaller.STATUS_FAILURE_ABORTED -> Toast.makeText(context, "已取消安装，可重新检查更新", Toast.LENGTH_SHORT).show()
            else -> Toast.makeText(context, "系统未能安装更新", Toast.LENGTH_LONG).show()
        }
    }
}
