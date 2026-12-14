/**
 * Singleton audio clip player and Web Speech API helper.
 * Prevents overlapping bird calls or phonics sounds when clicking rapidly.
 */

let currentAudio = null;
let currentOnEnd = null;

/**
 * Stop any currently playing audio clip or speech synthesis utterance.
 */
export function stopAllAudio() {
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // Ignore cleanup errors
    }
    if (typeof currentOnEnd === 'function') {
      currentOnEnd();
    }
    currentAudio = null;
    currentOnEnd = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speech cancel errors
    }
  }
}

/**
 * Play an audio file URL cleanly, stopping any prior clip.
 * @param {string} url
 * @param {object} [callbacks]
 * @param {() => void} [callbacks.onStart]
 * @param {() => void} [callbacks.onEnd]
 * @param {(err: unknown) => void} [callbacks.onError]
 */
export function playAudioClip(url, { onStart, onEnd, onError } = {}) {
  stopAllAudio();
  if (!url || typeof Audio === 'undefined') {
    if (typeof onEnd === 'function') onEnd();
    return null;
  }

  const resolvedUrl = url.startsWith('./') || url.startsWith('/') || url.startsWith('http')
    ? url
    : `./${url}`;

  const audio = new Audio(resolvedUrl);
  currentAudio = audio;
  currentOnEnd = onEnd || null;

  const finish = () => {
    if (currentAudio === audio) {
      currentAudio = null;
      currentOnEnd = null;
    }
    if (typeof onEnd === 'function') onEnd();
  };

  audio.addEventListener('ended', finish, { once: true });
  audio.addEventListener(
    'error',
    (err) => {
      finish();
      if (typeof onError === 'function') onError(err);
    },
    { once: true }
  );

  if (typeof onStart === 'function') onStart();
  audio.play().catch((err) => {
    finish();
    if (typeof onError === 'function') onError(err);
  });

  return audio;
}

/**
 * Check whether browser speech synthesis is available.
 * @returns {boolean}
 */
export function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

/**
 * Speak text aloud via Web Speech API, canceling any prior audio/speech.
 * @param {string} text
 * @param {object} [options]
 * @param {number} [options.rate=0.95]
 * @param {string} [options.lang='en-US']
 * @param {() => void} [options.onEnd]
 */
export function speakText(text, { rate = 0.95, lang = 'en-US', onEnd } = {}) {
  stopAllAudio();
  const clean = String(text ?? '').trim();
  if (!clean || !isSpeechSupported()) {
    if (typeof onEnd === 'function') onEnd();
    return false;
  }

  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = lang;
  utterance.rate = Math.max(0.5, Math.min(1.4, rate));

  try {
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang.startsWith('en-US') && !v.localService) ||
      voices.find((v) => v.lang.startsWith('en-US')) ||
      voices.find((v) => v.lang.startsWith('en'));
    if (preferred) utterance.voice = preferred;
  } catch {
    // Ignore voice enumeration errors
  }

  if (typeof onEnd === 'function') {
    utterance.addEventListener('end', onEnd, { once: true });
    utterance.addEventListener('error', onEnd, { once: true });
  }

  window.speechSynthesis.speak(utterance);
  return true;
}
