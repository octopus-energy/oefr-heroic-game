import { tr } from "./i18n";
import "./landing-i18n";
import { startPageViews } from "./analytics/sink";
import { PLAY_MESSAGE } from "./play-layer";
import { loadSoundPrefs, saveSoundPrefs } from "./sound-prefs";

startPageViews();

/** Time the game gets to send its last analytics before the play layer removes it (ms). */
const CLOSE_DELAY = 100;

// The floating Play button only appears once both in-page Play buttons are out of view.
const float = document.getElementById("float-play");
const anchors = ["cta-hero", "cta-bottom"]
  .map((id) => document.getElementById(id))
  .filter((el): el is HTMLElement => el !== null);

if (float && anchors.length > 0 && "IntersectionObserver" in window) {
  const visible = new Set<Element>();
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    float.hidden = visible.size > 0;
  });
  for (const el of anchors) observer.observe(el);
}

// Play opens the game fullscreen. Browsers only allow fullscreen in answer to a click or a
// tap and drop it on every page change, so the game is not opened as a new page: it runs
// in a layer over this one, and the same click makes that layer fullscreen. On a phone or
// tablet, leaving fullscreen (the back gesture) closes the layer. On a computer Esc opens
// a pause panel over the blurred game: play on, go fullscreen again or quit. Browsers
// with the Keyboard Lock API (Chrome, Edge) hand a short Esc press to the page and leave
// fullscreen on a long one; elsewhere Esc leaves fullscreen, and that pauses the game too. Where the browser has no fullscreen for
// pages (the iPhone), Play is a plain link, the game turns itself sideways, and a hint
// offers "Add to Home Screen" to play without the browser bars.

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};
type FullscreenDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
};

type KeyboardLockNavigator = Navigator & {
  keyboard?: { lock?: (keys: string[]) => Promise<void> };
};

const doc = document as FullscreenDocument;
const touch = window.matchMedia("(pointer: coarse)").matches;
const canFullscreen = Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
const fullscreenNow = (): Element | null =>
  doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;

// the game is landscape only; most browsers only lock the orientation while fullscreen
function lockLandscape(): void {
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (o: string) => Promise<void>;
  };
  orientation.lock?.("landscape").catch(() => {});
}

// a short Esc press then reaches the game (to pause) instead of leaving fullscreen
function lockEscape(): void {
  (navigator as KeyboardLockNavigator).keyboard?.lock?.(["Escape"]).catch(() => {});
}

function openGame(href: string): void {
  const stage = document.createElement("div") as FullscreenElement;
  stage.className = "play-stage";
  const frame = document.createElement("iframe");
  frame.src = href;
  frame.title = document.title;
  frame.allow = "fullscreen; autoplay; screen-wake-lock";
  stage.append(frame);

  const pause = document.createElement("div");
  pause.className = "play-stage__pause";
  const title = document.createElement("p");
  title.textContent = tr("paused");
  const play = document.createElement("button");
  play.type = "button";
  play.textContent = tr("resume");
  const again = document.createElement("button");
  again.type = "button";
  again.textContent = tr("fullscreen");
  const unfull = document.createElement("button");
  unfull.type = "button";
  unfull.textContent = tr("leaveFullscreen");
  const arena = document.createElement("button");
  arena.type = "button";
  arena.textContent = tr("leaveArena");
  arena.hidden = true;
  const quit = document.createElement("button");
  quit.type = "button";
  quit.textContent = tr("exitGame");
  const buttons = document.createElement("div");
  buttons.append(play, again, unfull, arena, quit);
  // the game, in the iframe, follows these through the `storage` event
  const prefs = loadSoundPrefs();
  const sliders = document.createElement("div");
  sliders.className = "play-stage__sound";
  for (const [key, label] of [
    ["music", tr("musicVolume")],
    ["sfx", tr("sfxVolume")],
  ] as const) {
    const row = document.createElement("label");
    const input = document.createElement("input");
    input.type = "range";
    input.min = "0";
    input.max = "100";
    input.value = String(Math.round(prefs[key] * 100));
    input.addEventListener("input", () => {
      // read again so the other settings, changed in the game meanwhile, are kept
      const now = loadSoundPrefs();
      now[key] = Number(input.value) / 100;
      saveSoundPrefs(now);
    });
    row.append(label, input);
    sliders.append(row);
  }
  pause.append(title, buttons, sliders);
  if (!touch) stage.append(pause);

  document.body.append(stage);
  document.body.classList.add("playing");

  const close = () => {
    document.removeEventListener("fullscreenchange", onChange);
    document.removeEventListener("webkitfullscreenchange", onChange);
    document.removeEventListener("keydown", onPanelKey);
    window.removeEventListener("message", onGameMessage);
    if (fullscreenNow()) void doc.exitFullscreen?.().catch(() => {});
    // a removed iframe cannot send anything: let the game send its last events first
    frame.contentWindow?.postMessage(PLAY_MESSAGE.end, window.location.origin);
    window.setTimeout(() => stage.remove(), CLOSE_DELAY);
    document.body.classList.remove("playing");
  };
  let paused = false;
  const setPaused = (on: boolean) => {
    paused = on;
    stage.classList.toggle("play-stage--paused", on);
    // one or the other, whichever way the page is not in now
    const full = fullscreenNow() !== null;
    again.hidden = full;
    unfull.hidden = !full;
    // the game says whether it is in an arena as it pauses
    arena.hidden = true;
    frame.contentWindow?.postMessage(
      on ? PLAY_MESSAGE.pause : PLAY_MESSAGE.resume,
      window.location.origin,
    );
    if (on) play.focus();
    else frame.focus();
  };
  const onChange = () => {
    const full = fullscreenNow() !== null;
    if (touch) {
      if (!full) close();
    } else if (full) {
      lockEscape();
      setPaused(false);
    } else setPaused(true);
  };
  const onGameMessage = (event: MessageEvent<unknown>) => {
    if (event.origin === window.location.origin && event.data === PLAY_MESSAGE.inArena)
      arena.hidden = !paused;
  };
  window.addEventListener("message", onGameMessage);
  // the pause panel has the focus: Esc there plays on, as in most games
  const onPanelKey = (event: KeyboardEvent) => {
    if (event.key === "Escape" && paused) setPaused(false);
  };
  document.addEventListener("keydown", onPanelKey);
  // the game has keyboard focus, so Esc in the window reaches its page, not this one
  frame.addEventListener("load", () => {
    frame.contentWindow?.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !paused && !touch) setPaused(true);
    });
  });
  const goFullscreen = () =>
    stage.requestFullscreen
      ? stage.requestFullscreen({ navigationUI: "hide" })
      : stage.webkitRequestFullscreen?.();
  again.addEventListener("click", () => {
    Promise.resolve(goFullscreen()).catch(() => {});
  });
  play.addEventListener("click", () => setPaused(false));
  unfull.addEventListener("click", () => void doc.exitFullscreen?.().catch(() => {}));
  arena.addEventListener("click", () => {
    frame.contentWindow?.postMessage(PLAY_MESSAGE.leaveArena, window.location.origin);
    paused = false;
    stage.classList.remove("play-stage--paused");
    frame.focus();
  });
  quit.addEventListener("click", close);
  document.addEventListener("fullscreenchange", onChange);
  document.addEventListener("webkitfullscreenchange", onChange);

  Promise.resolve(goFullscreen()).then(lockLandscape, () => {
    // fullscreen refused after all: play in the page, as a normal visit would
    close();
    window.location.href = href;
  });
  frame.focus();
}

// Without fullscreen for pages (the iPhone), the home screen is the way to play without
// the browser bars. Not shown once the game is already running from there.
const standalone =
  window.matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;
if (touch && !canFullscreen && !standalone)
  for (const hint of document.querySelectorAll<HTMLElement>(".home-hint")) hint.hidden = false;

if (canFullscreen) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>("a[data-play]")) {
    link.addEventListener("click", (event) => {
      // a middle click or Ctrl/Cmd/Shift-click still opens the game in a new tab or window
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      openGame(link.href);
    });
  }
}
