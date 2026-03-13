package com.example.employee_monitor

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationCompat

class ScreenCaptureManager(private val context: Context) {
    private var mediaProjection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null
    private var isProjectionActive = false

    private val projectionManager =
        context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager

    private val projectionCallback = object : MediaProjection.Callback() {
        override fun onStop() {
            isProjectionActive = false
            cleanup()
            showReGrantNotification()
        }
    }

    fun start(resultCode: Int, data: Intent) {
        mediaProjection = projectionManager.getMediaProjection(resultCode, data)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            mediaProjection?.registerCallback(
                projectionCallback, Handler(Looper.getMainLooper())
            )
        }
        isProjectionActive = true
        setupVirtualDisplay()
    }

    private fun setupVirtualDisplay() {
        val dm = context.resources.displayMetrics
        val captureWidth = if (dm.widthPixels > 1280) 1280 else dm.widthPixels
        val captureHeight = (dm.heightPixels.toLong() * captureWidth / dm.widthPixels).toInt()

        imageReader = ImageReader.newInstance(
            captureWidth, captureHeight, PixelFormat.RGBA_8888, 2
        )
        virtualDisplay = mediaProjection?.createVirtualDisplay(
            "WorkWatchCapture",
            captureWidth, captureHeight, dm.densityDpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            imageReader?.surface, null, null
        )
    }

    fun capture(callback: (Bitmap?) -> Unit) {
        if (!isProjectionActive || imageReader == null) {
            callback(null)
            return
        }
        try {
            val image = imageReader?.acquireLatestImage()
            if (image != null) {
                val planes = image.planes
                val buffer = planes[0].buffer
                val pixelStride = planes[0].pixelStride
                val rowStride = planes[0].rowStride
                val rowPadding = rowStride - pixelStride * image.width
                val bmpWidth = image.width + rowPadding / pixelStride

                var bitmap = Bitmap.createBitmap(
                    bmpWidth, image.height, Bitmap.Config.ARGB_8888
                )
                bitmap.copyPixelsFromBuffer(buffer)
                bitmap = Bitmap.createBitmap(bitmap, 0, 0, image.width, image.height)
                image.close()
                callback(bitmap)
            } else {
                callback(null)
            }
        } catch (e: SecurityException) {
            isProjectionActive = false
            showReGrantNotification()
            callback(null)
        }
    }

    private fun showReGrantNotification() {
        val notification = NotificationCompat.Builder(context, MonitoringService.CHANNEL_ID)
            .setContentTitle("WorkWatch Paused")
            .setContentText("Tap to re-enable screen monitoring")
            .setSmallIcon(android.R.drawable.ic_dialog_alert)
            .setAutoCancel(true)
            .build()
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(2002, notification)
    }

    private fun cleanup() {
        virtualDisplay?.release()
        virtualDisplay = null
        imageReader?.close()
        imageReader = null
    }

    fun stop() {
        isProjectionActive = false
        cleanup()
        mediaProjection?.stop()
        mediaProjection = null
    }
}
