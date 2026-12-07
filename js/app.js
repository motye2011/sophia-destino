/* ==========================================================================
   Director de la experiencia: escenas, transiciones, sonido y decisiones.
   ========================================================================== */
(function () {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const SCENES = {
    intro: {
      el: $("#scene-intro"),
      bd: "intro",
      mood: "intro",
      fx: "intro",
      focus: null,
      announce: "Pantalla de inicio. Sophia, una historia escrita por el destino."
    },
    fate: {
      el: $("#scene-fate"),
      bd: "fate",
      mood: "fate",
      fx: "fate",
      focus: null,
      announce: "El destino. Dos manos hechas de luz se acercan lentamente."
    },
    ch1: {
      el: $("#scene-ch1"),
      bd: "ch1",
      mood: "ch1",
      fx: "ch1",
      focus: "#ch1-title",
      progress: 1,
      progressLabel: "Capítulo I de III",
      announce: "Capítulo I. El principio de algo eterno."
    },
    ch2: {
      el: $("#scene-ch2"),
      bd: "ch2",
      mood: "ch2",
      fx: "ch2",
      focus: "#ch2-title",
      progress: 2,
      progressLabel: "Capítulo II de III",
      announce: "Capítulo II. Lo que despiertas en mí."
    },
    ch3: {
      el: $("#scene-ch3"),
      bd: "ch3",
      mood: "ch3",
      fx: "ch3",
      focus: "#ch3-title",
      progress: 3,
      progressLabel: "Capítulo III de III",
      announce: "Capítulo III. Si el destino me dejara elegir."
    },
    threshold: {
      el: $("#scene-threshold"),
      bd: "threshold",
      mood: "threshold",
      fx: "threshold",
      focus: "#threshold-title",
      progress: 3,
      progressLabel: "El umbral",
      announce: "El momento antes de la pregunta. No hay música que alcance."
    },
    proposal: {
      el: $("#scene-proposal"),
      bd: "proposal",
      mood: "proposal",
      fx: "proposal",
      focus: "#proposal-title",
      announce: "Sophia, ¿quieres ser mi novia?"
    },
    yes: {
      el: $("#scene-yes"),
      bd: "yes",
      mood: "yes",
      fx: "yes",
      focus: "#yes-title",
      announce: "Sí. Que comience nuestra historia."
    },
    no: {
      el: $("#scene-no"),
      bd: "no",
      mood: "no",
      fx: "no",
      focus: "#no-title",
      announce: "Está bien. Gracias por leer."
    }
  };

  const state = {
    current: "intro",
    busy: false,
    started: false,
    answered: null,
    sceneTimers: new Set(),
    flashTimer: 0,
    transitionTimer: 0,
    transitionTimer2: 0
  };

  const veil = $("#veil");
  const flash = $("#flash");
  const live = $("#live");
  const chapters = $("#chapters");
  const chaptersLabel = $("#chapters-label");
  const soundToggle = $("#sound-toggle");
  const soundLabel = $(".sound__label", soundToggle);
  const skipLink = $(".skip-link");
  const scrollCue = $("#scroll-cue");
  const thresholdNext = $("#threshold-next");
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  let score;
  let atmosphere;
  let hands;

  /* ------------------------------------------------------------------------
     Utilidades
     ------------------------------------------------------------------------ */
  function later(fn, ms) {
    const id = window.setTimeout(() => {
      state.sceneTimers.delete(id);
      fn();
    }, ms);
    state.sceneTimers.add(id);
    return id;
  }

  function clearSceneTimers() {
    state.sceneTimers.forEach((id) => clearTimeout(id));
    state.sceneTimers.clear();
  }

  function announce(text) {
    if (!live) return;
    live.textContent = "";
    window.setTimeout(() => {
      live.textContent = text;
    }, 60);
  }

  function flashScreen() {
    if (!flash) return;
    clearTimeout(state.flashTimer);
    flash.classList.remove("is-on");
    void flash.offsetWidth;
    flash.classList.add("is-on");
    state.flashTimer = window.setTimeout(() => flash.classList.remove("is-on"), 1400);
  }

  function showChapters(progress, label) {
    if (!chapters) return;
    if (!progress) {
      chapters.hidden = true;
      return;
    }
    chapters.hidden = false;
    if (chaptersLabel) chaptersLabel.textContent = label || "";
    $$(".chapters__dot").forEach((dot) => {
      const value = Number(dot.dataset.dot);
      dot.classList.toggle("is-current", value === progress);
      dot.classList.toggle("is-past", value < progress);
    });
    chapters.setAttribute("aria-label", `Progreso: ${label || ""}`);
  }

  function setSoundUI(on) {
    if (!soundToggle) return;
    soundToggle.setAttribute("aria-pressed", on ? "true" : "false");
    soundToggle.setAttribute("aria-label", on ? "Música: silenciar" : "Sonido: activar la música");
    if (soundLabel) soundLabel.textContent = on ? "Música" : "Sonido";
  }

  function applyMotionPreference() {
    const reduced = motionQuery.matches;
    if (score) score.setReduced(reduced);
    if (atmosphere) atmosphere.setReduced(reduced);
    if (hands) hands.setReduced(reduced);
  }

  /* ------------------------------------------------------------------------
     Aviso de desplazamiento
     ------------------------------------------------------------------------ */
  let cueScene = null;

  function syncScrollCue() {
    if (!scrollCue) return;
    const active = SCENES[state.current];
    const el = active && active.el;
    const isActive = Boolean(el && el.classList.contains("is-active"));
    const overflowing = Boolean(isActive && el.scrollHeight - el.clientHeight > 48);
    const atTop = Boolean(isActive && el.scrollTop < 36);
    const action = el && el.querySelector(
      "[data-next], #threshold-next, #start-sound, #answer-yes, #back-to-question, #replay-yes, #replay-no"
    );
    const actionBelow = Boolean(
      action && action.getBoundingClientRect().top > window.innerHeight - 16
    );
    const show = overflowing && atTop && actionBelow && !state.busy;
    scrollCue.classList.toggle("is-visible", show);
  }

  function bindScrollCue(el) {
    if (cueScene === el) {
      syncScrollCue();
      return;
    }
    if (cueScene) {
      cueScene.removeEventListener("scroll", syncScrollCue);
    }
    cueScene = el;
    if (el) el.addEventListener("scroll", syncScrollCue, { passive: true });
    syncScrollCue();
  }

  /* ------------------------------------------------------------------------
     Escenas
     ------------------------------------------------------------------------ */
  function setScene(id, options = {}) {
    const next = SCENES[id];
    if (!next) return;
    const previous = SCENES[state.current];
    const hadFocus = Boolean(
      previous &&
      previous.el &&
      previous.el !== next.el &&
      previous.el.contains(document.activeElement)
    );

    clearSceneTimers();

    if (hadFocus && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    if (previous && previous.el && previous.el !== next.el) {
      previous.el.classList.remove("is-active");
      previous.el.setAttribute("inert", "");
      previous.el.setAttribute("aria-hidden", "true");
    }

    if (previous && id !== "fate" && hands) hands.stop();

    state.current = id;
    document.body.dataset.scene = id;

    next.el.classList.add("is-active");
    next.el.removeAttribute("inert");
    next.el.removeAttribute("aria-hidden");
    next.el.scrollTop = 0;
    bindScrollCue(next.el);

    $$(".bd").forEach((layer) => {
      layer.classList.toggle("is-on", layer.dataset.bd === next.bd);
    });

    if (atmosphere) atmosphere.setMode(next.fx);
    if (score) score.setMood(next.mood);

    showChapters(next.progress || null, next.progressLabel || "");

    if (id === "fate" && hands) {
      hands.start();
    }

    if (id === "threshold") {
      // La pregunta llega sola si Sophia decide quedarse en el silencio.
      later(() => {
        if (state.current === "threshold" && !state.busy) {
          transitionTo("proposal", { hold: 1500, fadeOut: 1500 });
        }
      }, 30000);
    }

    if (id === "yes" && atmosphere) {
      atmosphere.celebration();
    }

    if (id === "no" && atmosphere) {
      atmosphere.calm();
    }

    if (id === "proposal") {
      state.answered = null;
    }

    announce(next.announce);

    const focusScene = () => {
      const target = next.focus
        ? $(next.focus)
        : next.el.querySelector("h1, h2, [tabindex='-1']");
      if (!target) return;
      try {
        target.focus({ preventScroll: true });
      } catch (error) {
        target.focus();
      }
    };

    if (hadFocus) {
      window.requestAnimationFrame(focusScene);
    } else if (next.focus) {
      later(focusScene, options.focusDelay || 780);
    }

    if (id === "yes" && score) {
      score.celebration();
    }
    if (id === "no" && score) {
      score.farewell();
    }
  }

  function transitionTo(id, options = {}) {
    if (state.busy || state.current === id) return false;
    if (!SCENES[id]) return false;
    state.busy = true;

    const hold = options.hold !== undefined ? options.hold : 900;
    const fadeOut = options.fadeOut !== undefined ? options.fadeOut : 1150;

    clearTimeout(state.transitionTimer);
    clearTimeout(state.transitionTimer2);

    veil.classList.add("is-on");

    state.transitionTimer = window.setTimeout(() => {
      setScene(id, { focusDelay: options.focusDelay });
      state.transitionTimer2 = window.setTimeout(() => {
        veil.classList.remove("is-on");
        window.setTimeout(() => {
          state.busy = false;
          syncScrollCue();
        }, fadeOut);
      }, 80);
    }, hold);

    return true;
  }

  /* ------------------------------------------------------------------------
     Inicio y sonido
     ------------------------------------------------------------------------ */
  async function beginExperience(withSound) {
    if (state.started) return;
    state.started = true;

    if (withSound && score) {
      const on = await score.enable();
      setSoundUI(on);
    } else if (score) {
      score.disable();
      setSoundUI(false);
    }

    transitionTo("fate", { hold: 780, fadeOut: 1200 });
  }

  async function toggleSound() {
    if (!score) return;
    if (!score.supported) {
      soundToggle.disabled = true;
      soundToggle.setAttribute("aria-label", "Sonido: audio no disponible en este navegador");
      return;
    }
    const on = await score.toggle();
    setSoundUI(on);
  }

  /* ------------------------------------------------------------------------
     Manos
     ------------------------------------------------------------------------ */
  function onHandsAlmost() {
    if (score) score.uiTick(true);
  }

  function onHandsTouch() {
    if (score) score.touch();
    if (atmosphere) {
      atmosphere.burst(window.innerWidth * .5, window.innerHeight * .52, true);
    }
    flashScreen();
    window.setTimeout(() => {
      transitionTo("ch1", { hold: 700, fadeOut: 1150, focusDelay: 900 });
    }, 300);
  }

  /* ------------------------------------------------------------------------
     Decisiones
     ------------------------------------------------------------------------ */
  function answerYes() {
    if (state.busy || state.answered === "yes") return;
    state.answered = "yes";
    state.busy = true;

    if (score) {
      score.setMood("yes");
      score.celebration();
    }
    if (atmosphere) atmosphere.celebration();
    flashScreen();

    clearTimeout(state.transitionTimer);
    state.transitionTimer = window.setTimeout(() => {
      setScene("yes", { focusDelay: 1500 });
      state.transitionTimer2 = window.setTimeout(() => {
        state.busy = false;
        syncScrollCue();
      }, 1800);
    }, 480);
  }

  function answerNo() {
    if (state.busy || state.answered === "no") return;
    state.answered = "no";
    if (score) score.farewell();
    transitionTo("no", { hold: 950, fadeOut: 1500 });
  }

  function backToQuestion() {
    if (state.busy) return;
    state.answered = null;
    transitionTo("proposal", { hold: 850, fadeOut: 1200 });
  }

  function replayExperience() {
    if (state.busy) return;
    state.busy = true;
    state.answered = null;
    state.started = false;
    if (atmosphere) atmosphere.stop();
    if (hands) hands.stop();
    clearSceneTimers();
    clearTimeout(state.transitionTimer);
    clearTimeout(state.transitionTimer2);
    veil.classList.add("is-on");

    state.transitionTimer = window.setTimeout(() => {
      if (score) score.setMood("intro");
      if (atmosphere) {
        atmosphere.setMode("intro");
        atmosphere.start();
      }
      setScene("intro", { focusDelay: 0 });
      showChapters(null);
      window.setTimeout(() => {
        veil.classList.remove("is-on");
        window.setTimeout(() => {
          state.busy = false;
          syncScrollCue();
        }, 1100);
      }, 120);
    }, 900);
  }

  function skipToQuestion() {
    if (state.busy) return;
    if (!state.started) {
      state.started = true;
      if (score) score.disable();
      setSoundUI(false);
    }
    transitionTo("proposal", { hold: 600, fadeOut: 1000 });
  }

  /* ------------------------------------------------------------------------
     Eventos
     ------------------------------------------------------------------------ */
  function wireEvents() {
    const startSound = $("#start-sound");
    const startSilent = $("#start-silent");

    if (startSound) startSound.addEventListener("click", () => beginExperience(true));
    if (startSilent) startSilent.addEventListener("click", () => beginExperience(false));
    if (soundToggle) soundToggle.addEventListener("click", toggleSound);

    $$("[data-next]").forEach((button) => {
      button.addEventListener("click", () => {
        const target = button.dataset.next;
        if (!target) return;
        if (score) score.uiTick();
        transitionTo(target, { hold: 900, fadeOut: 1200 });
      });
    });

    if (thresholdNext) {
      thresholdNext.addEventListener("click", () => {
        clearSceneTimers();
        if (score) score.uiTick();
        transitionTo("proposal", { hold: 1400, fadeOut: 1500, focusDelay: 1100 });
      });
    }

    const yes = $("#answer-yes");
    const no = $("#answer-no");
    if (yes) yes.addEventListener("click", answerYes);
    if (no) no.addEventListener("click", answerNo);

    const back = $("#back-to-question");
    if (back) back.addEventListener("click", backToQuestion);

    const replayYes = $("#replay-yes");
    const replayNo = $("#replay-no");
    if (replayYes) replayYes.addEventListener("click", replayExperience);
    if (replayNo) replayNo.addEventListener("click", replayExperience);

    if (skipLink) {
      skipLink.addEventListener("click", (event) => {
        event.preventDefault();
        skipToQuestion();
      });
    }

    motionQuery.addEventListener?.("change", applyMotionPreference);
    window.addEventListener("resize", syncScrollCue, { passive: true });
    window.addEventListener("orientationchange", syncScrollCue, { passive: true });

    document.addEventListener("visibilitychange", () => {
      if (score) score.suspendForVisibility();
      if (document.hidden) {
        if (atmosphere) atmosphere.stop();
      } else if (atmosphere) {
        atmosphere.start();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "m" || event.key === "M") {
        const tag = (event.target && event.target.tagName) || "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        toggleSound();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Arranque
     ------------------------------------------------------------------------ */
  function init() {
    if (!window.SophiaScore || !window.Atmosphere || !window.HandsScene) {
      return;
    }

    score = new window.SophiaScore();
    atmosphere = new window.Atmosphere($("#ambient"));
    hands = new window.HandsScene({
      stage: $("#hands-stage"),
      canvas: $("#hands-canvas"),
      left: $("#hand-left"),
      right: $("#hand-right"),
      core: $("#hands-core"),
      onTouch: onHandsTouch,
      onAlmost: onHandsAlmost
    });

    if (!score.supported) {
      if (soundToggle) {
        soundToggle.disabled = true;
        soundToggle.setAttribute("aria-label", "Sonido: audio no disponible en este navegador");
      }
    }

    applyMotionPreference();
    setSoundUI(false);
    showChapters(null);
    atmosphere.setMode("intro");
    atmosphere.start();

    // Todas las escenas que no están activas quedan fuera del foco y del lector.
    $$(".scene").forEach((scene) => {
      if (!scene.classList.contains("is-active")) {
        scene.setAttribute("inert", "");
        scene.setAttribute("aria-hidden", "true");
      }
    });

    // Las imágenes se decodifican antes de que puedan hacer falta.
    ["assets/hands.webp", "assets/rose-hero.webp", "assets/rose-bud.webp",
      "assets/rose-veil.webp", "assets/rose-celebration.webp"].forEach((src) => {
      const image = new Image();
      image.src = src;
    });

    wireEvents();
    bindScrollCue($("#scene-intro"));
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncScrollCue).catch(() => {});
    }
    announce(SCENES.intro.announce);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
