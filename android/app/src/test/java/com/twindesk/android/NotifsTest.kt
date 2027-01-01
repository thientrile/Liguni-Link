// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
// Notifs.kt (#759): notification access granted, in either flattened form Android writes it.
package com.twindesk.android

import android.view.Display
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NotifsTest {
    private val pkg = "com.twindesk.android"
    private val cls = "com.twindesk.android.NotifListener"

    @Test
    fun sharingCanFollowThePhonesScreen() {
        assertTrue(NotificationScreen.from("").allows(null))
        assertTrue(NotificationScreen.from("unknown").allows(Display.STATE_ON))
        assertTrue(NotificationScreen.ON.allows(Display.STATE_ON))
        assertTrue(NotificationScreen.ON.allows(Display.STATE_DOZE))
        assertFalse(NotificationScreen.ON.allows(Display.STATE_UNKNOWN))
        assertFalse(NotificationScreen.ON.allows(Display.STATE_OFF))
        assertFalse(NotificationScreen.ON.allows(null))
        assertTrue(NotificationScreen.OFF.allows(Display.STATE_OFF))
        assertFalse(NotificationScreen.OFF.allows(Display.STATE_ON))
        assertFalse(NotificationScreen.OFF.allows(null))
    }

    @Test
    fun queuedPostsAreFilteredByTheNewModeAndTheirOriginalScreenState() {
        val screenOff = HeldNotification(1000, 100, Display.STATE_OFF)
        val screenOn = HeldNotification(2000, 200, Display.STATE_ON)
        val posts = linkedMapOf("off" to screenOff, "on" to screenOn)
        assertEquals(mapOf("off" to screenOff), drainHeldNotifications(posts, NotificationScreen.OFF))
        assertTrue(posts.isEmpty())
    }

    @Test
    fun longAndShortFormsBothCount() {
        assertTrue(listenerListed("$pkg/$cls", pkg, cls))
        assertTrue(listenerListed("$pkg/.NotifListener", pkg, cls))
        assertTrue(listenerListed("com.other/.Listener:$pkg/.NotifListener", pkg, cls))
    }

    @Test
    fun othersAndJunkDoNot() {
        assertFalse(listenerListed("", pkg, cls))
        assertFalse(listenerListed("com.other/.NotifListener", pkg, cls))
        assertFalse(listenerListed("$pkg/.OtherListener", pkg, cls))
        assertFalse(listenerListed("$pkg", pkg, cls))
        assertFalse(listenerListed(":$pkg/.NotifListenerExtra", pkg, cls))
    }
}
