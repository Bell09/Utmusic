package com.usic.player

/**
 * JNI bridge for the Rust `usic_dsp` native library compiled via cargo-ndk.
 */
object UsicNative {
    val isLoaded: Boolean = try {
        System.loadLibrary("usic_dsp")
        true
    } catch (_: UnsatisfiedLinkError) {
        false
    }

    external fun nativeVersion(): String
    external fun computeRmsDb(samples: FloatArray): Float
    external fun softClipGain(sample: Float, gain: Float): Float
}
