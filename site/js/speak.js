// Read-aloud for child mode, using the device's own speech voices.
// Always Australian English (utterance.lang = 'en-AU'). Only voices that run on the device
// (voice.localService) are used, so no text is ever sent to an online speech service.
const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
let voice = null;

function choose() {
  if (!synth) return;
  const local = synth.getVoices().filter((v) => v.localService);
  const lang = (v) => v.lang.replace('_', '-').toLowerCase();
  voice = local.find((v) => lang(v) === 'en-au')        // an Australian voice if the device has one
    || local.find((v) => lang(v).startsWith('en-au'))
    || local.find((v) => lang(v) === 'en-gb')            // otherwise the closest English voices
    || local.find((v) => lang(v).startsWith('en'))
    || null;
  document.dispatchEvent(new Event('vm-voices'));
}
if (synth) { choose(); synth.addEventListener?.('voiceschanged', choose); }

export const canSpeak = () => !!(synth && voice);

export function speak(text) {
  if (!canSpeak() || !text) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(tidy(text));
  u.lang = 'en-AU';
  u.voice = voice;
  u.rate = 0.9;
  synth.speak(u);
}

export function stopSpeaking() { if (synth) synth.cancel(); }

// Make maths and symbols read naturally.
function tidy(t) {
  return String(t)
    .replace(/[‹›✓]|\p{Extended_Pictographic}|\uFE0F/gu, ' ')
    .replace(/\$(\d+(?:\.\d+)?)/g, '$1 dollars').replace(/\$/g, ' ')
    .replace(/×/g, ' times ').replace(/÷/g, ' divided by ').replace(/−/g, ' minus ')
    .replace(/(\d)\s*-\s*(\d)/g, '$1 minus $2').replace(/=/g, ' equals ')
    .replace(/_{2,}/g, ' blank ')
    .replace(/\s+/g, ' ').replace(/\s*\.(\s*\.)+/g, '.').trim();
}
