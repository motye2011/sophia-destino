/* ==========================================================================
   Banda sonora original generada en tiempo real con Web Audio.
   Piano, cuerdas, viento, latido y reverberación. Sin material con derechos.
   ========================================================================== */
(function () {
  "use strict";

  const MOODS = {
    intro: {
      pad: .55, strings: 0, wind: .55, sub: .5, piano: .55,
      cutoff: 720, gap: 4.6, heart: 1, notes: [1, 2], register: 0,
      label: "intro"
    },
    fate: {
      pad: .7, strings: .08, wind: .7, sub: .55, piano: .7,
      cutoff: 860, gap: 3.9, heart: 1, notes: [1, 2], register: 0,
      label: "fate"
    },
    ch1: {
      pad: .78, strings: .16, wind: .5, sub: .5, piano: .82,
      cutoff: 960, gap: 3.5, heart: .55, notes: [1, 2, 3], register: 0,
      label: "ch1"
    },
    ch2: {
      pad: .9, strings: .32, wind: .38, sub: .52, piano: .94,
      cutoff: 1080, gap: 3.1, heart: .35, notes: [2, 3], register: 0,
      label: "ch2"
    },
    ch3: {
      pad: 1, strings: .48, wind: .3, sub: .55, piano: 1,
      cutoff: 1180, gap: 2.7, heart: .25, notes: [2, 3], register: 0,
      label: "ch3"
    },
    threshold: {
      pad: 1.12, strings: .62, wind: .24, sub: .6, piano: 1.05,
      cutoff: 1320, gap: 2.35, heart: .18, notes: [2, 3], register: 12,
      label: "threshold"
    },
    proposal: {
      pad: 1.18, strings: .72, wind: .2, sub: .62, piano: 1.1,
      cutoff: 1440, gap: 2.1, heart: .42, notes: [2, 3, 4], register: 12,
      label: "proposal"
    },
    yes: {
      pad: 1.3, strings: .9, wind: .18, sub: .66, piano: 1.2,
      cutoff: 1680, gap: 1.45, heart: .5, notes: [3, 4], register: 12,
      major: true, label: "yes"
    },
    no: {
      pad: .62, strings: .18, wind: .3, sub: .42, piano: .6,
      cutoff: 760, gap: 4.8, heart: 0, notes: [1, 2], register: 0,
      label: "no"
    }
  };

  const N = {
    d1: 36.71, d2: 73.42, a2: 110.00, d3: 146.83, f3: 174.61,
    a3: 220.00, bb3: 233.08, c4: 261.63, d4: 293.66, e4: 329.63,
    f4: 349.23, fs4: 369.99, g4: 392.00, a4: 440.00, bb4: 466.16,
    b4: 493.88, c5: 523.25, d5: 587.33, e5: 659.25, f5: 698.46,
    fs5: 739.99, a5: 880.00, d6: 1174.66, a6: 1760.00
  };

  const MINOR_SCALE = [N.d4, N.e4, N.f4, N.g4, N.a4, N.bb4, N.c5, N.d5, N.e5, N.f5];
  const MAJOR_SCALE = [N.d4, N.e4, N.fs4, N.g4, N.a4, N.b4, N.c5, N.d5, N.e5, N.fs5];

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  class SophiaScore {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.compressor = null;
      this.reverb = null;
      this.reverbGain = null;
      this.dryBus = null;
      this.padBus = null;
      this.stringBus = null;
      this.windBus = null;
      this.subBus = null;
      this.pianoBus = null;
      this.heartBus = null;
      this.padOscs = [];
      this.stringOscs = [];
      this.heartTimer = null;
      this.scheduler = null;
      this.nextPhrase = 0;
      this.nextHeart = 0;
      this.scene = "intro";
      this.enabled = false;
      this.muted = true;
      this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      this._lastGesture = 0;
    }

    get supported() {
      return Boolean(window.AudioContext || window.webkitAudioContext);
    }

    async enable() {
      if (!this.supported) return false;
      if (!this.ctx) this._build();
      if (!this.ctx) return false;
      try {
        if (this.ctx.state !== "running") await this.ctx.resume();
      } catch (error) {
        return false;
      }
      this.enabled = true;
      this.muted = false;
      this._startLayers();
      this._setMaster(1);
      this.setMood(this.scene, true);
      this._startScheduler();
      return true;
    }

    disable() {
      if (!this.ctx) {
        this.muted = true;
        return;
      }
      this.muted = true;
      this._setMaster(0);
    }

    async toggle() {
      if (this.enabled && !this.muted) {
        this.disable();
        return false;
      }
      await this.enable();
      return !this.muted;
    }

    _build() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch (error) {
        this.ctx = null;
        return;
      }

      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0;

      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -22;
      this.compressor.knee.value = 24;
      this.compressor.ratio.value = 3;
      this.compressor.attack.value = .01;
      this.compressor.release.value = .35;

      this.master.connect(this.compressor);
      this.compressor.connect(ctx.destination);

      this.reverb = ctx.createConvolver();
      this.reverb.buffer = this._impulse(3.8, 2.6);
      this.reverbGain = ctx.createGain();
      this.reverbGain.gain.value = .42;
      this.reverb.connect(this.reverbGain);
      this.reverbGain.connect(this.master);

      this.dryBus = ctx.createGain();
      this.dryBus.gain.value = .9;
      this.dryBus.connect(this.master);

      this.padBus = ctx.createGain();
      this.padBus.gain.value = 0;
      this._route(this.padBus, .52);

      this.stringBus = ctx.createGain();
      this.stringBus.gain.value = 0;
      this._route(this.stringBus, .56);

      this.windBus = ctx.createGain();
      this.windBus.gain.value = 0;
      this._route(this.windBus, .5);

      this.subBus = ctx.createGain();
      this.subBus.gain.value = 0;
      this._route(this.subBus, .28);

      this.pianoBus = ctx.createGain();
      this.pianoBus.gain.value = 0;
      this._route(this.pianoBus, .48);

      this.heartBus = ctx.createGain();
      this.heartBus.gain.value = 0;
      this._route(this.heartBus, .22);

      this._buildPads();
      this._buildStrings();
      this._buildWind();
    }

    _route(node, wet) {
      node.connect(this.dryBus);
      const send = this.ctx.createGain();
      send.gain.value = wet;
      node.connect(send);
      send.connect(this.reverb);
    }

    _impulse(seconds, decay) {
      const ctx = this.ctx;
      const rate = ctx.sampleRate;
      const length = Math.floor(rate * seconds);
      const impulse = ctx.createBuffer(2, length, rate);
      for (let channel = 0; channel < 2; channel += 1) {
        const data = impulse.getChannelData(channel);
        for (let i = 0; i < length; i += 1) {
          const envelope = Math.pow(1 - i / length, decay);
          data[i] = (Math.random() * 2 - 1) * envelope;
        }
      }
      return impulse;
    }

    _noiseBuffer(seconds) {
      const ctx = this.ctx;
      const rate = ctx.sampleRate;
      const length = Math.floor(rate * seconds);
      const buffer = ctx.createBuffer(1, length, rate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = last * .96 + white * .04;
        data[i] = last * 2.8;
      }
      return buffer;
    }

    _buildPads() {
      const ctx = this.ctx;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 760;
      filter.Q.value = .65;
      filter.connect(this.padBus);

      const notes = [N.d2, N.a2, N.d3, N.f3, N.a3];
      notes.forEach((freq, index) => {
        [-4, 4].forEach((detune, pair) => {
          const osc = ctx.createOscillator();
          osc.type = index < 2 ? "sine" : "triangle";
          osc.frequency.value = freq;
          osc.detune.value = detune + (pair ? 2.5 : -2.5);
          const gain = ctx.createGain();
          gain.gain.value = index < 2 ? .028 : .012;
          osc.connect(gain);
          gain.connect(filter);
          osc.start();
          this.padOscs.push({ osc, gain, base: freq, index });
        });
      });

      const lfo = ctx.createOscillator();
      lfo.frequency.value = .045;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 120;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      this.padFilter = filter;
    }

    _buildStrings() {
      const ctx = this.ctx;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1500;
      filter.Q.value = .4;
      filter.connect(this.stringBus);

      const notes = [N.a3, N.d4, N.f4];
      notes.forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = freq;
        osc.detune.value = rand(-4, 4);
        const gain = ctx.createGain();
        gain.gain.value = .014;
        const tremolo = ctx.createOscillator();
        tremolo.frequency.value = rand(.12, .22);
        const tremoloGain = ctx.createGain();
        tremoloGain.gain.value = .004;
        tremolo.connect(tremoloGain);
        tremoloGain.connect(gain.gain);
        tremolo.start();
        osc.connect(gain);
        gain.connect(filter);
        osc.start();
        this.stringOscs.push({ osc, gain, base: freq, tremolo, tremoloGain });
      });
      this.stringFilter = filter;
    }

    _buildWind() {
      const ctx = this.ctx;
      const source = ctx.createBufferSource();
      source.buffer = this._noiseBuffer(3.2);
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;
      filter.Q.value = .8;
      const gain = ctx.createGain();
      gain.gain.value = .55;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.windBus);
      source.start();

      const lfo = ctx.createOscillator();
      lfo.frequency.value = .07;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 130;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      this.windFilter = filter;
    }

    _startLayers() {
      if (!this.ctx || this._layersStarted) return;
      this._layersStarted = true;

      const ctx = this.ctx;
      const sub = ctx.createOscillator();
      sub.type = "sine";
      sub.frequency.value = N.d1;
      const subGain = ctx.createGain();
      subGain.gain.value = .04;
      sub.connect(subGain);
      subGain.connect(this.subBus);
      sub.start();

      const ghost = ctx.createOscillator();
      ghost.type = "sine";
      ghost.frequency.value = N.a5;
      const ghostGain = ctx.createGain();
      ghostGain.gain.value = .0025;
      ghost.connect(ghostGain);
      ghostGain.connect(this.reverb);
      ghost.start();

      this.heartTimer = setInterval(() => this._tickHeart(), 900);
    }

    _setMaster(value) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const target = value * .62;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(this.master.gain.value, now);
      this.master.gain.linearRampToValueAtTime(target, now + (value ? 1.8 : .7));
    }

    setMood(name, immediate = false) {
      this.scene = name;
      const mood = MOODS[name] || MOODS.intro;
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const time = immediate ? .4 : 2.4;

      this._ramp(this.padBus.gain, mood.pad, time);
      this._ramp(this.stringBus.gain, mood.strings, time);
      this._ramp(this.windBus.gain, mood.wind, time);
      this._ramp(this.subBus.gain, mood.sub, time);
      this._ramp(this.pianoBus.gain, mood.piano, time);
      this._ramp(this.heartBus.gain, mood.heart, time);
      this._ramp(this.padFilter.frequency, mood.cutoff, time);
      this._ramp(this.stringFilter.frequency, mood.cutoff * 1.4, time);

      const major = Boolean(mood.major);
      const padTargets = major
        ? [N.d2, N.a2, N.d3, N.fs4 / 2, N.a3]
        : [N.d2, N.a2, N.d3, N.f3, N.a3];
      this.padOscs.forEach((entry) => {
        if (major && entry.index === 3) {
          this._ramp(entry.osc.frequency, padTargets[3], time * 1.4);
        } else {
          this._ramp(entry.osc.frequency, padTargets[entry.index], time * 1.4);
        }
      });

      const stringTargets = major ? [N.a3, N.d4, N.fs4] : [N.a3, N.d4, N.f4];
      this.stringOscs.forEach((entry, index) => {
        this._ramp(entry.osc.frequency, stringTargets[index] || N.a3, time * 1.4);
      });

      const ctx = this.ctx;
      this._ramp(this.reverbGain.gain, name === "yes" ? .58 : .42, time);
      if (name === "yes") {
        this._shimmerBurst();
      }
      if (name === "proposal") {
        this._chime(time);
      }
      if (name === "threshold") {
        this._chime(time * 1.2);
      }
      void ctx;
    }

    _ramp(param, value, time) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      param.linearRampToValueAtTime(value, now + time);
    }

    _startScheduler() {
      if (this.scheduler) return;
      this.nextPhrase = this.ctx.currentTime + 1.1;
      this.scheduler = setInterval(() => this._tick(), 250);
    }

    _tick() {
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;
      if (now >= this.nextPhrase) {
        const mood = MOODS[this.scene] || MOODS.intro;
        if (Math.random() < .94) this._phrase(mood);
        const variance = this.reduced ? .4 : 1;
        this.nextPhrase = now + mood.gap * rand(.82, 1.18) * variance;
      }
    }

    _phrase(mood) {
      const scale = mood.major ? MAJOR_SCALE : MINOR_SCALE;
      const count = Math.random() < .55 ? 2 : 3;
      const start = Math.floor(rand(0, 4));
      const base = this.ctx.currentTime + .05;
      let offset = 0;
      for (let i = 0; i < count; i += 1) {
        const index = clamp(start + Math.floor(rand(0, 4)), 0, scale.length - 1);
        const octave = Math.random() < (this.scene === "proposal" || this.scene === "yes" ? .4 : .16) ? 2 : 1;
        const freq = scale[index] * octave;
        const velocity = rand(.06, .13) * (i === 0 ? 1.12 : .86);
        this._note(freq, base + offset, rand(1.6, 3.6), velocity, rand(-.35, .35));
        offset += rand(.16, .42);
      }
      if (mood.register && Math.random() < .3) {
        this._note(scale[Math.floor(rand(4, 9))] * 2, base + rand(.4, 1.1), rand(2.5, 4.2), .035, rand(-.4, .4));
      }
    }

    _note(freq, time, duration, velocity, pan = 0) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const gain = ctx.createGain();
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = clamp(1800 + freq * 2.4, 1600, 5600);
      filter.Q.value = .5;

      const fundamental = ctx.createOscillator();
      fundamental.type = "sine";
      fundamental.frequency.value = freq;

      const overtone = ctx.createOscillator();
      overtone.type = "sine";
      overtone.frequency.value = freq * 2.002;

      const third = ctx.createOscillator();
      third.type = "sine";
      third.frequency.value = freq * 3.004;

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.value = .18;
      const thirdGain = ctx.createGain();
      thirdGain.gain.value = .05;

      fundamental.connect(filter);
      overtone.connect(overtoneGain);
      overtoneGain.connect(filter);
      third.connect(thirdGain);
      thirdGain.connect(filter);
      filter.connect(gain);

      if (panner) {
        panner.pan.value = clamp(pan, -1, 1);
        gain.connect(panner);
        panner.connect(this.pianoBus);
        panner.connect(this.reverb);
      } else {
        gain.connect(this.pianoBus);
        gain.connect(this.reverb);
      }

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(velocity, time + .012);
      gain.gain.exponentialRampToValueAtTime(.0001, time + duration);

      const stop = time + duration + .1;
      [fundamental, overtone, third].forEach((osc) => {
        osc.start(time);
        osc.stop(stop);
      });
    }

    _tickHeart() {
      if (!this.ctx || !this.enabled || this.muted) return;
      const mood = MOODS[this.scene] || MOODS.intro;
      if (!mood.heart || mood.heart < .18) return;
      const now = this.ctx.currentTime;
      if (now < this.nextHeart) return;
      const interval = this.reduced ? 3.4 : rand(2.3, 3.1);
      this.nextHeart = now + interval;

      this._thump(now + .02, .05 * mood.heart);
      this._thump(now + .27, .032 * mood.heart);
    }

    _thump(time, velocity) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(64, time);
      osc.frequency.exponentialRampToValueAtTime(38, time + .22);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(.0001, time);
      gain.gain.linearRampToValueAtTime(velocity, time + .018);
      gain.gain.exponentialRampToValueAtTime(.0001, time + .28);
      osc.connect(gain);
      gain.connect(this.heartBus);
      osc.start(time);
      osc.stop(time + .32);
    }

    _chime(delay = 0) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const notes = [N.d5, N.a5, N.d6];
      notes.forEach((freq, i) => {
        this._note(freq, now + i * .18, 2.4, .028, i % 2 ? .2 : -.2);
      });
    }

    _shimmerBurst() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [N.d5, N.e5, N.fs5, N.a5, N.d6].forEach((freq, i) => {
        this._note(freq, now + i * .09, 3.2, .032, (i / 4 - .5) * .7);
      });
    }

    touch() {
      if (!this.ctx || !this.enabled || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const boom = ctx.createOscillator();
      boom.type = "sine";
      boom.frequency.setValueAtTime(92, now);
      boom.frequency.exponentialRampToValueAtTime(33, now + 1.1);
      const boomGain = ctx.createGain();
      boomGain.gain.setValueAtTime(.0001, now);
      boomGain.gain.linearRampToValueAtTime(.12, now + .03);
      boomGain.gain.exponentialRampToValueAtTime(.0001, now + 1.25);
      boom.connect(boomGain);
      boomGain.connect(this.master);
      boom.start(now);
      boom.stop(now + 1.3);

      [N.d5, N.f5, N.a5, N.d6, N.a6].forEach((freq, i) => {
        this._note(freq, now + .08 + i * .1, 3.4, .045, rand(-.5, .5));
      });
      this._chime(.35);
    }

    celebration() {
      if (!this.ctx || !this.enabled || this.muted) return;
      const now = this.ctx.currentTime;
      const run = [N.d5, N.fs5, N.a5, N.d6, N.fs5 * 2, N.a5 * 2];
      run.forEach((freq, i) => {
        this._note(freq, now + i * .11, 3.6, .05, rand(-.5, .5));
      });
      this._chime(.8);
    }

    farewell() {
      if (!this.ctx || !this.enabled || this.muted) return;
      const now = this.ctx.currentTime;
      [N.d4, N.a3, N.f4].forEach((freq, i) => {
        this._note(freq, now + i * .55, 5.5, .045, rand(-.2, .2));
      });
    }

    uiTick(high = false) {
      if (!this.ctx || !this.enabled || this.muted) return;
      this._note(high ? N.a5 : N.d5, this.ctx.currentTime + .01, .9, .018, .1);
    }

    suspendForVisibility() {
      if (!this.ctx) return;
      if (document.hidden) {
        this.ctx.suspend().catch(() => {});
      } else if (this.enabled && !this.muted) {
        this.ctx.resume().catch(() => {});
      }
    }

    setReduced(reduced) {
      this.reduced = Boolean(reduced);
    }
  }

  window.SophiaScore = SophiaScore;
})();
