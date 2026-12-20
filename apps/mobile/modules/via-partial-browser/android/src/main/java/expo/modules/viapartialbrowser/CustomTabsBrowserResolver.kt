package expo.modules.viapartialbrowser

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ResolveInfo
import android.net.Uri
import androidx.browser.customtabs.CustomTabsClient
import androidx.browser.customtabs.CustomTabsIntent

/** Picks a browser package for Custom Tabs so https URLs are not routed to installed AI apps. */
internal object CustomTabsBrowserResolver {
  private const val DUMMY_URL = "https://expo.dev"

  fun preferredPackage(context: Context): String? {
    val packageManager = context.packageManager
    val customTabsIntent = CustomTabsIntent.Builder().build().apply {
      intent.data = Uri.parse(DUMMY_URL)
    }
    val packages = packageManager
      .queryIntentActivities(customTabsIntent.intent, PackageManager.MATCH_DEFAULT_ONLY)
      .mapToLinkedHashSet { info: ResolveInfo -> info.activityInfo.packageName }
      .toList()
    if (packages.isEmpty()) return null
    return CustomTabsClient.getPackageName(context, packages) ?: packages.firstOrNull()
  }
}

private inline fun <T, R> Collection<T>.mapToLinkedHashSet(mapper: (T) -> R): LinkedHashSet<R> {
  val out = LinkedHashSet<R>()
  for (element in this) {
    out.add(mapper(element))
  }
  return out
}