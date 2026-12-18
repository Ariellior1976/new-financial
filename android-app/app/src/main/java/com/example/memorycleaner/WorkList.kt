package com.example.memorycleaner

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import cleaner.ChatExport
import java.util.zip.ZipInputStream

/** Names of files that belong to work, collected from exported chats and kept on the phone. */
class WorkList(context: Context) {
    private val prefs = context.getSharedPreferences("work", Context.MODE_PRIVATE)

    fun names(): Set<String> = prefs.getStringSet("names", emptySet()) ?: emptySet()

    /** Adds [newNames] to the saved list and returns how many were not known before. */
    fun add(newNames: Set<String>): Int {
        val old = names()
        val merged = old + newNames
        prefs.edit().putStringSet("names", merged).apply()
        return merged.size - old.size
    }
}

data class ImportResult(val found: Int, val added: Int, val total: Int)

object ChatImporter {
    /** Spelling variants of the work tag as they appear in names. */
    val workTags = listOf("סינגאלובסקי", "סינגלובסקי")

    /**
     * Reads a WhatsApp export zip. Only the text file inside is read, the media files are skipped.
     * The chat title is taken from the zip file name and the text file name.
     */
    fun importZip(context: Context, uri: Uri): ImportResult {
        val zipName = displayName(context, uri)
        var title = zipName
        var text: String? = null
        context.contentResolver.openInputStream(uri)?.use { raw ->
            ZipInputStream(raw).use { zin ->
                var entry = zin.nextEntry
                while (entry != null) {
                    if (!entry.isDirectory && entry.name.endsWith(".txt", ignoreCase = true)) {
                        title = "$zipName ${entry.name}"
                        text = zin.readBytes().toString(Charsets.UTF_8)
                        break
                    }
                    entry = zin.nextEntry
                }
            }
        }
        val chatText = text ?: error("לא נמצא קובץ טקסט בתוך ה-zip")
        val found = ChatExport.workMedia(title, chatText, workTags)
        val list = WorkList(context)
        val added = list.add(found)
        return ImportResult(found = found.size, added = added, total = list.names().size)
    }

    private fun displayName(context: Context, uri: Uri): String =
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
            ?.use { if (it.moveToFirst()) it.getString(0) else null }
            .orEmpty()
}
