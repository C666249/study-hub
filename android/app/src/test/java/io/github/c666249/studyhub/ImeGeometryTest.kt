package io.github.c666249.studyhub

import org.junit.Assert.assertEquals
import org.junit.Test

class ImeGeometryTest {
    @Test fun fullHeightRoot() = assertEquals(840, ImeGeometry.bottomPadding(2400, 2400, 2400, 840, 0))
    @Test fun alreadyResizedRoot() = assertEquals(0, ImeGeometry.bottomPadding(1560, 1560, 2400, 840, 0))
    @Test fun partiallyResizedRoot() = assertEquals(240, ImeGeometry.bottomPadding(1800, 1800, 2400, 840, 0))
    @Test fun offsetRoot() = assertEquals(840, ImeGeometry.bottomPadding(2340, 2400, 2400, 840, 0))
    @Test fun closedPreservesCutout() = assertEquals(24, ImeGeometry.bottomPadding(2400, 2400, 2400, 0, 24))
    @Test fun openDoesNotSumCutout() = assertEquals(840, ImeGeometry.bottomPadding(2400, 2400, 2400, 840, 24))
    @Test fun animatedFrame() = assertEquals(420, ImeGeometry.bottomPadding(2400, 2400, 2400, 420, 0))
    @Test fun impossibleInsetsClamped() = assertEquals(99, ImeGeometry.bottomPadding(100, 2400, 2400, 800, 0))
}
