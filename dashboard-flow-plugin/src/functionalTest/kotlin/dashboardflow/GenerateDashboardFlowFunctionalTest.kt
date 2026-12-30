package dashboardflow

import org.gradle.testkit.runner.GradleRunner
import org.gradle.testkit.runner.TaskOutcome
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.io.File
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class GenerateDashboardFlowFunctionalTest {
    @TempDir
    lateinit var projectDir: File

    private fun writeBuildFile(
        uiSource: String,
        output: String,
    ) {
        File(projectDir, "settings.gradle.kts").writeText("rootProject.name = \"dashboard-flow-ft\"\n")
        val build =
            """
            plugins {
                id("education.cccp.dashboard-flow")
            }

            dashboardFlow {
                uiSourceDir.set(layout.projectDirectory.dir("$uiSource"))
                outputDir.set(layout.projectDirectory.dir("$output"))
            }
            """.trimIndent() + "\n"
        File(projectDir, "build.gradle.kts").writeText(build)
    }

    private fun writeUiFixture() {
        val root = File(projectDir, "ui")
        writeFile(root, "index.html", "<!doctype html><title>Brooklin Flow</title>\n")
        writeFile(root, "app.js", "export const app = true\n")
        writeFile(root, "src/core/graph-model.js", "export const normalizeGraph = (g) => g\n")
        writeFile(root, "fixtures/foo.json", "{\"nodes\": []}\n")
        writeFile(root, "test/foo.test.mjs", "import test from 'node:test'\n")
        writeFile(root, "package.json", "{\"name\": \"ui\"}\n")
        writeFile(root, "serve.js", "console.log('serve')\n")
    }

    private fun writeFile(
        root: File,
        relativePath: String,
        content: String,
    ) {
        val file = File(root, relativePath)
        file.parentFile.mkdirs()
        file.writeText(content)
    }

    private fun runner(vararg args: String): GradleRunner =
        GradleRunner
            .create()
            .withProjectDir(projectDir)
            .withPluginClasspath()
            .withArguments(*args)

    private fun snapshot(directory: File): Map<String, List<Byte>> =
        directory
            .walkTopDown()
            .filter { it.isFile }
            .associate { it.relativeTo(directory).path to it.readBytes().toList() }

    @Test
    fun `generateDashboardFlow copies published assets and excludes fixtures tests and tooling`() {
        writeBuildFile(uiSource = "ui", output = "out")
        writeUiFixture()

        val result = runner("generateDashboardFlow", "--stacktrace").build()

        assertEquals(TaskOutcome.SUCCESS, result.task(":generateDashboardFlow")?.outcome)
        val out = File(projectDir, "out")
        assertTrue(File(out, "index.html").isFile)
        assertTrue(File(out, "app.js").isFile)
        assertTrue(File(out, "src/core/graph-model.js").isFile)
        assertEquals("<!doctype html><title>Brooklin Flow</title>\n", File(out, "index.html").readText())
        assertFalse(File(out, "fixtures").exists())
        assertFalse(File(out, "test").exists())
        assertFalse(File(out, "package.json").exists())
        assertFalse(File(out, "serve.js").exists())
    }

    @Test
    fun `generateDashboardFlow fails when the ui source directory is missing`() {
        writeBuildFile(uiSource = "missing-ui", output = "out")

        val result = runner("generateDashboardFlow", "--stacktrace").buildAndFail()

        assertTrue(result.output.contains("does not exist"), "expected missing source message in output")
    }

    @Test
    fun `generateDashboardFlow is up to date on a second run`() {
        writeBuildFile(uiSource = "ui", output = "out")
        writeUiFixture()

        val first = runner("generateDashboardFlow", "--stacktrace").build()
        assertEquals(TaskOutcome.SUCCESS, first.task(":generateDashboardFlow")?.outcome)
        val before = snapshot(File(projectDir, "out"))

        val second = runner("generateDashboardFlow", "--stacktrace").build()

        assertEquals(TaskOutcome.UP_TO_DATE, second.task(":generateDashboardFlow")?.outcome)
        assertEquals(before, snapshot(File(projectDir, "out")))
    }
}
