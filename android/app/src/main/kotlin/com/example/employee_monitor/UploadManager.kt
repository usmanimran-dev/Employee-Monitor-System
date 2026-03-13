package com.example.employee_monitor

import android.content.Context
import android.graphics.Bitmap
import java.io.File
import java.io.FileOutputStream

class UploadManager(private val context: Context) {

    fun processAndSave(bitmap: Bitmap): String? {
        return try {
            val scaled = downscale(bitmap, 800)
            val dir = File(context.cacheDir, "screenshots")
            if (!dir.exists()) dir.mkdirs()
            val timestamp = System.currentTimeMillis()
            val file = File(dir, "temp_${timestamp}.jpg")
            FileOutputStream(file).use { fos ->
                scaled.compress(Bitmap.CompressFormat.JPEG, 40, fos)
                fos.flush()
            }
            if (scaled !== bitmap) scaled.recycle()
            file.absolutePath
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    private fun downscale(bitmap: Bitmap, maxWidth: Int): Bitmap {
        if (bitmap.width <= maxWidth) return bitmap
        val ratio = maxWidth.toFloat() / bitmap.width.toFloat()
        val newHeight = (bitmap.height * ratio).toInt()
        return Bitmap.createScaledBitmap(bitmap, maxWidth, newHeight, true)
    }
}
