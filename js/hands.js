/* ==========================================================================
   Las manos: dos mitades de una misma fotografía se acercan, cubiertas por
   un mapa de partículas plateadas extraído de la propia imagen.
   ========================================================================== */
(function () {
  "use strict";

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 2.35);

  class HandsScene {
    constructor(options) {
      this.stage = options.stage;
      this.canvas = options.canvas;
      this.leftLayer = options.left;
      this.rightLayer = options.right;
      this.core = options.core;
      this.onTouch = options.onTouch || (() => {});
      this.onAlmost = options.onAlmost || (() => {});
      this.data = window.SOPHIA_HANDS || null;

      this.ctx = this.canvas.getContext("2d");
      this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.dpr = 1;
      this.w = 0;
      this.h = 0;
      this.displayW = 0;
      this.displayH = 0;
      this.offsetX = 0;
      this.offsetY = 0;
      this.leftOffset = 0;
      this.rightOffset = 0;
      this.running = false;
      this.raf = 0;
      this.startedAt = 0;
      this.touched = false;
      this.almost = false;
      this.touchTimer = 0;
      this.rafStop = 0;
      this.visibleTimer = 0;

      this._frame = this._frame.bind(this);
      this._resize = this._resize.bind(this);
      window.addEventListener("resize", this._resize, { passive: true });
      window.addEventListener("orientationchange", this._resize, { passive: true });
      this._resize();
    }

    setReduced(reduced) {
      this.reduced = Boolean(reduced);
    }

    _resize() {
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, this.w < 700 ? 1.5 : 1.85);
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
      this.canvas.style.width = `${this.w}px`;
      this.canvas.style.height = `${this.h}px`;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      const aspect = (this.data && this.data.aspect) || 4 / 3;
      if (this.w / this.h > aspect) {
        this.displayW = this.w;
        this.displayH = this.w / aspect;
      } else {
        this.displayH = this.h;
        this.displayW = this.h * aspect;
      }
      this.offsetX = (this.w - this.displayW) / 2;
      this.offsetY = (this.h - this.displayH) / 2;
    }

    start() {
      this.stop();
      this.running = true;
      this.touched = false;
      this.almost = false;
      this.rafStop = 0;
      this.startedAt = performance.now();
      this.stage.classList.add("is-on");

      // Las capas de la fotografía se materializan con calma.
      this.visibleTimer = window.setTimeout(() => {
        this.leftLayer.classList.add("is-visible");
        this.rightLayer.classList.add("is-visible");
      }, this.reduced ? 80 : 280);

      const touchAt = this.reduced ? 7800 : 9800;
      this.touchTimer = window.setTimeout(() => this._touch(), touchAt);

      this.canvas.style.opacity = "1";
      this.raf = requestAnimationFrame(this._frame);
    }

    stop() {
      this.running = false;
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      clearTimeout(this.touchTimer);
      clearTimeout(this.visibleTimer);
      this.stage.classList.remove("is-on");
      this.leftLayer.classList.remove("is-visible");
      this.rightLayer.classList.remove("is-visible");
      this.ctx.clearRect(0, 0, this.w, this.h);
      if (this.core) {
        this.core.style.opacity = "0";
      }
    }

    _touch() {
      if (this.touched) return;
      this.touched = true;
      this.touchedAt = performance.now();
      this.onTouch();
    }

    _timeline(elapsed) {
      if (this.reduced) {
        return { eased: 1, glow: .55, fade: 1 };
      }
      const approach = clamp((elapsed - 1250) / 8000, 0, 1);
      const eased = easeOut(approach);
      const fade = clamp(elapsed / 2400, 0, 1);
      const glow = .08 + eased * .95;
      return { eased, glow, fade };
    }

    _frame(now) {
      if (!this.running) return;
      this.raf = requestAnimationFrame(this._frame);
      if (document.hidden) return;

      const elapsed = now - this.startedAt;
      const { eased, glow, fade } = this._timeline(elapsed);

      const startOffset = this.displayW * .062;
      const endOffset = this.displayW * .0105;
      this.leftOffset = this.reduced ? endOffset : lerp(-startOffset, endOffset, eased);
      const rightOffset = this.reduced ? -endOffset : lerp(startOffset, -endOffset, eased);

      const bob = Math.sin(now * .00055) * (this.reduced ? 0 : 2.2);
      this.leftLayer.style.transform = `translate3d(${this.leftOffset.toFixed(2)}px, ${bob.toFixed(2)}px, 0)`;
      this.rightLayer.style.transform = `translate3d(${rightOffset.toFixed(2)}px, ${(-bob).toFixed(2)}px, 0)`;

      if (this.core) {
        const coreScale = .8 + eased * .55;
        this.core.style.opacity = (glow * (1 - clamp((elapsed - 9300) / 900, 0, 1))).toFixed(3);
        this.core.style.transform = `translate(-50%, -50%) scale(${coreScale.toFixed(3)})`;
      }

      // Un pequeño acorde visual antes de tocarse.
      if (!this.almost && elapsed > (this.reduced ? 5200 : 8250)) {
        this.almost = true;
        this.onAlmost();
      }

      this._draw(elapsed, glow, fade);
    }

    _draw(elapsed, glow, fade) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.w, this.h);
      if (!this.data) return;

      const now = performance.now();
      const time = now * .001;
      const cx = this.w * .5;
      const cy = this.offsetY + this.displayH * .505;

      ctx.globalCompositeOperation = "lighter";

      const reveal = clamp(elapsed / 1600, 0, 1);
      const bright = reveal * (1 - clamp((elapsed - 9550) / 650, 0, 1));
      if (bright <= .01) {
        this._drawTouchFlash(ctx, elapsed, cx, cy);
        return;
      }

      const drawSide = (flat, sideOffset, side) => {
        const baseAlpha = .34 * bright;
        ctx.fillStyle = "rgba(198, 223, 255, 1)";
        ctx.globalAlpha = baseAlpha;
        for (let i = 0; i < flat.length; i += 3) {
          const nx = flat[i] / 1000;
          const ny = flat[i + 1] / 1000;
          const b = flat[i + 2] / 255;
          const x = this.offsetX + nx * this.displayW + sideOffset;
          const y = this.offsetY + ny * this.displayH;
          if (x < -10 || x > this.w + 10 || y < -10 || y > this.h + 10) continue;
          const size = .55 + b * 1.35;
          ctx.fillRect(x, y, size, size);
        }

        ctx.fillStyle = "rgba(255, 252, 244, 1)";
        ctx.globalAlpha = .55 * bright;
        for (let i = 0; i < flat.length; i += 21) {
          const nx = flat[i] / 1000;
          const ny = flat[i + 1] / 1000;
          const x = this.offsetX + nx * this.displayW + sideOffset;
          const y = this.offsetY + ny * this.displayH;
          if (x < -10 || x > this.w + 10 || y < -10 || y > this.h + 10) continue;
          const twinkle = .65 + .35 * Math.sin(time * 1.6 + i * .7);
          ctx.globalAlpha = .55 * bright * twinkle;
          const size = 1.1 + (flat[i + 2] / 255) * 1.2;
          ctx.fillRect(x, y, size, size);
        }

        // Aliento luminoso sobre cada mano.
        ctx.globalAlpha = .14 * bright;
        const breathe = ctx.createRadialGradient(
          this.offsetX + this.displayW * (side === "left" ? .36 : .66) + sideOffset,
          this.offsetY + this.displayH * .5,
          0,
          this.offsetX + this.displayW * (side === "left" ? .36 : .66) + sideOffset,
          this.offsetY + this.displayH * .5,
          this.displayW * .2
        );
        breathe.addColorStop(0, "rgba(170, 205, 255, .35)");
        breathe.addColorStop(1, "rgba(170, 205, 255, 0)");
        ctx.fillStyle = breathe;
        ctx.fillRect(0, 0, this.w, this.h);
      };

      drawSide(this.data.left, this.leftOffset, "left");
      drawSide(this.data.right, this.rightOffset, "right");

      // Hilo de luz entre las yemas.
      const leftTipX = this.offsetX + this.displayW * .492 + this.leftOffset;
      const rightTipX = this.offsetX + this.displayW * .535 + this.rightOffset;
      const tipY = this.offsetY + this.displayH * .505;
      const gap = Math.max(8, rightTipX - leftTipX);
      const tension = clamp(1 - gap / (this.displayW * .08), .1, 1) * bright;

      ctx.globalAlpha = .10 * tension;
      const thread = ctx.createLinearGradient(leftTipX, tipY, rightTipX, tipY);
      thread.addColorStop(0, "rgba(190, 220, 255, 0)");
      thread.addColorStop(.5, "rgba(235, 246, 255, .85)");
      thread.addColorStop(1, "rgba(190, 220, 255, 0)");
      ctx.strokeStyle = thread;
      ctx.lineWidth = .8;
      ctx.beginPath();
      ctx.moveTo(leftTipX, tipY);
      ctx.lineTo(rightTipX, tipY);
      ctx.stroke();

      const coreGlow = ctx.createRadialGradient(cx, tipY, 0, cx, tipY, 40 + tension * 90);
      coreGlow.addColorStop(0, `rgba(245, 250, 255, ${(.14 + tension * .3).toFixed(3)})`);
      coreGlow.addColorStop(.3, `rgba(180, 212, 255, ${(.06 + tension * .15).toFixed(3)})`);
      coreGlow.addColorStop(1, "rgba(180, 212, 255, 0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = coreGlow;
      ctx.fillRect(cx - 180, tipY - 180, 360, 360);

      this._drawTouchFlash(ctx, elapsed, cx, cy);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      void glow;
      void fade;
    }

    _drawTouchFlash(ctx, elapsed, cx, cy) {
      if (!this.touched) return;
      const t = (performance.now() - this.touchedAt) / 1000;
      if (t < 0 || t > 1.8) return;
      const life = 1 - t / 1.8;
      ctx.globalCompositeOperation = "lighter";
      const radius = 60 + t * 420;
      const flash = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      flash.addColorStop(0, `rgba(255, 255, 255, ${(.45 * life).toFixed(3)})`);
      flash.addColorStop(.18, `rgba(220, 235, 255, ${(.28 * life).toFixed(3)})`);
      flash.addColorStop(.55, `rgba(150, 190, 255, ${(.08 * life).toFixed(3)})`);
      flash.addColorStop(1, "rgba(150, 190, 255, 0)");
      ctx.fillStyle = flash;
      ctx.fillRect(0, 0, this.w, this.h);

      // Chispas locales del encuentro.
      const count = this.reduced ? 16 : 54;
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + t * .25;
        const speed = 40 + ((i * 37) % 140);
        const dist = t * speed;
        const x = cx + Math.cos(angle) * dist;
        const y = cy + Math.sin(angle) * dist;
        ctx.globalAlpha = life * .75;
        ctx.fillStyle = i % 3 === 0 ? "rgba(255, 248, 232, 1)" : "rgba(190, 220, 255, 1)";
        const s = 1 + ((i * 13) % 3);
        ctx.fillRect(x, y, s, s);
      }
      ctx.globalAlpha = 1;
    }
  }

  window.HandsScene = HandsScene;
})();
