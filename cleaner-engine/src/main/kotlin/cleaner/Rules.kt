package cleaner

import java.time.Duration
import java.time.Instant

/**
 * Applies the decision rules from memory-cleaner-plan/spec.md section 5.
 *
 * [workFileNames] holds file names found in exported chats whose name or participants
 * contain the work tag. Matching is by file name only.
 */
class Rules(
    private val thresholds: Thresholds = Thresholds(),
    private val workFileNames: Set<String> = emptySet(),
) {
    fun decide(file: FileInfo, now: Instant): Verdict {
        val kind = kindOf(file.name)
        val source = sourceOf(file.path)
        val age = Duration.between(file.dateAdded, now)

        if (kind == MediaKind.OTHER) return Verdict(Action.KEEP, "סוג קובץ שלא נסרק")

        // APK is a separate cleaner and ignores the source.
        if (kind == MediaKind.APK) {
            return if (age >= thresholds.apk) Verdict(Action.TRASH, "קובץ APK ישן")
            else Verdict(Action.KEEP, "APK צעיר מהסף")
        }

        // An old backup folder is never deleted by the app. It is moved to the cloud by hand.
        if (source == Source.BACKUP) return Verdict(Action.KEEP, "גיבוי ישן, להעביר לענן ידנית")

        if (source == Source.DISPOSABLE) return Verdict(Action.TRASH, "תיקייה שסומנה למחיקה")

        // Rule 1: my own sources stay (audio from recorders is handled by the audio rule).
        if (source in ownSources) return Verdict(Action.KEEP, "מקור שלי")

        // Rule 2: audio that was renamed after recording stays, whatever its age.
        if (kind == MediaKind.AUDIO && !isGenericAudio(file.path)) {
            return Verdict(Action.KEEP, "הקלטה ששמה שונה")
        }

        // Rule 3: younger than the threshold stays.
        if (age < thresholdFor(kind, file.name)) return Verdict(Action.KEEP, "צעיר מהסף")

        // Rule 4: received through a messenger, identified, older than the threshold.
        if (source == Source.MESSENGER_RECEIVED) return Verdict(Action.TRASH, "התקבל בצ'אט ועבר את הסף")

        // Generic audio from the recorder or a call has no messenger origin, and is deletable.
        if (kind == MediaKind.AUDIO && (source == Source.VOICE_RECORDER || source == Source.CALL_RECORDING)) {
            return Verdict(Action.TRASH, "אודיו גנרי שעבר את הסף")
        }

        // Rule 5: listed as work in an exported chat.
        if (file.name in workFileNames) return Verdict(Action.TRASH, "מדיה של עבודה שעברה את הסף")

        // Rule 6: everything else needs a person.
        return Verdict(Action.ASK, if (source == Source.TELEGRAM) "טלגרם, אין הפרדת נשלח" else "מקור לא מזוהה")
    }

    private fun thresholdFor(kind: MediaKind, name: String): Duration = when (kind) {
        MediaKind.IMAGE, MediaKind.VIDEO -> thresholds.media
        MediaKind.DOCUMENT -> if (name in workFileNames) thresholds.workDocuments else thresholds.documents
        MediaKind.AUDIO -> thresholds.audio
        MediaKind.APK -> thresholds.apk
        MediaKind.OTHER -> Duration.ofDays(Long.MAX_VALUE / 86_400 / 2)
    }

    private companion object {
        val ownSources = setOf(
            Source.CAMERA, Source.SCREENSHOT, Source.DOWNLOAD, Source.MESSENGER_SENT, Source.OWN_FOLDER,
        )
    }
}
