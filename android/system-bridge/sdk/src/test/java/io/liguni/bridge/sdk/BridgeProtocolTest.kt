package io.liguni.bridge.sdk

import org.junit.Assert.assertEquals
import org.junit.Test

class BridgeProtocolTest {
    @Test fun versionAndFlags() {
        assertEquals(BridgeStatus.INCOMPATIBLE, BridgeProtocol.evaluate(2, 1L))
        assertEquals(BridgeStatus.UNAVAILABLE, BridgeProtocol.evaluate(1, 2L))
        assertEquals(BridgeStatus.READY, BridgeProtocol.evaluate(1, 3L))
    }
}
