package cleaner

import java.time.Duration
import java.time.Instant
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class RulesTest {
    private val now = Instant.parse("2026-12-18T00:00:00Z")
    private fun ago(days: Long) = now.minus(Duration.ofDays(days))
    private val wa = "/storage/emulated/0/Android/media/com.whatsapp/WhatsApp/Media"

    private fun decide(path: String, days: Long, work: Set<String> = emptySet()) =
        Rules(workFileNames = work).decide(FileInfo(path, ago(days)), now).action

    @Test fun `camera video stays however old`() =
        assertEquals(Action.KEEP, decide("/storage/emulated/0/DCIM/Camera/VID_1.mp4", 900))

    @Test fun `received whatsapp video older than 90 days goes to trash`() =
        assertEquals(Action.TRASH, decide("$wa/WhatsApp Video/VID-20260101-WA0001.mp4", 91))

    @Test fun `received whatsapp video younger than 90 days stays`() =
        assertEquals(Action.KEEP, decide("$wa/WhatsApp Video/VID-20260101-WA0001.mp4", 89))

    @Test fun `sent whatsapp video stays`() =
        assertEquals(Action.KEEP, decide("$wa/WhatsApp Video/Sent/VID-20240101-WA0002.mp4", 500))

    @Test fun `downloaded file stays`() =
        assertEquals(Action.KEEP, decide("/storage/emulated/0/Download/a.mp4", 500))

    @Test fun `document is kept until a year`() {
        val p = "$wa/WhatsApp Documents/offer.pdf"
        assertEquals(Action.KEEP, decide(p, 364))
        assertEquals(Action.TRASH, decide(p, 366))
    }

    @Test fun `received image at 90 days goes to trash`() =
        assertEquals(Action.TRASH, decide("$wa/WhatsApp Images/IMG-20250101-WA0003.jpg", 95))

    @Test fun `whatsapp voice note older than 90 days goes to trash`() =
        assertEquals(Action.TRASH, decide("$wa/WhatsApp Voice Notes/202601/PTT-20260101-WA0004.opus", 120))

    @Test fun `renamed recording stays`() =
        assertEquals(Action.KEEP, decide("/storage/emulated/0/Recordings/Voice Recorder/ישיבת צוות.m4a", 700))

    @Test fun `generic samsung recording goes to trash after 90 days`() {
        val p = "/storage/emulated/0/Recordings/Voice Recorder/Voice 003.m4a"
        assertEquals(Action.KEEP, decide(p, 30))
        assertEquals(Action.TRASH, decide(p, 91))
    }

    @Test fun `call recording of an unsaved number is generic`() =
        assertEquals(Action.TRASH, decide("/storage/emulated/0/Recordings/Call/Call recording 0501234567_251001_101010.m4a", 120))

    @Test fun `call recording of a hebrew contact stays`() =
        assertEquals(Action.KEEP, decide("/storage/emulated/0/Recordings/Call/Call recording דנה לוי_251001_101010.m4a", 120))

    @Test fun `hebrew call prefix alone does not make it named`() {
        assertTrue(isGenericCallRecording("הקלטת שיחה 0501234567_251001_101010.m4a"))
        assertFalse(isGenericCallRecording("הקלטת שיחה דנה_251001_101010.m4a"))
    }

    @Test fun `old unknown file asks a person`() =
        assertEquals(Action.ASK, decide("/storage/emulated/0/Documents/x.pdf", 400))

    @Test fun `telegram received asks a person`() =
        assertEquals(Action.ASK, decide("/storage/emulated/0/Android/media/org.telegram.messenger/Telegram/Telegram Video/a.mp4", 120))

    @Test fun `work-listed file in unknown location goes to trash after threshold`() =
        assertEquals(Action.TRASH, decide("/storage/emulated/0/Documents/spec.pdf", 400, setOf("spec.pdf")))

    @Test fun `apk older than 90 days goes to trash`() =
        assertEquals(Action.TRASH, decide("/storage/emulated/0/Download/app.apk", 100))

    @Test fun `unsupported extension is ignored`() =
        assertEquals(Action.KEEP, decide("/storage/emulated/0/Download/data.bin", 900))

    @Test fun `old backup folder stays whatever its age`() =
        assertEquals(Action.KEEP, decide("/storage/emulated/0/SdCardBackUp/2009/AMSTERDAM/img1.jpg", 4000))

    @Test fun `editing app exports stay`() {
        assertEquals(Action.KEEP, decide("/storage/emulated/0/Movies/KineMaster/km_1.mp4", 900))
        assertEquals(Action.KEEP, decide("/storage/emulated/0/Movies/Videoleap/v.mp4", 900))
        assertEquals(Action.KEEP, decide("/storage/emulated/0/Pictures/Photo Editor/p.jpg", 900))
    }

    @Test fun `instagram movies and pictures stay`() {
        assertEquals(Action.KEEP, decide("/storage/emulated/0/Movies/Instagram/i.mp4", 900))
        assertEquals(Action.KEEP, decide("/storage/emulated/0/Movies/a.mp4", 900))
        assertEquals(Action.KEEP, decide("/storage/emulated/0/Pictures/b.jpg", 900))
    }

    @Test fun `folders marked for deletion go to trash at any age`() {
        assertEquals(Action.TRASH, decide("/storage/emulated/0/PhotoEditor/a.jpg", 5))
        assertEquals(Action.TRASH, decide("/storage/emulated/0/Collage Plus/a.jpg", 5))
        assertEquals(Action.TRASH, decide("/storage/emulated/0/bitstrips/bitmoji/a.png", 5))
        assertEquals(Action.TRASH, decide("/storage/emulated/0/DCIM/WhatsApp/a.jpg", 5))
    }

    @Test fun `work document goes after 90 days, other documents after a year`() {
        val p = "$wa/WhatsApp Documents/summary.docx"
        assertEquals(Action.TRASH, decide(p, 100, setOf("summary.docx")))
        assertEquals(Action.KEEP, decide(p, 100))
        assertEquals(Action.KEEP, decide(p, 80, setOf("summary.docx")))
    }
}
