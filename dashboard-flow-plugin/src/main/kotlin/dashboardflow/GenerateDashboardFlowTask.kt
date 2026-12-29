package dashboardflow

import org.gradle.api.DefaultTask
import org.gradle.api.GradleException
import org.gradle.api.file.DirectoryProperty
import org.gradle.api.tasks.CacheableTask
import org.gradle.api.tasks.InputDirectory
import org.gradle.api.tasks.OutputDirectory
import org.gradle.api.tasks.PathSensitive
import org.gradle.api.tasks.PathSensitivity
import org.gradle.api.tasks.TaskAction
import java.io.File
import java.nio.file.Files
import java.nio.file.StandardCopyOption

/** Copies the published Brooklin Flow UI assets into [outputDir]. */
@CacheableTask
public abstract class GenerateDashboardFlowTask : DefaultTask() {
    @get:InputDirectory
    @get:PathSensitive(PathSensitivity.RELATIVE)
    public abstract val uiSourceDir: DirectoryProperty

    @get:OutputDirectory
    public abstract val outputDir: DirectoryProperty

    @TaskAction
    public fun generate() {
        val sourceDir = uiSourceDir.get().asFile
        if (!sourceDir.isDirectory) {
            throw GradleException("Dashboard Flow UI source directory does not exist: ${sourceDir.absolutePath}")
        }
        val targetDir = outputDir.get().asFile
        if (targetDir.exists()) {
            targetDir.deleteRecursively()
        }
        targetDir.mkdirs()
        val sourcePath = sourceDir.toPath()
        Files.walk(sourcePath).use { stream ->
            stream.filter { Files.isRegularFile(it) }.forEach { path ->
                val relative = sourcePath.relativize(path).toString().replace(File.separatorChar, '/')
                if (DashboardFlowAssets.isPublishedAsset(relative)) {
                    val destination = targetDir.toPath().resolve(relative)
                    Files.createDirectories(destination.parent)
                    Files.copy(path, destination, StandardCopyOption.REPLACE_EXISTING)
                }
            }
        }
    }
}
