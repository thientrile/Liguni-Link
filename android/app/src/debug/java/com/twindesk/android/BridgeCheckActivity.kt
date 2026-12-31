package com.twindesk.android

import android.app.Activity
import android.view.Gravity
import android.widget.TextView
import io.liguni.bridge.sdk.BridgeClient

class BridgeCheckActivity : Activity() {
    private var probe: BridgeClient? = null

    override fun onStart() {
        super.onStart()
        val label = TextView(this).apply {
            gravity = Gravity.CENTER
            textSize = 20f
            text = "Checking System Bridge…"
        }
        setContentView(label)
        probe = BridgeClient(this) { label.text = "System Bridge · " + it.name }
        probe?.start()
    }

    override fun onStop() {
        probe?.close()
        probe = null
        super.onStop()
    }
}
