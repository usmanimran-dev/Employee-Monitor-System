package com.example.employee_monitor

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action == Intent.ACTION_BOOT_COMPLETED) {
            // On Android 14+, MediaProjection requires user interaction to grant permission.
            // We cannot auto-start the monitoring service on boot without a valid token.
            // The user must open the app and tap "Start Secure Session" again after reboot.
            Log.d("BootReceiver", "Device rebooted. User must manually restart monitoring session.")
        }
    }
}
