use jni::objects::{JClass, JFloatArray};
use jni::sys::{jfloat, jstring};
use jni::JNIEnv;

#[no_mangle]
pub extern "system" fn Java_com_usic_player_UsicNative_nativeVersion(
    env: JNIEnv,
    _class: JClass,
) -> jstring {
    env.new_string("usic_dsp 0.1.0 (Rust)")
        .expect("Failed to allocate JNI string")
        .into_raw()
}

#[no_mangle]
pub extern "system" fn Java_com_usic_player_UsicNative_computeRmsDb(
    env: JNIEnv,
    _class: JClass,
    samples: JFloatArray,
) -> jfloat {
    let len = match env.get_array_length(&samples) {
        Ok(n) if n > 0 => n as usize,
        _ => return -96.0,
    };

    let mut buf = vec![0.0f32; len];
    if env.get_float_array_region(&samples, 0, &mut buf).is_err() {
        return -96.0;
    }

    let sum_sq: f64 = buf.iter().map(|&s| (s as f64) * (s as f64)).sum();
    let rms = (sum_sq / len as f64).sqrt();
    if rms <= 1e-5 {
        -96.0
    } else {
        (20.0 * rms.log10()).clamp(-96.0, 0.0) as jfloat
    }
}

#[no_mangle]
pub extern "system" fn Java_com_usic_player_UsicNative_softClipGain(
    _env: JNIEnv,
    _class: JClass,
    sample: jfloat,
    gain: jfloat,
) -> jfloat {
    (sample * gain).tanh()
}
