package dashboardflow

import kotlin.test.Test
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class DashboardFlowAssetsTest {
    @Test
    fun `publishes core modules and static pages`() {
        assertTrue(DashboardFlowAssets.isPublishedAsset("src/core/graph-model.js"))
        assertTrue(DashboardFlowAssets.isPublishedAsset("index.html"))
        assertTrue(DashboardFlowAssets.isPublishedAsset("diff.html"))
    }

    @Test
    fun `excludes fixtures tests and local tooling files`() {
        assertFalse(DashboardFlowAssets.isPublishedAsset("fixtures/graph.sample.json"))
        assertFalse(DashboardFlowAssets.isPublishedAsset("test/core.test.mjs"))
        assertFalse(DashboardFlowAssets.isPublishedAsset("package.json"))
        assertFalse(DashboardFlowAssets.isPublishedAsset("serve.js"))
    }

    @Test
    fun `normalises windows separators`() {
        assertTrue(DashboardFlowAssets.isPublishedAsset("src\\core\\graph-model.js"))
        assertFalse(DashboardFlowAssets.isPublishedAsset("fixtures\\graph.sample.json"))
    }
}
