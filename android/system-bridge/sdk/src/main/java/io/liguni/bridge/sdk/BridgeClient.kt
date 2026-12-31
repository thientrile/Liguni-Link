package io.liguni.bridge.sdk

import android.content.*
import android.content.pm.PackageManager
import android.os.*
import io.liguni.bridge.api.ISystemBridge
import java.util.concurrent.Executors

/** One probe per instance. Call start and close on the main thread. */
class BridgeClient(context: Context, private val result: (BridgeStatus) -> Unit) :
    ServiceConnection, AutoCloseable {
    private val app = context.applicationContext
    private val main = Handler(Looper.getMainLooper())
    private val timeout = Runnable { finish(BridgeStatus.UNAVAILABLE) }
    private var started = false
    private var closed = false
    private var attempted = false

    fun start() {
        check(!started && !closed)
        started = true
        val pm = app.packageManager
        try {
            pm.getApplicationInfo(PACKAGE, 0)
            if (pm.checkSignatures(app.packageName, PACKAGE) != PackageManager.SIGNATURE_MATCH)
                return finish(BridgeStatus.UNTRUSTED)
            val intent = Intent().setClassName(PACKAGE, PACKAGE + ".BridgeService")
            attempted = true
            if (!app.bindService(intent, this, Context.BIND_AUTO_CREATE))
                return finish(BridgeStatus.UNAVAILABLE)
            main.postDelayed(timeout, 3000)
        } catch (_: PackageManager.NameNotFoundException) {
            finish(BridgeStatus.ABSENT)
        } catch (_: SecurityException) {
            finish(BridgeStatus.UNTRUSTED)
        }
    }

    override fun onServiceConnected(name: ComponentName, binder: IBinder) {
        if (closed) return
        worker.execute {
            val status = try {
                val api = ISystemBridge.Stub.asInterface(binder)
                val version = api.apiVersion
                if (version != BridgeProtocol.VERSION) BridgeStatus.INCOMPATIBLE
                else BridgeProtocol.evaluate(version, api.capabilities)
            } catch (_: RemoteException) {
                BridgeStatus.UNAVAILABLE
            } catch (_: SecurityException) {
                BridgeStatus.UNTRUSTED
            } catch (_: RuntimeException) {
                BridgeStatus.UNAVAILABLE
            }
            main.post { finish(status) }
        }
    }

    override fun onServiceDisconnected(name: ComponentName) = finish(BridgeStatus.UNAVAILABLE)
    override fun onBindingDied(name: ComponentName) = finish(BridgeStatus.UNAVAILABLE)
    override fun onNullBinding(name: ComponentName) = finish(BridgeStatus.UNAVAILABLE)

    private fun finish(status: BridgeStatus) {
        if (closed) return
        close()
        result(status)
    }

    override fun close() {
        if (closed) return
        closed = true
        main.removeCallbacks(timeout)
        if (attempted) {
            try { app.unbindService(this) } catch (_: IllegalArgumentException) {
                // A rejected bind may have no registered connection.
            }
        }
    }

    private companion object {
        const val PACKAGE = "io.liguni.bridge.service"
        val worker = Executors.newSingleThreadExecutor()
    }
}
