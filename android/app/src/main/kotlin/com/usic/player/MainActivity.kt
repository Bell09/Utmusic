package com.usic.player

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Warm up optional Rust DSP library when packaged in the APK
        UsicNative.isLoaded
    }
}
