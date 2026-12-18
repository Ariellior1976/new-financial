package cleaner

private val imageExt = setOf("jpg", "jpeg", "png", "webp", "heic", "gif")
private val videoExt = setOf("mp4", "mov", "mkv", "3gp", "webm")
private val docExt = setOf("pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "zip")
private val audioExt = setOf("mp3", "m4a", "aac", "opus", "ogg", "wav", "amr")

fun kindOf(name: String): MediaKind {
    val ext = name.substringAfterLast('.', "").lowercase()
    return when (ext) {
        in imageExt -> MediaKind.IMAGE
        in videoExt -> MediaKind.VIDEO
        in docExt -> MediaKind.DOCUMENT
        in audioExt -> MediaKind.AUDIO
        "apk" -> MediaKind.APK
        else -> MediaKind.OTHER
    }
}

/** Folders the owner chose to delete in full, whatever the age of the files. */
private val disposableFolders = listOf("/photoeditor/", "/collage plus/", "/bitstrips/", "dcim/whatsapp/")

/** Decides where a file came from, based on its path alone. */
fun sourceOf(path: String): Source {
    val p = path.replace('\\', '/').lowercase()
    val segments = p.split('/')
    val inMessenger = "android/media/com.whatsapp/" in p || "android/media/com.whatsapp.w4b/" in p
    return when {
        inMessenger && segments.any { it == "sent" } -> Source.MESSENGER_SENT
        inMessenger -> Source.MESSENGER_RECEIVED
        "android/media/org.telegram.messenger/" in p -> Source.TELEGRAM
        "/sdcardbackup/" in p || p.startsWith("sdcardbackup/") -> Source.BACKUP
        disposableFolders.any { it in p } -> Source.DISPOSABLE
        "dcim/camera/" in p -> Source.CAMERA
        "pictures/screenshots/" in p || "dcim/screen recordings/" in p -> Source.SCREENSHOT
        "recordings/call/" in p || "/call/" in p && "recordings" in p -> Source.CALL_RECORDING
        "recordings/voice recorder/" in p || "/voice recorder/" in p -> Source.VOICE_RECORDER
        "/download/" in p -> Source.DOWNLOAD
        "/movies/" in p || "/pictures/" in p -> Source.OWN_FOLDER
        else -> Source.UNKNOWN
    }
}

private val genericAudioPatterns = listOf(
    Regex("""^Voice[ _]?\d+.*$""", RegexOption.IGNORE_CASE),         // Samsung Voice Recorder
    Regex("""^PTT-\d{8}-WA\d+.*$""", RegexOption.IGNORE_CASE),       // WhatsApp voice note
    Regex("""^AUD-\d{8}-WA\d+.*$""", RegexOption.IGNORE_CASE),       // WhatsApp audio
    Regex("""^(audio|voice)_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}.*$""", RegexOption.IGNORE_CASE), // Telegram
)

private val callPrefixes = listOf("Call recording", "הקלטת שיחה")
private val hebrewLetters = Regex("[\u05D0-\u05EA]")

/** File name without the extension. */
private fun stem(name: String) = name.substringBeforeLast('.', name)

/**
 * A call recording counts as generic if, after removing the fixed prefix that the
 * phone adds, no Hebrew letters remain in the name. The prefix itself is Hebrew on
 * a Hebrew phone, so it has to be removed first.
 */
fun isGenericCallRecording(name: String): Boolean {
    var s = stem(name)
    for (prefix in callPrefixes) {
        if (s.startsWith(prefix, ignoreCase = true)) {
            s = s.removePrefix(prefix)
            break
        }
    }
    return !hebrewLetters.containsMatchIn(s)
}

/** True if the audio file still has a name the app or phone gave it, so the owner never renamed it. */
fun isGenericAudio(path: String): Boolean {
    val name = path.substringAfterLast('/')
    return when (sourceOf(path)) {
        Source.CALL_RECORDING -> isGenericCallRecording(name)
        else -> genericAudioPatterns.any { it.matches(stem(name)) }
    }
}
