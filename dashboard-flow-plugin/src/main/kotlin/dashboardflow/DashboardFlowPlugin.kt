package dashboardflow

import org.gradle.api.Plugin
import org.gradle.api.Project

/**
 * Dashboard Flow Gradle Plugin — Brooklin Flow static knowledge-graph explorer
 * assets.
 *
 * Registers:
 *  - the `dashboardFlow` extension ([DashboardFlowExtension]);
 *  - `generateDashboardFlow` — copies the published UI assets (fixtures and
 *    tests excluded) into the configured output directory.
 */
public class DashboardFlowPlugin : Plugin<Project> {
    override fun apply(project: Project) {
        val extension = project.extensions.create(DashboardFlowConstants.EXTENSION_NAME, DashboardFlowExtension::class.java)

        extension.uiSourceDir.convention(
            project.layout.projectDirectory.dir(DashboardFlowConstants.DEFAULT_UI_SOURCE_DIR),
        )
        extension.outputDir.convention(
            project.layout.buildDirectory.dir(DashboardFlowConstants.DEFAULT_OUTPUT_DIR),
        )

        project.tasks.register(DashboardFlowConstants.TASK_NAME, GenerateDashboardFlowTask::class.java) { task ->
            task.group = DashboardFlowConstants.TASK_GROUP
            task.description = "Copies the published Brooklin Flow UI assets (fixtures and tests excluded)."
            task.uiSourceDir.set(extension.uiSourceDir)
            task.outputDir.set(extension.outputDir)
        }
    }
}
