package io.liguni.bridge.sdk

enum class BridgeStatus { ABSENT, UNTRUSTED, UNAVAILABLE, INCOMPATIBLE, READY }

object BridgeProtocol {
    const val VERSION = 1
    const val HEALTH = 1L

    fun evaluate(version: Int, mask: Long): BridgeStatus = when {
        version != VERSION -> BridgeStatus.INCOMPATIBLE
        mask and HEALTH == 0L -> BridgeStatus.UNAVAILABLE
        else -> BridgeStatus.READY
    }
}
