package cleaner

import kotlin.test.Test
import kotlin.test.assertEquals

class ChatExportTest {
    private val tag = "סינגאלובסקי"

    @Test fun `all attachments in a work chat are work`() {
        val text = """
            18/12/2026, 14:05 - דנה סינגאלובסקי: IMG-20261218-WA0001.jpg (file attached)
            18/12/2026, 14:06 - אני: תודה
            18/12/2026, 14:07 - אני: VID-20261218-WA0002.mp4 (file attached)
        """.trimIndent()
        assertEquals(
            setOf("IMG-20261218-WA0001.jpg", "VID-20261218-WA0002.mp4"),
            ChatExport.workMedia("WhatsApp Chat with קבוצה סינגאלובסקי", text, tag),
        )
    }

    @Test fun `only tagged sender counts in a private chat`() {
        val text = """
            18/12/2026, 14:05 - דנה סינגאלובסקי: IMG-1.jpg (file attached)
            18/12/2026, 14:07 - רון: IMG-2.jpg (file attached)
        """.trimIndent()
        assertEquals(setOf("IMG-1.jpg"), ChatExport.workMedia("WhatsApp Chat with קבוצה", text, tag))
    }

    @Test fun `hebrew android attached wording`() {
        val text = "18/12/2026, 14:05 - דנה סינגאלובסקי: ‎PTT-20261218-WA0003.opus (הקובץ מצורף)"
        assertEquals(setOf("PTT-20261218-WA0003.opus"), ChatExport.workMedia("x", text, tag))
    }

    @Test fun `ios format`() {
        val text = "[18/12/2026, 14:05:33] דנה סינגאלובסקי: ‎<attached: 00000001-PHOTO-2026-12-18-14-05-33.jpg>"
        assertEquals(setOf("00000001-PHOTO-2026-12-18-14-05-33.jpg"), ChatExport.workMedia("x", text, tag))
    }

    @Test fun `us date format with am and pm`() {
        val text = "12/18/26, 2:05 PM - דנה סינגאלובסקי: IMG-1.jpg (file attached)"
        assertEquals(setOf("IMG-1.jpg"), ChatExport.workMedia("x", text, tag))
    }

    @Test fun `text messages and multiline continuation are ignored`() {
        val text = """
            18/12/2026, 14:05 - דנה סינגאלובסקי: שלום
            המשך הודעה
            18/12/2026, 14:06 - דנה סינגאלובסקי: ראה קובץ
        """.trimIndent()
        assertEquals(emptySet(), ChatExport.workMedia("x", text, tag))
    }

    @Test fun `spelling variants and direction marks`() {
        val text = "9.9.2026, 19:52 - אבי סער - רכז סינגלובסקי: \u200Fדו\u0027ח.docx (קובץ מצורף)"
        assertEquals(
            setOf("דו'ח.docx"),
            ChatExport.workMedia("x", text, listOf("סינגאלובסקי", "סינגלובסקי")),
        )
    }
}
