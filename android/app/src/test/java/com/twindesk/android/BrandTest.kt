// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
// I18n.brand: the app's name in the shown texts; folders on the phone and TwinDesk TV keep theirs.
package com.twindesk.android

import org.junit.Assert.assertEquals
import org.junit.Test

class BrandTest {
    @Test
    fun theAppIsLiguniLinkAndFoldersKeepTheirName() {
        assertEquals("Liguni Link {version}", I18n.brand("TwinDesk {version}"))
        assertEquals("Update Liguni Link. Liguni Link’s camera", I18n.brand("Update TwinDesk. TwinDesk’s camera"))
        assertEquals("먼저 Liguni Link의 권한", I18n.brand("먼저 TwinDesk의 권한"))
        for (s in listOf("Use Download/TwinDesk", "Saved in Pictures › TwinDesk.", "TwinDesk TV’s service", "No name here"))
            assertEquals(s, I18n.brand(s))
    }
}
