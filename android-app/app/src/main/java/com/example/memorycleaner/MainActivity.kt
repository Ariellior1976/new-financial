package com.example.memorycleaner

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import android.text.format.Formatter
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import cleaner.Action
import cleaner.Rules
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.Duration
import java.time.Instant

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                MaterialTheme { Surface(Modifier.fillMaxSize()) { DryRunScreen() } }
            }
        }
    }
}

private val permissions = arrayOf(
    Manifest.permission.READ_MEDIA_IMAGES,
    Manifest.permission.READ_MEDIA_VIDEO,
    Manifest.permission.READ_MEDIA_AUDIO,
)

private fun actionTitle(a: Action) = when (a) {
    Action.TRASH -> "היה עובר לסל"
    Action.ASK -> "דורש אישור ידני"
    Action.KEEP -> "נשאר"
}

@Composable
private fun DryRunScreen() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var scanResult by remember { mutableStateOf<List<ScanItem>?>(null) }
    var busy by remember { mutableStateOf(false) }
    var selected by remember { mutableStateOf(Action.ASK) }
    var showWork by remember { mutableStateOf(false) }
    var importMessage by remember { mutableStateOf("") }
    var workCount by remember { mutableStateOf(WorkList(context).names().size) }

    fun runScan() {
        busy = true
        scope.launch {
            scanResult = withContext(Dispatchers.IO) {
                MediaScanner(context).scan(Rules(workFileNames = WorkList(context).names()))
            }
            busy = false
        }
    }

    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { granted ->
        if (granted.values.all { it }) runScan()
    }

    val importLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            scope.launch {
                importMessage = try {
                    val r = withContext(Dispatchers.IO) { ChatImporter.importZip(context, uri) }
                    workCount = r.total
                    "זוהו ${r.found} קבצי עבודה, ${r.added} חדשים. סך הכול ${r.total}."
                } catch (e: Exception) {
                    "הייבוא נכשל: ${e.message}"
                }
                if (scanResult != null) runScan()
            }
        }
    }

    fun start() {
        val missing = permissions.any {
            context.checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing) launcher.launch(permissions) else runScan()
    }

    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("מנקה זיכרון: דוח יבש", style = MaterialTheme.typography.headlineSmall)
        Text("הסריקה רק מציגה מה היה קורה. שום קובץ לא נמחק ולא משתנה.")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = ::start, enabled = !busy) { Text(if (busy) "סורק..." else "סרוק") }
            Button(onClick = {
                importLauncher.launch(arrayOf("application/zip", "application/x-zip-compressed", "application/octet-stream"))
            }) { Text("ייבוא צ'אט עבודה (zip)") }
        }
        Text("קבצי עבודה ידועים: $workCount" + if (importMessage.isNotEmpty()) "\n$importMessage" else "")

        scanResult?.let { all ->
            val now = Instant.now()
            Action.entries.forEach { action ->
                val group = all.filter { it.verdict.action == action }
                Card(
                    onClick = { if (action != Action.KEEP) selected = action },
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(Modifier.padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(actionTitle(action))
                        Text("${group.size} קבצים, " + Formatter.formatFileSize(context, group.sumOf { it.size }))
                    }
                }
            }

            val workNames = WorkList(context).names()
            Text("קבצים שזוהו כעבודה בסריקה: ${all.count { it.file.name in workNames }}")
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(Action.ASK, Action.TRASH).forEach { a ->
                    Button(onClick = { selected = a; showWork = false }, enabled = showWork || selected != a) {
                        Text(actionTitle(a))
                    }
                }
                Button(onClick = { showWork = true }, enabled = !showWork) { Text("עבודה") }
            }

            val group = if (showWork) all.filter { it.file.name in workNames }
            else all.filter { it.verdict.action == selected }
            if (showWork) {
                val trash = group.count { it.verdict.action == Action.TRASH }
                Text("מתוך ${group.size} קבצי עבודה: $trash לסל, ${group.size - trash} נשארים")
            }
            val folders = group
                .groupBy { it.file.path.substringBeforeLast('/') }
                .map { (folder, list) -> Triple(folder, list.size, list.sumOf { it.size }) }
                .sortedByDescending { it.third }
                .take(15)

            LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                item { Text("תיקיות מובילות", style = MaterialTheme.typography.titleMedium) }
                items(folders) { folder ->
                    Text(
                        "${folder.first.removePrefix("/storage/emulated/0/")} · ${folder.second} קבצים · " +
                            Formatter.formatFileSize(context, folder.third),
                        style = MaterialTheme.typography.bodySmall,
                    )
                }
                item { Text("הקבצים הגדולים ביותר", style = MaterialTheme.typography.titleMedium) }
                items(group.sortedByDescending { it.size }.take(100)) { entry ->
                    val days = Duration.between(entry.file.dateAdded, now).toDays()
                    Column {
                        Text(entry.file.name)
                        Text(
"${actionTitle(entry.verdict.action)} · ${entry.verdict.reason} · $days ימים · " + Formatter.formatFileSize(context, entry.size),
                            style = MaterialTheme.typography.bodySmall,
                        )
                        Text(
                            entry.file.path.substringBeforeLast('/').removePrefix("/storage/emulated/0/"),
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                }
            }
        }
    }
}
