package io.github.c666249.studyhub

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Insets
import android.view.WindowManager
import android.view.Gravity
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.ext.SdkExtensions
import android.provider.MediaStore
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsAnimation
import android.view.WindowInsetsController
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebChromeClient
import android.webkit.ValueCallback
import android.webkit.WebViewClient
import android.webkit.JavascriptInterface
import android.animation.ValueAnimator
import android.animation.ArgbEvaluator

class MainActivity : Activity() {
    private val update by lazy { StudyHubUpdate(this) { chromeDark } }
    private enum class PickerKind { PHOTO, DOCUMENT, PDF }
    private data class PendingPicker(val callback: ValueCallback<Array<Uri>>, val kind: PickerKind, val page: Uri)
    private var pendingPicker: PendingPicker? = null
    private val artifactBusy = java.util.concurrent.atomic.AtomicBoolean(false)
    private var artifactBytes: ByteArray? = null
    private var artifactShareMime: String? = null
    private lateinit var webView: WebView
    private lateinit var safeContent: View
    private var chromeDark = false
    private var chromeQuiz = false
    private var mapEdgeToEdge = false
    private var lastMapInsets: String? = null
    private var chromeColor = Color.rgb(254, 242, 242)
    private var chromeTarget = chromeColor
    private var chromeAnimation: ValueAnimator? = null
    private var showingOfflinePage = false
    private lateinit var startupPanel: LinearLayout
    private lateinit var startupText: TextView
    private lateinit var startupProgress: ProgressBar
    private lateinit var startupRetry: Button
    private var startupPending = false
    private var startupGeneration = 0
    private var startupDeadline = 0L
    private var agentImeAnimating = false
    private var agentImeLastBottom = 0
    private var agentImeLastVisible = false
    private var agentImeInsetBottom = 0
    private var agentImeWindowBottom = 0
    private var agentImeWindowWidth = 0
    private var safeBaseBottom = 0
    private var agentImeManaged = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        update.cleanInterruptedDownload()
        // Opt in to consistent edge-to-edge geometry, but never put controls
        // behind a camera cutout. Insets are handled by the native container.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R)
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                else WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
            // Exactly one IME owner: the native content root. Never let the
            // framework also pan/resize the same fullscreen WebView.
            window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING)
            agentImeManaged = true
        }

        webView = WebView(this).apply {
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = false
                allowContentAccess = true
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                cacheMode = WebSettings.LOAD_DEFAULT
                loadWithOverviewMode = true
                useWideViewPort = true
                userAgentString = "$userAgentString StudyHubAndroid/${BuildConfig.VERSION_NAME}"
            }
            webViewClient = StudyHubWebViewClient()
            addJavascriptInterface(ChromeAppearance(), "StudyHubChrome")
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams
                ): Boolean {
                    val page = view.url?.let { pickerPage(it) }
                    val kind = pickerKind(params.acceptTypes)
                    if (artifactBusy.get() || pendingPicker != null || page == null || kind == null ||
                        params.mode != FileChooserParams.MODE_OPEN || params.isCaptureEnabled) {
                        callback.onReceiveValue(null)
                        return true
                    }
                    pendingPicker = PendingPicker(callback, kind, page)
                    if (!launchPicker(kind)) {
                        finishPicker(null)
                        pickerNotice(if (kind == PickerKind.PHOTO) "无法打开系统相册" else "无法打开文件选择器")
                    }
                    return true
                }
            }
        }

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        setContentView(webView)
        // Add a native startup overlay without changing the WebView data directory.
        setupStartupPanel()
        setupSafeContent()
        installAgentImeAnimation()
        hideSystemBars()
        safeContent.requestApplyInsets()

        // Always start at the current Stable root, never restore the obsolete
        // /v1.2/ history entry after upgrading the APK.
        beginStartup()
    }

    @Suppress("DEPRECATION")
    private fun setupSafeContent() {
        // The framework content FrameLayout contains both the WebView and
        // startup overlay. Padding this container changes the real viewport,
        // so CSS fixed/sticky headers and dialogs are safe automatically.
        safeContent = findViewById<View>(android.R.id.content)
        safeContent.setBackgroundColor(chromeColor)
        safeContent.setOnApplyWindowInsetsListener { view, insets ->
            var left = 0
            var right = 0
            var bottom = 0
            var top = 0
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val cutout = insets.getInsetsIgnoringVisibility(WindowInsets.Type.displayCutout())
                val status = insets.getInsetsIgnoringVisibility(WindowInsets.Type.statusBars())
                left = maxOf(cutout.left, status.left)
                right = maxOf(cutout.right, status.right)
                top = maxOf(cutout.top, status.top)
                bottom = cutout.bottom
            } else {
                val cutout = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) insets.displayCutout else null
                left = cutout?.safeInsetLeft ?: 0
                right = cutout?.safeInsetRight ?: 0
                bottom = cutout?.safeInsetBottom ?: 0
                top = maxOf(insets.stableInsetTop, cutout?.safeInsetTop ?: 0)
            }
            // The map canvas uses the entire window. Only its controls need the
            // physical cutout and currently visible system-bar bounds.
            val mapLeft: Int
            val mapTop: Int
            val mapRight: Int
            val mapBottom: Int
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val cutout = insets.getInsetsIgnoringVisibility(WindowInsets.Type.displayCutout())
                val visibleBars = insets.getInsets(WindowInsets.Type.systemBars())
                mapLeft = maxOf(cutout.left, visibleBars.left)
                mapTop = maxOf(cutout.top, visibleBars.top)
                mapRight = maxOf(cutout.right, visibleBars.right)
                mapBottom = maxOf(cutout.bottom, visibleBars.bottom)
            } else {
                val cutout = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) insets.displayCutout else null
                mapLeft = cutout?.safeInsetLeft ?: 0
                mapTop = cutout?.safeInsetTop ?: 0
                mapRight = cutout?.safeInsetRight ?: 0
                mapBottom = cutout?.safeInsetBottom ?: 0
            }
            // Portrait compact mode: user requests 50px reduction on a 702px
            // reference screenshot. Convert using current window width, not DPR.
            // The earliest control starts at 12dp inside the WebView; never
            // credit more than that against the actual camera bounds.
            if (resources.configuration.orientation == android.content.res.Configuration.ORIENTATION_PORTRAIT &&
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && top > 0) {
                val displayWidth = view.width.takeIf { it > 0 } ?: resources.displayMetrics.widthPixels
                val requested = (displayWidth * (if (chromeQuiz) 60f else 50f) / 702f).toInt()
                val physicalCutoutBottom = insets.displayCutout?.boundingRects
                    ?.filter { it.top <= top && it.bottom > 0 }
                    ?.maxOfOrNull { it.bottom } ?: top
                val internalTopSpace = ((if (chromeQuiz) 17f else 12f) * resources.displayMetrics.density).toInt()
                val minTop = maxOf(0, physicalCutoutBottom - internalTopSpace)
                top = maxOf(minTop, top - requested).coerceAtMost(top)
            }
            if (mapEdgeToEdge) {
                left = 0; top = 0; right = 0; bottom = 0
                publishMapInsets(mapLeft, mapTop, mapRight, mapBottom)
            }
            safeBaseBottom = bottom
            if (agentImeManaged) {
                if (!agentImeAnimating) agentImeInsetBottom = insets.getInsets(WindowInsets.Type.ime()).bottom
                bottom = managedImePadding()
            }
            // Never change normal-page padding just because transient system bars appear.
            // The hidden status bar has the same reserved height as when shown.
            if (view.paddingLeft != left || view.paddingTop != top ||
                view.paddingRight != right || view.paddingBottom != bottom) {
                view.setPadding(left, top, right, bottom)
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                // Native root padding has already changed the WebView's real
                // height. Sending IME insets on to Chromium can subtract it again.
                val handled = WindowInsets.Type.displayCutout() or WindowInsets.Type.statusBars()
                val childInsets = WindowInsets.Builder(insets)
                    .setDisplayCutout(null)
                    .setInsets(handled, Insets.NONE)
                    .setInsetsIgnoringVisibility(handled, Insets.NONE)
                    .build()
                if (!agentImeAnimating) {
                    webView.post { if (!agentImeAnimating && !isDestroyed) publishAgentImeFrame("end", window.decorView.rootWindowInsets ?: insets) }
                }
                withoutIme(childInsets)
            } else {
                val consumedTop = if (mapEdgeToEdge) maxOf(insets.stableInsetTop, mapTop) else top
                val remaining = insets.replaceSystemWindowInsets(
                    maxOf(0, insets.systemWindowInsetLeft - if (mapEdgeToEdge) mapLeft else left),
                    maxOf(0, insets.systemWindowInsetTop - consumedTop),
                    maxOf(0, insets.systemWindowInsetRight - if (mapEdgeToEdge) mapRight else right),
                    maxOf(0, insets.systemWindowInsetBottom - if (mapEdgeToEdge) mapBottom else bottom)
                )
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) remaining.consumeDisplayCutout() else remaining
            }
        }
        // Some OEMs change the content size despite ADJUST_NOTHING. Reconcile
        // the remaining overlap with the *actual* laid-out root, not raw IME.
        safeContent.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ ->
            if (agentImeManaged && !isDestroyed) applyManagedImePadding()
        }
    }

    private fun setMapMode(enabled: Boolean) {
        if (!::safeContent.isInitialized || mapEdgeToEdge == enabled) return
        mapEdgeToEdge = enabled
        lastMapInsets = null
        // Reapply the real window insets on entry/exit, not a background-only change.
        if (enabled) {
            safeBaseBottom = 0
            safeContent.setPadding(0, 0, 0, if (agentImeManaged) managedImePadding() else 0)
        } else requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
        safeContent.requestApplyInsets()
    }

    // Nexa-style authoritative IME animation frames. Preserve the existing
    // system bars, map safe-area logic and input mode of every other screen.
    private fun sendAgentImeFrame(phase: String, bottomPx: Int, visible: Boolean) {
        if (isDestroyed || bottomPx <= 0 || webView.url?.let { isStudyHubUrl(Uri.parse(it)) } != true) return
        webView.evaluateJavascript("if(typeof window.studyHubAgentImeFrame==='function')window.studyHubAgentImeFrame('$phase',$bottomPx,$visible,$agentImeManaged)", null)
    }

    private fun managedImePadding(): Int {
        if (!agentImeManaged || Build.VERSION.SDK_INT < Build.VERSION_CODES.R || !::safeContent.isInitialized) return safeBaseBottom
        val bounds = windowManager.currentWindowMetrics.bounds
        val location = IntArray(2)
        safeContent.getLocationOnScreen(location)
        val rootHeight = safeContent.height
        val rootBottom = location[1] + rootHeight
        // Keep the keyboard-closed window bottom. An OEM may report resized
        // metrics while IME is open, which must NOT become a second subtraction.
        if (agentImeWindowBottom <= 0 || bounds.width() != agentImeWindowWidth || agentImeInsetBottom == 0) {
            agentImeWindowBottom = maxOf(bounds.bottom, rootBottom)
            agentImeWindowWidth = bounds.width()
        }
        return ImeGeometry.bottomPadding(rootHeight, rootBottom, agentImeWindowBottom, agentImeInsetBottom, safeBaseBottom)
    }

    private fun applyManagedImePadding() {
        val padding = managedImePadding()
        if (safeContent.paddingBottom != padding) {
            safeContent.setPadding(safeContent.paddingLeft, safeContent.paddingTop, safeContent.paddingRight, padding)
        }
    }

    private fun withoutIme(insets: WindowInsets): WindowInsets {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R || !agentImeManaged) return insets
        return WindowInsets.Builder(insets)
            .setInsets(WindowInsets.Type.ime(), Insets.NONE)
            .setVisible(WindowInsets.Type.ime(), false)
            .build()
    }

    private fun publishAgentImeFrame(phase: String, insets: WindowInsets) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R || !agentImeManaged) return
        agentImeInsetBottom = insets.getInsets(WindowInsets.Type.ime()).bottom
        applyManagedImePadding()
        if (webView.height <= 0) return
        // This frame is informational: managed viewport geometry is the source
        // of truth for WebView layout, and its IME must not be subtracted again.
        agentImeLastBottom = webView.height
        agentImeLastVisible = agentImeInsetBottom > 0
        sendAgentImeFrame(phase, agentImeLastBottom, agentImeLastVisible)
    }

    private fun installAgentImeAnimation() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return
        safeContent.setWindowInsetsAnimationCallback(object : WindowInsetsAnimation.Callback(WindowInsetsAnimation.Callback.DISPATCH_MODE_CONTINUE_ON_SUBTREE) {
            override fun onPrepare(animation: WindowInsetsAnimation) {
                if ((animation.typeMask and WindowInsets.Type.ime()) != 0) {
                    agentImeAnimating = true
                    sendAgentImeFrame("start", agentImeLastBottom.takeIf { it > 0 } ?: webView.height, agentImeLastVisible)
                }
            }
            override fun onProgress(insets: WindowInsets, runningAnimations: MutableList<WindowInsetsAnimation>): WindowInsets {
                if (agentImeAnimating) publishAgentImeFrame("progress", insets)
                return withoutIme(insets)
            }
            override fun onEnd(animation: WindowInsetsAnimation) {
                if ((animation.typeMask and WindowInsets.Type.ime()) != 0) {
                    agentImeAnimating = false
                    window.decorView.rootWindowInsets?.let { publishAgentImeFrame("end", it) }
                }
            }
        })
    }

    private fun publishMapInsets(left: Int, top: Int, right: Int, bottom: Int) {
        val density = resources.displayMetrics.density.coerceAtLeast(1f)
        val value = listOf(left, top, right, bottom).joinToString(",") { (it / density).toString() }
        if (lastMapInsets == value) return
        lastMapInsets = value
        webView.evaluateJavascript("if(typeof window.studyHubApplyMapInsets==='function')window.studyHubApplyMapInsets($value)", null)
    }

    // Only bounded appearance and layout hints, never a URL, file or script.
    private inner class ChromeAppearance {
        // Capability signal only: this does not grant permission or read media.
        @JavascriptInterface
        fun supportsPhotoPicker(): Boolean = true

        // Export only bounded, inert document bytes through the user's system Save As picker.
        @JavascriptInterface
        fun saveAgentArtifact(filename: String, mime: String, encoded: String): Boolean =
            requestAgentArtifact(filename, mime, encoded, false)

        @JavascriptInterface
        fun shareAgentArtifact(filename: String, mime: String, encoded: String): Boolean =
            requestAgentArtifact(filename, mime, encoded, true)

        private fun requestAgentArtifact(filename: String, mime: String, encoded: String, share: Boolean): Boolean {
            val extension = filename.substringAfterLast('.', "").lowercase(java.util.Locale.ROOT)
            val allowed = mapOf(
                "docx" to "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "md" to "text/markdown", "txt" to "text/plain", "csv" to "text/csv"
            )
            if (allowed[extension] != mime || filename.isBlank() || filename.length > 100 ||
                filename.startsWith('.') || filename.any { it in "\\/:*?\"<>|" || it.isISOControl() } ||
                encoded.length > 1398104 || encoded.isEmpty()) return false
            val bytes = try { android.util.Base64.decode(encoded, android.util.Base64.NO_WRAP) }
                catch (_: IllegalArgumentException) { return false }
            if (bytes.isEmpty() || bytes.size > 1048576 ||
                (extension == "docx" && (bytes.size < 4 || bytes[0] != 80.toByte() || bytes[1] != 75.toByte()))) return false
            if (!artifactBusy.compareAndSet(false, true)) return false
            runOnUiThread {
                if (isDestroyed || webView.url?.let { isStudyHubUrl(Uri.parse(it)) } != true || pendingPicker != null) {
                    artifactBusy.set(false)
                    return@runOnUiThread
                }
                artifactBytes = bytes
                artifactShareMime = if (share) mime else null
                try {
                    startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(mime).putExtra(Intent.EXTRA_TITLE, filename), AGENT_ARTIFACT_REQUEST)
                } catch (_: Exception) {
                    artifactBytes = null
                    artifactShareMime = null
                    artifactBusy.set(false)
                    android.widget.Toast.makeText(this@MainActivity, "无法打开保存位置，请重试", android.widget.Toast.LENGTH_SHORT).show()
                }
            }
            return true
        }


        @JavascriptInterface
        fun setMapLandscape(landscape: Boolean) {
            runOnUiThread {
                if (isDestroyed || !mapEdgeToEdge || !::safeContent.isInitialized) return@runOnUiThread
                val uri = webView.url?.let { Uri.parse(it) } ?: return@runOnUiThread
                if (!isStudyHubUrl(uri) || uri.path != STUDY_HUB_PATH) return@runOnUiThread
                requestedOrientation = if (landscape) ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE else ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
            }
        }

        @JavascriptInterface
        fun setMapEdgeToEdge(enabled: Boolean) {
            runOnUiThread {
                if (isDestroyed || !::safeContent.isInitialized) return@runOnUiThread
                val uri = webView.url?.let { Uri.parse(it) } ?: return@runOnUiThread
                if (!isStudyHubUrl(uri) || uri.path != STUDY_HUB_PATH) return@runOnUiThread
                setMapMode(enabled)
            }
        }

        @JavascriptInterface
        fun setDark(dark: Boolean) = setPage(dark, false)

        @JavascriptInterface
        fun setPage(dark: Boolean, quiz: Boolean) = setPalette(if (dark) 2 else 0, quiz)

        @JavascriptInterface
        fun setPalette(palette: Int, quiz: Boolean) {
            if (palette !in 0..2) return
            val dark = palette == 2
            runOnUiThread {
                if (isDestroyed || !::safeContent.isInitialized ||
                    webView.url?.let { isStudyHubUrl(Uri.parse(it)) } != true) return@runOnUiThread
                val pageChanged = chromeQuiz != quiz
                chromeDark = dark
                chromeQuiz = quiz
                if (pageChanged) safeContent.requestApplyInsets()
                val target = if (dark) Color.rgb(8, 12, 20) else if (quiz) Color.WHITE else if (palette == 1) Color.rgb(237, 248, 252) else Color.rgb(254, 242, 242)
                if (target == chromeTarget) return@runOnUiThread
                chromeTarget = target
                chromeAnimation?.cancel()
                chromeAnimation = ValueAnimator.ofObject(ArgbEvaluator(), chromeColor, target).apply {
                    duration = 160L
                    addUpdateListener {
                        chromeColor = it.animatedValue as Int
                        safeContent.setBackgroundColor(chromeColor)
                    }
                    start()
                }
            }
        }
    }

    private fun setupStartupPanel() {
        val dp = resources.displayMetrics.density
        startupPanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding((24 * dp).toInt(), 0, (24 * dp).toInt(), 0)
            setBackgroundColor(Color.rgb(255, 248, 245))
        }
        val title = TextView(this).apply {
            text = "Study Hub"
            textSize = 25f
            setTextColor(Color.rgb(52, 41, 43))
            gravity = Gravity.CENTER
        }
        startupText = TextView(this).apply {
            textSize = 15f
            gravity = Gravity.CENTER
            setTextColor(Color.rgb(105, 91, 93))
            setPadding(0, (14 * dp).toInt(), 0, (14 * dp).toInt())
        }
        startupProgress = ProgressBar(this).apply { isIndeterminate = true }
        startupRetry = Button(this).apply {
            text = "重新加载"
            setOnClickListener { beginStartup(retry = true) }
        }
        startupPanel.addView(title)
        startupPanel.addView(startupText)
        startupPanel.addView(startupProgress)
        startupPanel.addView(startupRetry)
        addContentView(startupPanel, FrameLayout.LayoutParams(-1, -1))
    }

    private fun beginStartup(retry: Boolean = false) {
        setMapMode(false)
        startupGeneration++
        startupPending = true
        startupDeadline = android.os.SystemClock.uptimeMillis() + 18000L
        showingOfflinePage = false
        startupPanel.visibility = View.VISIBLE
        startupText.text = "正在加载学习系统…"
        startupProgress.visibility = View.VISIBLE
        startupRetry.visibility = View.GONE
        webView.stopLoading()
        // Revalidate the page on retry. No cookie, localStorage or IndexedDB deletion.
        webView.settings.cacheMode = if (retry) WebSettings.LOAD_NO_CACHE else WebSettings.LOAD_DEFAULT
        webView.loadUrl(STUDY_HUB_URL)
        checkStartup(startupGeneration)
    }

    private fun checkStartup(generation: Int) {
        if (!startupPending || generation != startupGeneration || isFinishing || isDestroyed) return
        webView.evaluateJavascript("(function(){var a=document.getElementById(\"app\");return !!(a && a.children.length && location.origin===\"https://c666249.github.io\" && location.pathname===\"/study-hub/\");})()") { result ->
            if (!startupPending || generation != startupGeneration || isFinishing || isDestroyed) return@evaluateJavascript
            if (result == "true") {
                startupPending = false
                webView.settings.cacheMode = WebSettings.LOAD_DEFAULT
                startupPanel.visibility = View.GONE
            } else if (android.os.SystemClock.uptimeMillis() >= startupDeadline) {
                startupText.text = "网页尚未完成加载，请检查网络后重试。"
                startupProgress.visibility = View.GONE
                startupRetry.visibility = View.VISIBLE
                // Keep probing so a slow connection can still complete naturally.
                webView.postDelayed({ checkStartup(generation) }, 1200L)
            } else {
                webView.postDelayed({ checkStartup(generation) }, 250L)
            }
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        webView.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        hideSystemBars()
        if (::safeContent.isInitialized) {
            lastMapInsets = null
            safeContent.post { if (!isDestroyed) safeContent.requestApplyInsets() }
        }
    }

    override fun onResume() {
        super.onResume()
        hideSystemBars()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemBars()
    }

    @Deprecated("Handled for WebView history on the supported API range")
    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    override fun onDestroy() {
        startupPending = false
        startupGeneration++
        chromeAnimation?.cancel()
        update.dispose()
        webView.removeJavascriptInterface("StudyHubChrome")
        finishPicker(null)
        webView.stopLoading()
        webView.webViewClient = WebViewClient()
        webView.destroy()
        super.onDestroy()
    }

    @Deprecated("Document picker callback for this Activity")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == AGENT_ARTIFACT_REQUEST) {
            val bytes = artifactBytes
            val shareMime = artifactShareMime
            artifactBytes = null
            artifactShareMime = null
            artifactBusy.set(false)
            val uri = data?.data?.takeIf { resultCode == RESULT_OK && it.scheme == "content" }
            if (uri != null && bytes != null) {
                val saved = runCatching {
                    val stream = contentResolver.openOutputStream(uri, "w") ?: error("No output stream")
                    stream.use { it.write(bytes) }
                }.isSuccess
                android.widget.Toast.makeText(this, if (saved) "文件已保存" else "文件保存失败，请重试", android.widget.Toast.LENGTH_SHORT).show()
                if (saved && shareMime != null) {
                    // Share only the user-selected SAF content URI, never a raw path or arbitrary URL.
                    runCatching {
                        val send = Intent(Intent.ACTION_SEND).setType(shareMime)
                            .putExtra(Intent.EXTRA_STREAM, uri)
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        send.clipData = android.content.ClipData.newUri(contentResolver, "Study Hub 文件", uri)
                        startActivity(Intent.createChooser(send, "分享学习资料"))
                    }.onFailure {
                        android.widget.Toast.makeText(this, "分享未完成，文件已保存", android.widget.Toast.LENGTH_SHORT).show()
                    }
                }
            }
            return
        }
        if (requestCode != WEB_PICKER_REQUEST) return
        val pending = pendingPicker ?: return
        val uri = data?.data?.takeIf { resultCode == RESULT_OK && it.scheme == "content" &&
            webView.url?.let { url -> pickerPage(url) } == pending.page }
        if (uri == null || pending.kind == PickerKind.DOCUMENT) {
            finishPicker(uri)
        } else if (pending.kind == PickerKind.PDF) {
            // The system picker filters application/pdf; the reader validates
            // the actual PDF and page count. Do not copy or read a large
            // textbook on the Android UI thread.
            val type = runCatching { contentResolver.getType(uri)?.lowercase(java.util.Locale.ROOT) }.getOrNull()
            if (type == "application/pdf") finishPicker(uri)
            else {
                finishPicker(null)
                pickerNotice("请选择 PDF 教材")
            }
        } else {
            val type = runCatching { contentResolver.getType(uri)?.lowercase(java.util.Locale.ROOT) }.getOrNull()
            if (type !in PHOTO_TYPES) {
                finishPicker(null)
                pickerNotice("请选择 JPG、PNG 或 WebP 图片")
            } else finishPicker(uri)
        }
    }

    private fun pickerPage(value: String): Uri? = Uri.parse(value)
        .takeIf(::isStudyHubUrl)?.buildUpon()?.fragment(null)?.build()

    private fun pickerKind(raw: Array<String>): PickerKind? {
        val types = raw.flatMap { it.split(',') }.map { it.trim().lowercase(java.util.Locale.ROOT) }.filter { it.isNotEmpty() }.toSet()
        if (types.isEmpty()) return null
        return when {
            types.all { it in PHOTO_TYPES || it == "image/*" } -> PickerKind.PHOTO
            types.all { it in PDF_ACCEPT_TYPES } -> PickerKind.PDF
            types.all { it in DOCUMENT_ACCEPT_TYPES } -> PickerKind.DOCUMENT
            else -> null
        }
    }

    private fun launchPicker(kind: PickerKind): Boolean {
        fun start(intent: Intent) = runCatching { startActivityForResult(intent, WEB_PICKER_REQUEST) }.isSuccess
        if (kind == PickerKind.PHOTO) {
            val modern = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU ||
                (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && SdkExtensions.getExtensionVersion(Build.VERSION_CODES.R) >= 2)
            if (modern && start(Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*"))) return true
            // An older Android may have a Gallery but no Android Photo Picker.
            // Keep this an image-only gallery route; never fall back to the file manager for photos.
            return start(Intent(Intent.ACTION_PICK).setDataAndType(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, "image/*"))
        }
        if (kind == PickerKind.PDF) return start(Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
        return start(Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
            .putExtra(Intent.EXTRA_MIME_TYPES, DOCUMENT_PROVIDER_TYPES))
    }

    private fun finishPicker(uri: Uri?) {
        val state = pendingPicker
        pendingPicker = null
        state?.callback?.onReceiveValue(uri?.let { arrayOf(it) })
    }

    private fun pickerNotice(text: String) =
        android.widget.Toast.makeText(this, text, android.widget.Toast.LENGTH_SHORT).show()

    @Suppress("DEPRECATION")
    private fun hideSystemBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
            window.decorView.windowInsetsController?.apply {
                hide(WindowInsets.Type.systemBars())
                systemBarsBehavior =
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            window.decorView.systemUiVisibility =
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
                View.SYSTEM_UI_FLAG_FULLSCREEN or
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        }
    }

    private fun isStudyHubUrl(uri: Uri): Boolean {
        return uri.scheme == "https" &&
            uri.host.equals(STUDY_HUB_HOST, ignoreCase = true) &&
            (uri.path == STUDY_HUB_PATH.removeSuffix("/") ||
                uri.path.orEmpty().startsWith(STUDY_HUB_PATH))
    }

    private fun openExternal(uri: Uri) {
        runCatching {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        }
    }

    private fun showOfflinePage() {
        setMapMode(false)
        if (startupPending) {
            startupText.text = "无法连接学习系统，请检查网络后重试。"
            startupProgress.visibility = View.GONE
            startupRetry.visibility = View.VISIBLE
            return
        }
        if (showingOfflinePage) return
        showingOfflinePage = true
        val html = assets.open("offline.html").bufferedReader().use { it.readText() }
        webView.loadDataWithBaseURL(
            STUDY_HUB_URL,
            html,
            "text/html",
            "UTF-8",
            null
        )
    }

    private inner class StudyHubWebViewClient : WebViewClient() {
        override fun shouldOverrideUrlLoading(
            view: WebView?,
            request: WebResourceRequest?
        ): Boolean {
            val uri = request?.url ?: return false
            if (request.isForMainFrame && isStudyHubUrl(uri) && uri.getQueryParameter("studyhub-action") == "check-update") {
                if (request.hasGesture()) update.check()
                return true
            }
            if (isStudyHubUrl(uri)) return false
            if (!request.isForMainFrame) return false
            openExternal(uri)
            return true
        }

        override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
            setMapMode(false)
            if (url?.startsWith(STUDY_HUB_URL) == true) {
                showingOfflinePage = false
            }
            super.onPageStarted(view, url, favicon)
        }

        override fun onPageFinished(view: WebView?, url: String?) {
            super.onPageFinished(view, url)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && !agentImeAnimating && url?.let { isStudyHubUrl(Uri.parse(it)) } == true) {
                webView.post { if (!isDestroyed && !agentImeAnimating) window.decorView.rootWindowInsets?.let { publishAgentImeFrame("end", it) } }
            }
        }

        override fun onReceivedError(
            view: WebView?,
            request: WebResourceRequest?,
            error: WebResourceError?
        ) {
            if (request?.isForMainFrame == true && isStudyHubUrl(request.url)) {
                showOfflinePage()
                return
            }
            super.onReceivedError(view, request, error)
        }

        override fun onReceivedHttpError(
            view: WebView?,
            request: WebResourceRequest?,
            errorResponse: WebResourceResponse?
        ) {
            if (
                request?.isForMainFrame == true &&
                isStudyHubUrl(request.url) &&
                (errorResponse?.statusCode ?: 0) >= 400
            ) {
                showOfflinePage()
                return
            }
            super.onReceivedHttpError(view, request, errorResponse)
        }
    }

    companion object {
        private const val WEB_PICKER_REQUEST = 302
        private val PHOTO_TYPES = setOf("image/jpeg", "image/png", "image/webp")
        private val PDF_ACCEPT_TYPES = setOf(".pdf", "application/pdf")
        private val DOCUMENT_ACCEPT_TYPES = setOf(".txt", ".md", ".csv", ".json", "text/plain", "text/markdown", "text/csv", "application/json")
        private val DOCUMENT_PROVIDER_TYPES = arrayOf("application/json", "text/plain", "text/markdown", "text/csv", "application/octet-stream")
        private const val AGENT_ARTIFACT_REQUEST = 303
        private const val STUDY_HUB_HOST = "c666249.github.io"
        private const val STUDY_HUB_PATH = "/study-hub/"
        private const val STUDY_HUB_URL = "https://c666249.github.io/study-hub/"
    }
}
