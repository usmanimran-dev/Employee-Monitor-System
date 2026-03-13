package com.example.employee_monitor

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat

class MonitoringService : Service() {
    companion object {
        const val CHANNEL_ID = "workwatch_channel"
        const val NOTIFICATION_ID = 1001
    }

    private val handler = Handler(Looper.getMainLooper())
    private var screenCaptureManager: ScreenCaptureManager? = null
    private var uploadManager: UploadManager? = null
    private var isRunning = false

    private val captureRunnable = object : Runnable {
        override fun run() {
            performCapture()
            if (isRunning) scheduleNextCapture()
        }
    }

    override fun onCreate() {
        super.onCreate()
        uploadManager = UploadManager(this)
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val resultCode = intent?.getIntExtra("RESULT_CODE", 0) ?: 0
        val data: Intent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent?.getParcelableExtra("RESULT_DATA", Intent::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent?.getParcelableExtra("RESULT_DATA")
        }

        // If we don't have valid MediaProjection data, we cannot start this service
        if (resultCode == 0 || data == null) {
            stopSelf()
            return START_NOT_STICKY
        }

        // Now we have valid projection data, safe to start foreground
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, createNotification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
        } else {
            startForeground(NOTIFICATION_ID, createNotification())
        }

        if (screenCaptureManager == null) {
            screenCaptureManager = ScreenCaptureManager(this)
            screenCaptureManager?.start(resultCode, data)
            isRunning = true
            scheduleNextCapture()
        }

        return START_STICKY
    }

    private fun performCapture() {
        screenCaptureManager?.capture { bitmap ->
            bitmap?.let {
                uploadManager?.processAndSave(it)
                it.recycle()
            }
        }
    }

    private fun scheduleNextCapture() {
        // FAST TESTING MODE: Capture every 30 seconds instead of 10-20 minutes
        val delayMs = 30_000L
        handler.removeCallbacks(captureRunnable)
        handler.postDelayed(captureRunnable, delayMs)
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID, "WorkWatch Monitoring",
                NotificationManager.IMPORTANCE_LOW
            ).apply { description = "Active monitoring session" }
            (getSystemService(NOTIFICATION_SERVICE) as NotificationManager)
                .createNotificationChannel(channel)
        }
    }

    private fun createNotification(): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("WorkWatch Active")
            .setContentText("Secure monitoring session in progress")
            .setSmallIcon(android.R.drawable.ic_menu_camera)
            .setOngoing(true)
            .build()
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        // On Android 14+, we cannot restart mediaProjection service without user interaction
        // so just clean up gracefully
        super.onTaskRemoved(rootIntent)
    }

    override fun onDestroy() {
        isRunning = false
        handler.removeCallbacks(captureRunnable)
        screenCaptureManager?.stop()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
