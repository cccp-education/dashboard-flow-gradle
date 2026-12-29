package dashboardflow

/** Pure selector deciding which UI files are published as static assets. */
public object DashboardFlowAssets {
    private val excludedSegments: Set<String> = setOf("fixtures", "test")
    private val excludedFiles: Set<String> = setOf("package.json", "serve.js")

    /**
     * Returns `true` when [relativePath] is a published asset.
     *
     * Files under a `fixtures` or `test` segment and the `package.json` /
     * `serve.js` files are excluded; separators are normalised to `/`.
     */
    public fun isPublishedAsset(relativePath: String): Boolean {
        val normalized = relativePath.replace('\\', '/')
        val segments = normalized.split('/').filter { it.isNotEmpty() }
        if (segments.isEmpty()) {
            return false
        }
        val fileName = segments.last()
        if (fileName in excludedFiles) {
            return false
        }
        return segments.none { it in excludedSegments }
    }
}
