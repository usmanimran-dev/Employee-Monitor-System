package com.example.employee_monitor

import android.app.*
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
import android.os.Environment
import android.os.IBinder
import androidx.core.app.NotificationCompat
import java.io.File
import java.io.FileOutputStream
import java.nio.ByteBuffer
import java.text.SimpleDateFormat
import java.util.*

class ScreenCaptureService : Service() {

    private val NOTIFICATION_CHANNEL_ID = "ScreenCapture"
    private val FOREGROUND_ID = 1111

    private var mMediaProjection: MediaProjection? = null
    private var mVirtualDisplay: VirtualDisplay? = null
    private var mImageReader: ImageReader? = null
    private lateinit var mediaProjectionManager: MediaProjectionManager
    private var isCapturing = false

    override fun onCreate() {
        super.onCreate()
        mediaProjectionManager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val action = intent?.action

        if (action == "MEASURE_FRAME_NOW") {
            captureFrame()
            return START_STICKY
        }

        val notification = createNotification()
        startForeground(FOREGROUND_ID, notification)

        val resultCode = intent?.getIntExtra("RESULT_CODE", Activity.RESULT_CANCELED)
        val resultData = intent?.getParcelableExtra<Intent>("RESULT_DATA")

        if (resultCode == Activity.RESULT_OK && resultData != null && mMediaProjection == null) {
            setupMediaProjection(resultCode, resultData)
        }

        return START_STICKY
    }

    private fun setupMediaProjection(resultCode: Int, data: Intent) {
        mMediaProjection = mediaProjectionManager.getMediaProjection(resultCode, data)
        setupVirtualDisplay()
    }

    private fun setupVirtualDisplay() {
        val displayMetrics = resources.displayMetrics
        val density = displayMetrics.densityDpi
        val displayWidth = displayMetrics.widthPixels
        val displayHeight = displayMetrics.heightPixels

        mImageReader = ImageReader.newInstance(displayWidth, displayHeight, PixelFormat.RGBA_8888, 2)

        mVirtualDisplay = mMediaProjection?.createVirtualDisplay(
            "ScreenCapture",
            displayWidth, displayHeight, density,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            mImageReader?.surface, null, null
        )
    }

    private fun captureFrame() {
        if (isCapturing || mImageReader == null) return
        isCapturing = true

        val image = mImageReader?.acquireLatestImage()
        if (image != null) {
            val planes = image.planes
            val buffer: ByteBuffer = planes[0].buffer
            val pixelStride = planes[0].pixelStride
            val rowStride = planes[0].rowStride
            val rowPadding = rowStride - pixelStride * image.width

            var bitmap = Bitmap.createBitmap(image.width + rowPadding / pixelStride, image.height, Bitmap.Config.ARGB_8888)
            bitmap.copyPixelsFromBuffer(buffer)
            // Trim padding
            bitmap = Bitmap.createBitmap(bitmap, 0, 0, image.width, image.height)
            
            image.close()
            saveBitmap(bitmap)
        }
        isCapturing = false
    }

    private fun saveBitmap(bitmap: Bitmap) {
        // Save locally to be uploaded by Flutter later
        val timeStamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.getDefault()).format(Date())
        val fileName = "Screenshot_\${timeStamp}.jpg"
        
        val directory = File(getExternalFilesDir(Environment.DIRECTORY_PICTURES), "Captures")
        if (!directory.exists()) directory.mkdirs()
        
        val file = File(directory, fileName)
        
        try {
            val fos = FileOutputStream(file)
            bitmap.compress(Bitmap.CompressFormat.JPEG, 70, fos)
            fos.flush()
            fos.close()
            
            // Broadcast the file path so flutter can pick it up or work manager
            val intent = Intent("com.example.employee_monitor.CAPTURE_COMPLETE")
            intent.putExtra("FILE_PATH", file.absolutePath)
            sendBroadcast(intent)
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                NOTIFICATION_CHANNEL_ID,
                "Screen Capture Service",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Running background tasks for employee monitoring"
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager?.createNotificationChannel(channel)
        }
    }

    private fun createNotification(): Notification {
        val notificationIntent = Intent(this, MainActivity::class.java)
        val pendingIntent = PendingIntent.getActivity(
            this, 0, notificationIntent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        return NotificationCompat.Builder(this, NOTIFICATION_CHANNEL_ID)
            .setContentTitle("Monitoring Active")
            .setContentText("This app is securing work sessions.")
            .setContentIntent(pendingIntent)
            .build()
    }

    override fun onDestroy() {
        super.onDestroy()
        mVirtualDisplay?.release()
        mImageReader?.close()
        mMediaProjection?.stop()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
