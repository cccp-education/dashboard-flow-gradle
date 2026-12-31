import build.workspace.WorkspaceCatalogCoordinates

plugins {
    alias(libs.plugins.publish)
    id("education.cccp.build.gradle-plugin")
    id("education.cccp.build.publishing")
    id("education.cccp.build.lint")
    id("education.cccp.build.functional-test")
    // CNV-21-4 — frozen quality policy (warnings-as-errors, explicit API, ABI, locking).
    id("education.cccp.build.quality")
}

group = "education.cccp"
version =
    providers
        .gradleProperty("version")
        .orElse(ws.versions.dashboard.flow.plugin)
        .get()

// PINS-BOM-5 — channel-aware workspace-bom platform derived from the `ws` catalogue.
val workspaceBomVersion: String =
    ws.versions.workspace.bom
        .get()
val workspaceBomPlatform: String =
    WorkspaceCatalogCoordinates.workspaceBomNotation(
        providers.gradleProperty("channel").getOrElse("central"),
        workspaceBomVersion,
    )

dependencies {
    compileOnly(platform(workspaceBomPlatform))
    testImplementation(platform(workspaceBomPlatform))

    implementation(libs.kotlin.stdlib.jdk8)

    testImplementation(libs.kotlin.test.junit5)
    testRuntimeOnly(libs.junit.platform.launcher)
    testImplementation(libs.assertj.core)
}

gradlePlugin {
    website.set("https://github.com/cccp-education/dashboard-flow-gradle")
    vcsUrl.set("https://github.com/cccp-education/dashboard-flow-gradle.git")
    plugins {
        register("dashboardFlow") {
            id = "education.cccp.dashboard-flow"
            displayName = "Dashboard Flow Plugin"
            description = "Brooklin Flow — static knowledge-graph explorer assets (graph.json + dashboard-data.json)"
            implementationClass = "dashboardflow.DashboardFlowPlugin"
            tags = listOf("cccp", "dashboard", "graph", "react-flow")
        }
    }
}

publishingConventions {
    pomName = gradlePlugin.plugins.getByName("dashboardFlow").displayName
    pomDescription = gradlePlugin.plugins.getByName("dashboardFlow").description
    developerEmail = "cccp.edu@gmail.com"
}
