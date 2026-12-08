package io.github.c666249.studyhub

import android.app.Activity
import android.app.Dialog
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Build
import android.view.Gravity
import android.view.View
import android.view.Window
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView

/** Update-only surface. System installation confirmation is deliberately retained. */
internal class StudyUpdateGlass(private val activity: Activity, private val isDark: () -> Boolean) {
    private var dialog: Dialog? = null
    private lateinit var title: TextView
    private lateinit var message: TextView
    private lateinit var progress: ProgressBar
    private lateinit var primary: Button
    private lateinit var secondary: Button
    private lateinit var card: LinearLayout
    private fun dp(n: Int) = (n * activity.resources.displayMetrics.density + .5f).toInt()
    private fun color(light: Int, dark: Int) = if (isDark()) dark else light
    private fun rounded(colors: IntArray, radius: Int, stroke: Int = Color.TRANSPARENT) =
        GradientDrawable(GradientDrawable.Orientation.TL_BR, colors).apply {
            cornerRadius = dp(radius).toFloat()
            if (stroke != Color.TRANSPARENT) setStroke(dp(1), stroke)
        }
    private fun label(size: Float, ink: Int) = TextView(activity).apply {
        textSize = size
        setTextColor(ink)
        gravity = Gravity.CENTER
        setLineSpacing(dp(3).toFloat(), 1f)
    }
    private fun action(accent: Boolean) = Button(activity).apply {
        isAllCaps = false
        textSize = 14f
        minHeight = dp(46)
        minimumHeight = dp(46)
        stateListAnimator = null
        setPadding(dp(12), 0, dp(12), 0)
        setTextColor(if (accent) Color.WHITE else color(Color.rgb(126,77,81),Color.rgb(245,205,210)))
        val base = if (accent) rounded(intArrayOf(Color.rgb(238,90,93),Color.rgb(221,61,77)),16)
            else rounded(intArrayOf(color(0xFFF7E9E9.toInt(),0xFF3B303B.toInt()),color(0xFFF3E3E5.toInt(),0xFF322936.toInt())),16)
        background = RippleDrawable(ColorStateList.valueOf(0x22777777),base,null)
    }
    @Suppress("DEPRECATION")
    private fun ensure(): Boolean {
        if (activity.isFinishing || activity.isDestroyed) return false
        if (dialog?.isShowing == true) return true
        val d = Dialog(activity)
        d.requestWindowFeature(Window.FEATURE_NO_TITLE)
        card = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(23),dp(24),dp(23),dp(19))
            background = rounded(intArrayOf(color(0xEDFFFFFF.toInt(),0xF52B2935.toInt()),color(0xECFFF0EF.toInt(),0xF51D202C.toInt())),28,color(0xEEFFFFFF.toInt(),0x557E788F))
            elevation = dp(16).toFloat()
        }
        val kicker = label(11f,color(Color.rgb(181,84,92),Color.rgb(243,158,168))).apply {
            text = "STUDY HUB  /  STABLE"
            letterSpacing = .09f
        }
        title = label(21f,color(Color.rgb(48,38,44),Color.WHITE)).apply {
            typeface = android.graphics.Typeface.create("sans-serif-medium",0)
        }
        message = label(13f,color(Color.rgb(113,96,102),Color.rgb(210,204,217)))
        progress = ProgressBar(activity,null,android.R.attr.progressBarStyleHorizontal).apply {
            max = 1000
            progressTintList = ColorStateList.valueOf(Color.rgb(230,76,88))
            progressBackgroundTintList = ColorStateList.valueOf(color(0xFFDCCDD1.toInt(),0xFF4A404C.toInt()))
        }
        primary=action(true)
        secondary=action(false)
        fun add(view: View, gap: Int, height: Int = -2) {
            card.addView(view, LinearLayout.LayoutParams(-1, height).apply { topMargin=dp(gap) })
        }
        add(kicker,0)
        add(title,9)
        add(message,9)
        add(progress,15,dp(7))
        add(primary,17,dp(46))
        add(secondary,8,dp(46))
        d.setContentView(card)
        d.setCanceledOnTouchOutside(false)
        d.window?.apply {
            setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
            addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
            setDimAmount(.20f)
            if (Build.VERSION.SDK_INT >= 31) {
                addFlags(WindowManager.LayoutParams.FLAG_BLUR_BEHIND)
                attributes=attributes.apply { blurBehindRadius=dp(14) }
            }
            addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE)
        }
        d.setOnDismissListener { if (dialog===d) dialog=null }
        dialog=d
        d.show()
        d.window?.apply {
            setLayout(minOf(activity.resources.displayMetrics.widthPixels-dp(40),dp(340)).coerceAtLeast(dp(180)),-2)
            setGravity(Gravity.CENTER)
            if (Build.VERSION.SDK_INT >= 30) {
                insetsController?.hide(WindowInsets.Type.systemBars())
                insetsController?.systemBarsBehavior=WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            } else {
                decorView.systemUiVisibility=View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            }
            clearFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE)
        }
        card.alpha=0f
        card.translationY=dp(12).toFloat()
        card.animate().alpha(1f).translationY(0f).setDuration(220).setInterpolator(DecelerateInterpolator()).start()
        return true
    }
    fun state(heading: String, text: String, button: String? = null, cancel: Boolean = true, onAction: (() -> Unit)? = null, fraction: Int? = null, checking: Boolean = false) {
        if (!ensure()) return
        title.text=heading
        message.text=text
        progress.visibility=if (fraction!=null || checking) View.VISIBLE else View.GONE
        progress.isIndeterminate=checking
        if (fraction!=null) progress.setProgress(fraction.coerceIn(0,1000),true)
        primary.visibility=if (button!=null) View.VISIBLE else View.GONE
        primary.text=button.orEmpty()
        primary.setOnClickListener { onAction?.invoke() }
        secondary.visibility=if (cancel) View.VISIBLE else View.GONE
        secondary.text=if (button==null) "知道了" else "取消"
        secondary.setOnClickListener { dismiss() }
        dialog?.setCancelable(cancel)
    }
    fun downloadProgress(text: String, fraction: Int) {
        if (dialog?.isShowing!=true) return
        message.text=text
        progress.setProgress(fraction.coerceIn(0,1000),true)
    }
    fun dismiss() { dialog?.dismiss(); dialog=null }
}
