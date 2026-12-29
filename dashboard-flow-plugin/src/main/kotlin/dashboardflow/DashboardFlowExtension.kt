package dashboardflow

import org.gradle.api.file.DirectoryProperty

/** Configuration for the Dashboard Flow plugin. */
public abstract class DashboardFlowExtension {
    /** Directory holding the Brooklin Flow UI sources (fixtures and tests excluded from output). */
    public abstract val uiSourceDir: DirectoryProperty

    /** Directory where the published UI assets are copied. */
    public abstract val outputDir: DirectoryProperty
}
