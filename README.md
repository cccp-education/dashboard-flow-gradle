# dashboard-flow-gradle

Brooklin Flow — static knowledge-graph explorer (React Flow + Vite + TypeScript + Vitest).

The Gradle plugin `education.cccp.dashboard-flow` copies the built UI assets
(`dashboard-flow-plugin/ui/dist`) into a target directory (`generateDashboardFlow`).

```bash
cd dashboard-flow-plugin/ui && npm ci && npm run build   # produces ui/dist
cd ../.. && ./gradlew generateDashboardFlow              # copies ui/dist -> build/dashboard-flow
```

The published site is regenerated automatically onto the `dashboard` branch by
`.github/workflows/publish-pages.yml` (manual dispatch + path-filtered pushes on
main); GitHub Pages serves `https://cccp.education/dashboard-flow-gradle/`.
