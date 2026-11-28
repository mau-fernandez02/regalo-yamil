// 8-Bit Chiptune Synthesizer (Hogwarts Magic + Rock) using Web Audio API
(() => {
  window.YamiGame = window.YamiGame || {};

const NOTE_FREQ = {
  R: 0,
  G2: 98.0,
  A2: 110.0,
  B2: 123.47,
  C3: 130.81,
  D3: 146.83,
  "D#3": 155.56,
  E3: 164.81,
  F3: 174.61,
  "F#3": 185.0,
  G3: 196.0,
  "G#3": 207.65,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  "D#4": 311.13,
  E4: 329.63,
  F4: 349.23,
  "F#4": 369.99,
  G4: 392.0,
  "G#4": 415.3,
  A4: 440.0,
  "A#4": 466.16,
  B4: 493.88,
  C5: 523.25,
  "C#5": 554.37,
  D5: 587.33,
  "D#5": 622.25,
  E5: 659.25,
  F5: 698.46,
  "F#5": 739.99,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77
};

const TRACKS = [
  {
    id: "hogwarts-waltz",
    name: "Castillo Encantado (8-Bit)",
    stepMs: 210,
    leadWave: "triangle",
    bassWave: "square",
    // Original mystical 6/8 castle waltz with enchanted celesta feel
    lead: [
      "B4", "E5", "G5", "F#5", "E5", "B5",
      "A5", "R", "F#5", "E5", "G5", "F#5",
      "D#5", "F5", "B4", "R", "B4", "E5",
      "G5", "F#5", "E5", "B5", "D5", "C#5",
      "C5", "A4", "C5", "E5", "D#5", "B4",
      "G4", "F#4", "E4", "R", "E4", "G4"
    ],
    bass: [
      "E3", "B3", "E4", "E3", "B3", "E4",
      "C3", "G3", "C4", "A2", "E3", "A3",
      "B2", "F#3", "B3", "B2", "F#3", "B3",
      "E3", "B3", "E4", "G3", "D4", "G4",
      "A2", "E3", "A3", "B2", "F#3", "B3",
      "E3", "B3", "E3", "E3", "R", "R"
    ],
    drums: [
      1, 0, 2, 0, 0, 2,
      1, 0, 2, 1, 0, 2,
      1, 0, 2, 0, 0, 2,
      1, 0, 2, 1, 0, 2,
      1, 0, 2, 1, 0, 2,
      1, 0, 2, 1, 0, 0
    ]
  },
  {
    id: "rock-hall",
    name: "Riff del Gran Salón (Rock 8-Bit)",
    stepMs: 145,
    leadWave: "sawtooth",
    bassWave: "square",
    // Energetic heroic power-metal / rock 8-bit anthem in E minor
    lead: [
      "E5", "R", "E5", "F#5", "G5", "R", "F#5", "D5",
      "E5", "R", "B4", "R", "C5", "D5", "B4", "R",
      "E5", "R", "G5", "A5", "B5", "R", "A5", "G5",
      "F#5", "G5", "F#5", "D5", "E5", "R", "R", "R",
      "C5", "D5", "E5", "C5", "D5", "E5", "F#5", "D5",
      "E5", "F#5", "G5", "E5", "B5", "A5", "G5", "F#5"
    ],
    bass: [
      "E3", "E3", "E3", "E3", "E3", "E3", "D3", "D3",
      "E3", "E3", "E3", "E3", "C3", "D3", "B2", "B2",
      "E3", "E3", "E3", "E3", "G3", "G3", "G3", "G3",
      "D3", "D3", "D3", "D3", "E3", "E3", "B2", "D3",
      "C3", "C3", "C3", "C3", "D3", "D3", "D3", "D3",
      "E3", "E3", "E3", "E3", "B2", "B2", "B2", "B2"
    ],
    drums: [
      1, 2, 3, 2, 1, 2, 3, 2,
      1, 2, 3, 2, 1, 3, 1, 2,
      1, 2, 3, 2, 1, 2, 3, 2,
      1, 2, 3, 2, 1, 1, 3, 2,
      1, 2, 3, 2, 1, 2, 3, 2,
      1, 2, 3, 2, 1, 3, 1, 3
    ]
  }
];

class ChiptuneEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.isPlaying = false;
    this.trackIndex = 0;
    this.step = 0;
    this.timer = null;
    this.volume = 0.32;
    this.noiseBuffer = null;
    this.onTrackChange = null;
  }

  ensureContext() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;

        // Subtle lowpass for warm nostalgic retro sound
        this.filter = this.ctx.createBiquadFilter();
        this.filter.type = "lowpass";
        this.filter.frequency.value = 4200;

        this.master.connect(this.filter);
        this.filter.connect(this.ctx.destination);
        this.noiseBuffer = this._createNoiseBuffer();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  _createNoiseBuffer() {
    const bufferSize = this.ctx.sampleRate * 0.25;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  getTrack() {
    return TRACKS[this.trackIndex];
  }

  start() {
    this.ensureContext();
    if (this.isPlaying) return;
    this.isPlaying = true;
    this._scheduleLoop();
  }

  stop() {
    this.isPlaying = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  toggle() {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
    return this.isPlaying;
  }

  nextTrack() {
    this.trackIndex = (this.trackIndex + 1) % TRACKS.length;
    this.step = 0;
    if (this.isPlaying) {
      this.stop();
      this.start();
    }
    if (this.onTrackChange) this.onTrackChange(this.getTrack());
    return this.getTrack();
  }

  _scheduleLoop() {
    const track = this.getTrack();
    if (this.timer) clearInterval(this.timer);
    this._tick();
    this.timer = setInterval(() => this._tick(), track.stepMs);
  }

  _tick() {
    if (!this.isPlaying || !this.ctx) return;
    const track = this.getTrack();
    const idx = this.step % track.lead.length;
    const dur = track.stepMs / 1000;

    const leadNote = track.lead[idx];
    const bassNote = track.bass[idx];
    const drum = track.drums[idx];

    if (leadNote && NOTE_FREQ[leadNote]) {
      this._playTone(NOTE_FREQ[leadNote], track.leadWave, dur * 0.9, 0.16);
    }
    if (bassNote && NOTE_FREQ[bassNote]) {
      this._playTone(NOTE_FREQ[bassNote], track.bassWave, dur * 0.78, 0.09);
    }
    if (drum === 1) this._playKick();
    if (drum === 2) this._playHat();
    if (drum === 3) this._playSnare();

    this.step++;
  }

  _playTone(freq, type, duration, gainPeak = 0.18, startOffset = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + startOffset;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _playKick() {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  _playSnare() {
    if (!this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1800;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 0.1);
  }

  _playHat() {
    if (!this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 5000;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 0.04);
  }

  // --- Sound Effects ---
  playSfx(name) {
    this.ensureContext();
    switch (name) {
      case "click":
        this._playTone(587.33, "square", 0.06, 0.12);
        break;
      case "collect":
        this._playTone(659.25, "square", 0.08, 0.16, 0);
        this._playTone(987.77, "square", 0.12, 0.16, 0.06);
        break;
      case "chord":
        this._playTone(329.63, "sawtooth", 0.18, 0.14, 0);
        this._playTone(493.88, "sawtooth", 0.18, 0.12, 0.01);
        this._playTone(659.25, "triangle", 0.22, 0.15, 0.02);
        break;
      case "hit":
        this._playTone(150, "sawtooth", 0.14, 0.2, 0);
        this._playTone(110, "sawtooth", 0.18, 0.18, 0.07);
        break;
      case "flip":
        this._playTone(440, "triangle", 0.06, 0.14, 0);
        break;
      case "match":
        this._playTone(523.25, "triangle", 0.1, 0.18, 0);
        this._playTone(659.25, "triangle", 0.1, 0.18, 0.07);
        this._playTone(783.99, "triangle", 0.16, 0.2, 0.14);
        break;
      case "unlock":
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this._playTone(f, "square", 0.16, 0.18, i * 0.08);
        });
        break;
      case "victory":
        [
          [523.25, 0],
          [659.25, 0.1],
          [783.99, 0.2],
          [1046.5, 0.3],
          [783.99, 0.44],
          [1046.5, 0.56]
        ].forEach(([f, t]) => {
          this._playTone(f, "square", 0.22, 0.2, t);
        });
        break;
    }
  }
}

window.YamiGame.audio = new ChiptuneEngine();
})();
