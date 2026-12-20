package expo.modules.viapartialbrowser

import android.os.Build
import android.util.DisplayMetrics
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.net.toUri
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ViaPartialBrowserModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ViaPartialBrowser")

    Function("isPartialBrowserSupported") {
      return@Function Build.VERSION.SDK_INT >= 34
    }

    AsyncFunction("openPartialBrowser") { url: String, options: Map<String, Any?> ->
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      val ratio = (options["heightRatio"] as? Number)?.toDouble() ?: 0.65
      val metrics = DisplayMetrics()
      @Suppress("DEPRECATION")
      val display = activity.windowManager.defaultDisplay
      display.getRealMetrics(metrics)
      val heightPx = (metrics.heightPixels * ratio).toInt().coerceIn(1, metrics.heightPixels)

      val builder = CustomTabsIntent.Builder()
      if (Build.VERSION.SDK_INT >= 34) {
        builder.setInitialActivityHeightPx(heightPx, CustomTabsIntent.ACTIVITY_HEIGHT_ADJUSTABLE)
      }
      builder.setShowTitle(true)
      val tabs = builder.build()
      val uri = url.toUri()
      CustomTabsBrowserResolver.preferredPackage(activity)?.let { pkg ->
        tabs.intent.setPackage(pkg)
      }
      tabs.launchUrl(activity, uri)
      return@AsyncFunction mapOf("type" to "opened")
    }
  }
}