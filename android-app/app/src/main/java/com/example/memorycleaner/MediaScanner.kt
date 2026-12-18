package com.example.memorycleaner

import android.content.Context
import android.net.Uri
import android.provider.MediaStore
import android.provider.MediaStore.MediaColumns
import cleaner.FileInfo
import cleaner.Rules
import cleaner.Verdict
import java.time.Instant

data class ScanItem(val file: FileInfo, val size: Long, val verdict: Verdict)

/**
 * Reads images, videos and audio through MediaStore and asks the rules engine what it would do.
 * Nothing is changed on the device.
 */
class MediaScanner(private val context: Context) {

    private val collections: List<Uri> = listOf(
        MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
        MediaStore.Video.Media.EXTERNAL_CONTENT_URI,
        MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
    )

    fun scan(rules: Rules, now: Instant = Instant.now()): List<ScanItem> {
        val result = mutableListOf<ScanItem>()
        val projection = arrayOf(
            MediaColumns.DISPLAY_NAME,
            MediaColumns.RELATIVE_PATH,
            MediaColumns.DATE_ADDED,
            MediaColumns.SIZE,
        )
        for (uri in collections) {
            context.contentResolver.query(uri, projection, null, null, null)?.use { c ->
                val iName = c.getColumnIndexOrThrow(MediaColumns.DISPLAY_NAME)
                val iRel = c.getColumnIndexOrThrow(MediaColumns.RELATIVE_PATH)
                val iAdded = c.getColumnIndexOrThrow(MediaColumns.DATE_ADDED)
                val iSize = c.getColumnIndexOrThrow(MediaColumns.SIZE)
                while (c.moveToNext()) {
                    val name = c.getString(iName) ?: continue
                    val relative = c.getString(iRel).orEmpty()
                    val file = FileInfo(
                        path = "/storage/emulated/0/$relative$name",
                        dateAdded = Instant.ofEpochSecond(c.getLong(iAdded)),
                    )
                    result += ScanItem(file, c.getLong(iSize), rules.decide(file, now))
                }
            }
        }
        return result
    }
}
