package io.github.c666249.studyhub

/** Physical pixels in screen coordinates, independent of density and WebView CSS viewport. */
object ImeGeometry {
    fun bottomPadding(rootHeight: Int, rootBottom: Int, closedWindowBottom: Int, imeBottom: Int, safeBottom: Int): Int {
        if (rootHeight <= 0) return safeBottom.coerceAtLeast(0)
        val missingOverlap = if (imeBottom > 0 && closedWindowBottom > 0) {
            (rootBottom - (closedWindowBottom - imeBottom)).coerceAtLeast(0)
        } else 0
        return maxOf(safeBottom, missingOverlap).coerceIn(0, rootHeight - 1)
    }
}
