package com.partlycloudy

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    createWeatherAlertsChannel()
    loadReactNative(this)
  }

  // Weather alerts can be urgent, so they need to make a sound and pop up on
  // screen. Android decides that from the channel, which has to exist before a
  // notification arrives. The id matches firebase.json.
  private fun createWeatherAlertsChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val channel =
      NotificationChannel("weather_alerts", "Weather alerts", NotificationManager.IMPORTANCE_HIGH)
    channel.description = "Alerts from the National Weather Service for your locations"
    getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
  }
}
