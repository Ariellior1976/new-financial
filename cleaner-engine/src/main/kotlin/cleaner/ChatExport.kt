package cleaner

/**
 * Reads the text file of a WhatsApp chat export and returns the names of attached files
 * that belong to work.
 *
 * A chat counts as work if its title contains [tag], or, for a message, if the sender's
 * name contains [tag].
 *
 * The formats below are written from memory of Android and iPhone exports and have not
 * been checked against a real export of this phone. Check them with a real file.
 */
object ChatExport {
    // Invisible direction marks that WhatsApp puts around names and file names.
    private val directionMarks = Regex("[\u200E\u200F\u202A-\u202E\u2066-\u2069]")

    // "18/12/2026, 14:05 - Name: text", "12/18/26, 2:05 PM - Name: text"
    private val androidHeader = Regex(
        """^\d{1,2}[./]\d{1,2}[./]\d{2,4},? \d{1,2}:\d{2}(?::\d{2})?(?:\s?[AaPp][Mm])? - (.*)$"""
    )

    // "[18/12/2026, 14:05:33] Name: text"
    private val iosHeader = Regex(
        """^\[\d{1,2}[./]\d{1,2}[./]\d{2,4},? \d{1,2}:\d{2}(?::\d{2})?(?:\s?[AaPp][Mm])?\] (.*)$"""
    )

    private val attachedFileFirst = Regex(
        """(\S.*?\.[A-Za-z0-9]{2,5}) \((?:file attached|הקובץ מצורף|קובץ מצורף)\)"""
    )
    private val attachedTagged = Regex("""<(?:attached|מצורף|צורף):\s*(.+?)>""")

    fun workMedia(chatTitle: String, text: String, tag: String): Set<String> =
        workMedia(chatTitle, text, listOf(tag))

    /** [tags] lets the caller list spelling variants, for example with and without the aleph. */
    fun workMedia(chatTitle: String, text: String, tags: List<String>): Set<String> {
        val chatIsWork = tags.any { it in chatTitle }
        val result = linkedSetOf<String>()
        for (raw in text.lineSequence()) {
            val line = directionMarks.replace(raw, "")
            val body = androidHeader.matchEntire(line)?.groupValues?.get(1)
                ?: iosHeader.matchEntire(line)?.groupValues?.get(1)
                ?: continue
            val sep = body.indexOf(": ")
            if (sep < 0) continue
            val sender = body.substring(0, sep)
            val message = body.substring(sep + 2)
            val file = attachedFileFirst.find(message)?.groupValues?.get(1)
                ?: attachedTagged.find(message)?.groupValues?.get(1)
                ?: continue
            if (chatIsWork || tags.any { it in sender }) result += file.trim()
        }
        return result
    }
}
