package cleaner

import java.time.Duration
import java.time.Instant

enum class MediaKind { IMAGE, VIDEO, DOCUMENT, AUDIO, APK, OTHER }

enum class Source {
    CAMERA,
    SCREENSHOT,
    DOWNLOAD,
    MESSENGER_RECEIVED,
    MESSENGER_SENT,
    TELEGRAM,
    VOICE_RECORDER,
    CALL_RECORDING,
    BACKUP,
    OWN_FOLDER,
    DISPOSABLE,
    UNKNOWN,
}

enum class Action { KEEP, TRASH, ASK }

data class Verdict(val action: Action, val reason: String)

/** A file as the app sees it. [dateAdded] is MediaStore DATE_ADDED. */
data class FileInfo(
    val path: String,
    val dateAdded: Instant,
) {
    val name: String get() = path.substringAfterLast('/')
}

data class Thresholds(
    val media: Duration = Duration.ofDays(90),
    val documents: Duration = Duration.ofDays(365),
    val audio: Duration = Duration.ofDays(90),
    val apk: Duration = Duration.ofDays(90),
    /** Documents that came from work chats go earlier than other documents. */
    val workDocuments: Duration = Duration.ofDays(90),
)
