/* ==========================================================================
   Atmósfera: polvo dorado, pétalos, chispas y estallidos de luz.
   Canvas 2D con sprites pre-renderizados para mantener 60 fps en móvil.
   ========================================================================== */
(function () {
  "use strict";

  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[(Math.random() * list.length) | 0];

  const MODES = {
    intro: {
      dust: 42, petalMax: 0, spawn: 0, dustColors: ["gold", "soft"],
      wind: 4, rise: -4, petalColors: []
    },
    fate: {
      dust: 74, petalMax: 0, spawn: 0, dustColors: ["silver", "white", "soft"],
      wind: 7, rise: -8, petalColors: []
    },
    ch1: {
      dust: 58, petalMax: 20, spawn: .55, dustColors: ["gold", "crimson", "soft"],
      wind: 8, rise: -3, petalColors: ["wine", "crimson", "velvet"]
    },
    ch2: {
      dust: 92, petalMax: 34, spawn: 1.05, dustColors: ["gold", "soft", "crimson"],
      wind: 12, rise: -5, petalColors: ["wine", "crimson", "velvet", "dark"]
    },
    ch3: {
      dust: 46, petalMax: 14, spawn: .35, dustColors: ["gold", "crimson", "soft"],
      wind: 7, rise: -2, petalColors: ["wine", "dark", "crimson"]
    },
    threshold: {
      dust: 100, petalMax: 10, spawn: .22, dustColors: ["gold", "white", "soft"],
      wind: 3, rise: -10, petalColors: ["wine", "crimson"]
    },
    proposal: {
      dust: 68, petalMax: 12, spawn: .24, dustColors: ["gold", "soft", "white"],
      wind: 5, rise: -3, petalColors: ["wine", "crimson"]
    },
    yes: {
      dust: 145, petalMax: 82, spawn: 6.2, dustColors: ["gold", "soft", "white", "crimson"],
      wind: 18, rise: -16, petalColors: ["wine", "crimson", "velvet", "dark", "soft"]
    },
    no: {
      dust: 28, petalMax: 7, spawn: .12, dustColors: ["crimson", "soft"],
      wind: 3, rise: 2, petalColors: ["dark", "wine"]
    }
  };

  const COLORS = {
    gold: "rgba(230, 204, 160, 1)",
    soft: "rgba(201, 168, 106, 1)",
    silver: "rgba(188, 214, 255, 1)",
    white: "rgba(255, 247, 232, 1)",
    crimson: "rgba(181, 37, 61, 1)"
  };

  class Atmosphere {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { alpha: true });
      this.mode = "intro";
      this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.dust = [];
      this.petals = [];
      this.bursts = [];
      this.running = false;
      this.raf = 0;
      this.last = 0;
      this.time = 0;
      this.spawnAcc = 0;
      this.stormUntil = 0;
      this.w = 0;
      this.h = 0;
      this.dpr = 1;
      this.mobile = window.innerWidth < 700;

      this.glowSprites = {};
      this.petalSprites = [];
      this._makeSprites();

      this.resize = this.resize.bind(this);
      this.frame = this.frame.bind(this);
      window.addEventListener("resize", this.resize, { passive: true });
      window.addEventListener("orientationchange", this.resize, { passive: true });

      this.resize();
    }

    _makeGlow(color, size = 48) {
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const x = c.getContext("2d");
      const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, color);
      g.addColorStop(.16, color.replace(/,\s*1\)$/, ", .65)"));
      g.addColorStop(.42, color.replace(/,\s*1\)$/, ", .14)"));
      g.addColorStop(1, color.replace(/,\s*1\)$/, ", 0)"));
      x.fillStyle = g;
      x.fillRect(0, 0, size, size);
      return c;
    }

    _makePetal(colors) {
      const size = 96;
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const x = c.getContext("2d");
      x.translate(size / 2, size / 2);

      const g = x.createLinearGradient(-22, -30, 24, 30);
      g.addColorStop(0, colors[0]);
      g.addColorStop(.48, colors[1]);
      g.addColorStop(1, colors[2]);

      x.beginPath();
      x.moveTo(0, -28);
      x.bezierCurveTo(24, -24, 30, -2, 18, 21);
      x.bezierCurveTo(11, 34, -2, 33, -9, 22);
      x.bezierCurveTo(-25, -1, -19, -25, 0, -28);
      x.closePath();
      x.fillStyle = g;
      x.shadowColor = colors[1];
      x.shadowBlur = 14;
      x.fill();
      x.shadowBlur = 0;

      x.beginPath();
      x.moveTo(0, -24);
      x.bezierCurveTo(8, -12, 9, 4, 2, 22);
      x.strokeStyle = "rgba(20, 0, 5, .28)";
      x.lineWidth = 1.2;
      x.stroke();

      x.beginPath();
      x.moveTo(-2, -12);
      x.bezierCurveTo(-12, -4, -15, 7, -10, 17);
      x.strokeStyle = "rgba(255, 220, 210, .13)";
      x.lineWidth = .8;
      x.stroke();

      const highlight = x.createRadialGradient(-8, -14, 0, -8, -14, 22);
      highlight.addColorStop(0, "rgba(255, 230, 215, .2)");
      highlight.addColorStop(1, "rgba(255, 230, 215, 0)");
      x.fillStyle = highlight;
      x.beginPath();
      x.ellipse(-4, -8, 18, 22, -.4, 0, TAU);
      x.fill();

      return c;
    }

    _makeSprites() {
      Object.keys(COLORS).forEach((key) => {
        this.glowSprites[key] = this._makeGlow(COLORS[key]);
      });
      const palettes = {
        wine: ["#5d0c1b", "#390610", "#1b0208"],
        crimson: ["#a51b33", "#6c0d1e", "#31040d"],
        velvet: ["#c02b46", "#7a1025", "#360510"],
        dark: ["#3e0712", "#25040b", "#120105"],
        soft: ["#8f2238", "#5a0c1c", "#28050d"]
      };
      Object.keys(palettes).forEach((key) => {
        for (let i = 0; i < 3; i += 1) {
          this.petalSprites.push({ key, sprite: this._makePetal(palettes[key]) });
        }
      });
    }

    resize() {
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.mobile = this.w < 700;
      this.dpr = Math.min(window.devicePixelRatio || 1, this.mobile ? 1.5 : 1.85);
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
      this.canvas.style.width = `${this.w}px`;
      this.canvas.style.height = `${this.h}px`;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this._reseed();
    }

    setReduced(reduced) {
      this.reduced = Boolean(reduced);
      this._reseed();
    }

    setMode(mode) {
      this.mode = mode;
      this.stormUntil = mode === "yes" ? performance.now() + 13000 : 0;
      this._reseed();
      this.start();
    }

    _counts() {
      const cfg = MODES[this.mode] || MODES.intro;
      const factor = this.reduced ? .32 : 1;
      return {
        dust: Math.round(cfg.dust * factor),
        petals: Math.round(cfg.petalMax * factor)
      };
    }

    _reseed() {
      const { dust, petals } = this._counts();
      while (this.dust.length < dust) this.dust.push(this._newDust(true));
      if (this.dust.length > dust) this.dust.length = dust;
      while (this.petals.length < petals) this.petals.push(this._newPetal(true));
      if (this.petals.length > petals) this.petals.length = petals;
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }

    stop() {
      this.running = false;
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }

    _newDust(initial) {
      const cfg = MODES[this.mode] || MODES.intro;
      const angel = rand(0, TAU);
      const radius = rand(0, Math.max(this.w, this.h) * .65);
      const cx = this.w * .5;
      const cy = this.mode === "fate" ? this.h * .57 : this.h * .5;
      return {
        x: initial ? rand(0, this.w) : cx + Math.cos(angel) * radius,
        y: initial ? rand(0, this.h) : cy + Math.sin(angel) * radius,
        vx: rand(-cfg.wind, cfg.wind),
        vy: rand(cfg.rise - 3, cfg.rise + 5),
        size: rand(.6, 2.2),
        alpha: rand(.24, .82),
        phase: rand(0, TAU),
        speed: rand(.5, 1.7),
        color: pick(cfg.dustColors),
        star: Math.random() < .08
      };
    }

    _newPetal(initial) {
      const cfg = MODES[this.mode] || MODES.intro;
      const palette = cfg.petalColors.length ? cfg.petalColors : ["wine"];
      const key = pick(palette);
      const sprites = this.petalSprites.filter((item) => item.key === key);
      const sprite = (sprites.length ? pick(sprites) : pick(this.petalSprites)).sprite;
      const size = rand(11, 28) * (this.mobile ? .85 : 1);
      return {
        x: rand(-30, this.w + 30),
        y: initial ? rand(-this.h * .2, this.h) : rand(-80, -20),
        vx: rand(-9, 9),
        vy: rand(15, 38) * (this.reduced ? .5 : 1),
        size,
        rotation: rand(0, TAU),
        spin: rand(-.5, .5),
        sway: rand(4, 16),
        swayPhase: rand(0, TAU),
        alpha: rand(.35, .82),
        sprite
      };
    }

    burst(x, y, strong = false) {
      const count = this.reduced ? 40 : strong ? 190 : 120;
      for (let i = 0; i < count; i += 1) {
        const angle = rand(0, TAU);
        const speed = rand(35, strong ? 300 : 210);
        const life = rand(.8, strong ? 2.4 : 1.7);
        this.bursts.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: rand(1, 3.8),
          life,
          maxLife: life,
          color: pick(["silver", "white", "gold", "soft"]),
          drag: rand(.86, .95)
        });
      }
      if (!this.reduced) {
        for (let i = 0; i < (strong ? 26 : 14); i += 1) {
          const petal = this._newPetal(false);
          petal.x = x + rand(-20, 20);
          petal.y = y + rand(-20, 20);
          petal.vx = rand(-130, 130);
          petal.vy = rand(-160, -30);
          petal.size *= .85;
          this.petals.push(petal);
        }
        const max = this._counts().petals + 24;
        if (this.petals.length > max) this.petals.splice(0, this.petals.length - max);
      }
    }

    celebration() {
      this.setMode("yes");
      this.stormUntil = performance.now() + 14000;
    }

    calm() {
      this.setMode("no");
    }

    frame(now) {
      if (!this.running) return;
      this.raf = requestAnimationFrame(this.frame);
      if (document.hidden) {
        this.last = now;
        return;
      }
      const dt = Math.min((now - this.last) / 1000, .05);
      this.last = now;
      this.time += dt;
      this._update(dt);
      this._draw();
    }

    _update(dt) {
      const cfg = MODES[this.mode] || MODES.intro;
      const cx = this.w * .5;
      const cy = this.mode === "fate" ? this.h * .57 : this.h * .5;
      const storming = now => performance.now() < this.stormUntil;
      const spawnRate = cfg.spawn * (this.reduced ? .35 : 1) * (this.mode === "yes" && storming() ? 2.6 : 1);

      this.spawnAcc += dt * spawnRate;
      const { petals: maxPetals } = this._counts();
      const cap = maxPetals + (this.mode === "yes" ? 60 : 20);
      while (this.spawnAcc >= 1) {
        this.spawnAcc -= 1;
        if (this.petals.length < cap) this.petals.push(this._newPetal(false));
      }

      for (let i = this.dust.length - 1; i >= 0; i -= 1) {
        const p = this.dust[i];
        if (this.mode === "threshold") {
          const dx = cx - p.x;
          const dy = cy - p.y;
          p.vx += dx * .0009;
          p.vy += dy * .0009;
          p.vx *= .994;
          p.vy *= .994;
          if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
            this.dust[i] = this._newDust(false);
            continue;
          }
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x < -40) p.x = this.w + 30;
        if (p.x > this.w + 40) p.x = -30;
        if (p.y < -50) p.y = this.h + 30;
        if (p.y > this.h + 50) p.y = -30;
      }

      for (let i = this.petals.length - 1; i >= 0; i -= 1) {
        const p = this.petals[i];
        p.x += (p.vx + Math.sin(this.time * .7 + p.swayPhase) * p.sway) * dt;
        p.y += p.vy * dt;
        p.rotation += p.spin * dt;
        if (p.y > this.h + 70) {
          if (this.mode === "yes" || this.petals.length <= maxPetals) {
            this.petals[i] = this._newPetal(false);
          } else {
            this.petals.splice(i, 1);
          }
        } else if (p.x < -80) {
          p.x = this.w + 50;
        } else if (p.x > this.w + 80) {
          p.x = -50;
        }
      }

      for (let i = this.bursts.length - 1; i >= 0; i -= 1) {
        const b = this.bursts[i];
        b.life -= dt;
        if (b.life <= 0) {
          this.bursts.splice(i, 1);
          continue;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= b.drag;
        b.vy = b.vy * b.drag + 26 * dt;
      }
    }

    _draw() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.w, this.h);

      // Polvo luminoso
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < this.dust.length; i += 1) {
        const p = this.dust[i];
        const twinkle = .45 + .55 * Math.abs(Math.sin(this.time * p.speed + p.phase));
        const alpha = p.alpha * twinkle;
        const sprite = this.glowSprites[p.color] || this.glowSprites.gold;
        const size = p.size * (p.star ? 7 : 4.2) * (1 + twinkle * .35);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, p.x - size / 2, p.y - size / 2, size, size);
        if (p.star) {
          ctx.globalAlpha = alpha * .8;
          ctx.fillStyle = COLORS[p.color] || COLORS.gold;
          ctx.fillRect(p.x - .7, p.y - .7, 1.4, 1.4);
        }
      }

      // Estallidos
      for (let i = 0; i < this.bursts.length; i += 1) {
        const b = this.bursts[i];
        const life = b.life / b.maxLife;
        const sprite = this.glowSprites[b.color] || this.glowSprites.white;
        const size = b.size * 9 * (0.4 + life);
        ctx.globalAlpha = life * .9;
        ctx.drawImage(sprite, b.x - size / 2, b.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      // Pétalos
      for (let i = 0; i < this.petals.length; i += 1) {
        const p = this.petals[i];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = p.alpha;
        const w = p.size;
        const h = p.size * 1.18;
        ctx.drawImage(p.sprite, -w / 2, -h / 2, w, h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
  }

  window.Atmosphere = Atmosphere;
})();
