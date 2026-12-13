export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeech() {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech cancellation errors
  }
}

function cleanTextForSpeech(text = '') {
  return String(text)
    .replace(/```[\s\S]*?```/g, ' code snippet ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/_{3,}/g, ' blank ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function speakText(text, { onEnd, onError } = {}) {
  if (!isSpeechSupported()) return false;
  stopSpeech();

  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return false;

  try {
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.rate = 1;
    utterance.pitch = 1;
    if (onEnd) utterance.onend = onEnd;
    if (onError) utterance.onerror = onError;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    if (onError) onError();
    return false;
  }
}
