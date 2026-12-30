// Racine consommateur (article 0124) — dogfood natif du plugin `education.cccp.dashboard-flow`.
// Le build du plugin vit dans `dashboard-flow-plugin/` et se construit en local avant usage :
//   cd dashboard-flow-plugin && ./gradlew publishToMavenLocal && cd ..
plugins {
    alias(libs.plugins.dashboard.flow)
}

dashboardFlow {
    uiSourceDir.set(layout.projectDirectory.dir("dashboard-flow-plugin/ui/dist"))
    outputDir.set(layout.buildDirectory.dir("dashboard-flow"))
}
