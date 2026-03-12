package com.example.employee_monitor

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_LOCKED_BOOT_COMPLETED) {
            // Restart the service here if there's an active session
            // We would ideally need to read from SharedPreferences if capture was active before reboot
            // If active, restart ScreenCaptureService with startForegroundService
            
            // Note: Since MediaProjection requires an Intent from user confirmation, 
            // a full reboot usually revokes the token. To bypass this,
            // devices need to be Rooted or managed via DeviceAdmin/MDM to auto-grant
            // For standard apps, we must prompt the user again.
            // But we can trigger a notification or a WorkManager task here to wake the app.
        }
    }
}
