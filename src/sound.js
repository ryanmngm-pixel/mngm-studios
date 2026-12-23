/* Wind and ice, made from noise in the browser. Off until the visitor turns it on. */
let audio = null, out = null, noise = null
function start() {
  audio = new AudioContext(); out = audio.createGain(); out.gain.value = 0; out.connect(audio.destination)
  noise = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate)
  const d = noise.getChannelData(0); let last = 0
  for (let i = 0; i < d.length; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 9 }
  for (const [hz, q, level, speed] of [[260, 0.8, 0.5, 0.07], [720, 3.5, 0.10, 0.11]]) {
    const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(), lfo = audio.createOscillator(), depth = audio.createGain()
    s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = q; g.gain.value = level
    lfo.frequency.value = speed; depth.gain.value = hz * 0.35; lfo.connect(depth).connect(f.frequency); lfo.start()
    s.connect(f).connect(g).connect(out); s.start()
  }
}
export function setSound(on) {
  if (on && !audio) start()
  if (!audio) return
  if (on) audio.resume()
  out.gain.setTargetAtTime(on ? 0.5 : 0, audio.currentTime, 0.4)
}
export function play(kind) {
  if (!audio || out.gain.value < 0.01) return
  const t = audio.currentTime
  const ping = (hz, when, length, level) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.setValueAtTime(hz, when); o.frequency.exponentialRampToValueAtTime(hz * 0.93, when + length); g.gain.setValueAtTime(level, when); g.gain.exponentialRampToValueAtTime(0.0001, when + length); o.connect(g).connect(out); o.start(when); o.stop(when + length) }
  if (kind === 'crack') {
    const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain()
    s.buffer = noise; f.type = 'highpass'; f.frequency.value = 900; g.gain.setValueAtTime(2.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28)
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 3, 0.3)
    for (let i = 0; i < 7; i++) ping(1500 + Math.random() * 3200, t + 0.02 + Math.random() * 0.4, 0.25 + Math.random() * 0.5, 0.05)
  } else if (kind === 'ember') { ping(110, t, 1.2, 0.35); ping(165, t, 1.4, 0.18) } else ping(2100 + Math.random() * 900, t, 0.3, 0.06)
}
