import "./landing-i18n";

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

// On a phone or tablet, Play opens the game fullscreen. Browsers only allow fullscreen in
// answer to a tap and drop it on every page change, so the game is not opened as a new
// page: it runs in a layer over this one, and the same tap makes that layer fullscreen.
// Leaving fullscreen (the back gesture) closes the layer. Where the browser has no
// fullscreen for pages (the iPhone), Play is a plain link and "Add to Home Screen" is the
// way to play without the browser bars.

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};
type FullscreenDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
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

function openGame(href: string): void {
  const stage = document.createElement("div") as FullscreenElement;
  stage.className = "play-stage";
  const frame = document.createElement("iframe");
  frame.src = href;
  frame.title = document.title;
  frame.allow = "fullscreen; autoplay; screen-wake-lock";
  stage.append(frame);
  document.body.append(stage);
  document.body.classList.add("playing");

  const close = () => {
    document.removeEventListener("fullscreenchange", onChange);
    document.removeEventListener("webkitfullscreenchange", onChange);
    stage.remove();
    document.body.classList.remove("playing");
  };
  const onChange = () => {
    if (!fullscreenNow()) close();
  };
  document.addEventListener("fullscreenchange", onChange);
  document.addEventListener("webkitfullscreenchange", onChange);

  const request = stage.requestFullscreen
    ? stage.requestFullscreen({ navigationUI: "hide" })
    : stage.webkitRequestFullscreen?.();
  Promise.resolve(request).then(lockLandscape, () => {
    // fullscreen refused after all: play in the page, as a normal visit would
    close();
    window.location.href = href;
  });
  frame.focus();
}

if (touch && canFullscreen) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>("a[data-play]")) {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      openGame(link.href);
    });
  }
}
