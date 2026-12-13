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
export const voiceName = () => (voice ? `${voice.name} (${voice.lang})` : '');
export const speechSupported = () => !!synth;
// After a short wait (voices load late on some browsers), resolve with whether a voice was found.
export function whenVoicesReady(ms = 1500) {
  return new Promise((res) => {
    if (canSpeak() || !synth) return res(canSpeak());
    const done = () => { document.removeEventListener('vm-voices', on); res(canSpeak()); };
    const on = () => { if (canSpeak()) done(); };
    document.addEventListener('vm-voices', on); setTimeout(done, ms);
  });
}

export function speak(text, rate = 0.9) {
  if (!canSpeak() || !text) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(tidy(text));
  u.lang = 'en-AU';
  u.voice = voice;
  u.rate = rate;
  synth.speak(u);
}

export function stopSpeaking() { if (synth) synth.cancel(); }
export const isSpeaking = () => !!(synth && (synth.speaking || synth.pending));

// Make maths and symbols read naturally.
const DEN = { 2: ['half', 'halves'], 3: ['third', 'thirds'], 4: ['quarter', 'quarters'], 5: ['fifth', 'fifths'], 6: ['sixth', 'sixths'],
  7: ['seventh', 'sevenths'], 8: ['eighth', 'eighths'], 9: ['ninth', 'ninths'], 10: ['tenth', 'tenths'], 12: ['twelfth', 'twelfths'] };
function tidy(t) {
  return String(t)
    .replace(/(^|[^\d/])(\d{1,2})\s*\/\s*(\d{1,2})(?![\d/])/g, (all, pre, k, n) => (DEN[n] ? `${pre}${k} ${Number(k) === 1 ? DEN[n][0] : DEN[n][1]}` : `${pre}${k} over ${n}`))
    .replace(/[‹›✓]|\p{Extended_Pictographic}|\uFE0F/gu, ' ')
    .replace(/\$(\d+(?:\.\d+)?)/g, '$1 dollars').replace(/\$/g, ' ')
    .replace(/×/g, ' times ').replace(/÷/g, ' divided by ').replace(/−/g, ' minus ')
    .replace(/(\d)\s*-\s*(\d)/g, '$1 minus $2').replace(/=/g, ' equals ')
    .replace(/_{2,}/g, ' blank ')
    .replace(/\s+/g, ' ').replace(/\s*\.(\s*\.)+/g, '.').trim();
}
