// Ton und Vibration (aus js/app.js ausgelagert, 1.14.0). Töne werden erzeugt, es gibt keine Tondateien.
// Ob Ton und Vibration an sind, fragt das Modul bei der App nach (setupSound).
let settings = () => ({ sound: false, vibrate: false });
export function setupSound(get) { settings = get; }

let actx = null;
export function unlockAudio() {
  if (!settings().sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === "suspended") actx.resume();
  } catch (e) { actx = null; }
}
const audio = () => (settings().sound && actx ? actx : null);
function tone(freq, start, len, vol, type = "triangle", slideTo) {
  const a = audio();
  if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  const t0 = a.currentTime + start;
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + len);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + len + 0.03);
}
function noise(start, len, vol, freq) {
  const a = audio();
  if (!a) return;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  f.Q.value = 0.8;
  const g = a.createGain();
  const t0 = a.currentTime + start;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + len * 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  src.connect(f).connect(g).connect(a.destination);
  src.start(t0);
  src.stop(t0 + len + 0.05);
}
export const tick = () => tone(1500, 0, 0.035, 0.05, "square");
export const sting = () => { tone(660, 0, 0.12, 0.08); tone(990, 0.1, 0.3, 0.08); };
export const whistle = () => { tone(2900, 0, 0.16, 0.05, "sine"); tone(2900, 0.24, 0.55, 0.05, "sine"); };
export const kickSound = () => noise(0, 0.07, 0.25, 320);
export const cheer = () => noise(0, 1.3, 0.14, 1100);
export const groan = () => tone(240, 0, 0.55, 0.06, "sawtooth", 140);
export const champFanfare = () => [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.13, i === 5 ? 0.8 : 0.16, 0.09));
export function buzz(pattern) {
  if (!settings().vibrate || !navigator.vibrate) return;
  try { navigator.vibrate(pattern); } catch (e) { /* egal */ }
}
