package io.liguni.bridge.service

import android.app.Service
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Binder
import android.os.Process
import io.liguni.bridge.api.ISystemBridge
import io.liguni.bridge.sdk.BridgeProtocol

class BridgeService : Service() {
    private fun checkClient() {
        val uid = Binder.getCallingUid()
        val pm = packageManager
        val packages = pm.getPackagesForUid(uid)
        if (Binder.getCallingUserHandle() != Process.myUserHandle() ||
            packages?.singleOrNull() != "com.twindesk.android" ||
            pm.checkSignatures(uid, Process.myUid()) != PackageManager.SIGNATURE_MATCH
        ) throw SecurityException("Untrusted bridge caller")
    }

    private val endpoint = object : ISystemBridge.Stub() {
        override fun getApiVersion(): Int {
            checkClient()
            return BridgeProtocol.VERSION
        }

        override fun getCapabilities(): Long {
            checkClient()
            return BridgeProtocol.HEALTH
        }
    }

    override fun onBind(intent: Intent) = endpoint
}
