"use client";

import { useEffect, useRef, type RefObject } from "react";
import { CelebrationArtwork } from "@/components/celebration/celebration-artwork";

export type ArtworkBox = { left: number; top: number; width: number; height: number };
export type ArtworkFlightPlan = { direction: "open" | "close"; from: ArtworkBox | null };

export function artworkBox(element: Element | null | undefined): ArtworkBox | null {
  if (!element) return null;
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
}

export function boxInViewport(box: ArtworkBox | null, width: number, height: number): box is ArtworkBox {
  return !!box && [box.left, box.top, box.width, box.height].every(Number.isFinite) && box.width > 0 && box.height > 0 && box.left >= 0 && box.top >= 0 && box.left + box.width <= width + 1 && box.top + box.height <= height + 1;
}

// Bounded enhancement only: cancellation, unsupported motion or missing/offscreen
// geometry always completes the UI handoff, never leaving a modal stuck open.
export function animateArtworkFlight(element: HTMLElement, from: ArtworkBox | null, to: ArtworkBox | null, done: () => void) {
  let finished = false;
  let animation: Animation | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const removeListeners = () => {
    window.removeEventListener("resize", finish);
    window.removeEventListener("scroll", finish, true);
    document.removeEventListener("visibilitychange", visibility);
    preference.removeEventListener("change", finish);
  };
  function finish() {
    if (finished) return;
    // Cancelling removes the fill transform immediately. Hide the ghost first,
    // so it cannot flash at its original rectangle before React unmounts it.
    element.style.visibility = "hidden";
    finished = true; clearTimeout(timer); removeListeners(); animation?.cancel(); done();
  }
  function visibility() { if (document.hidden) finish(); }
  const cleanup = () => { element.style.visibility = "hidden"; finished = true; clearTimeout(timer); removeListeners(); animation?.cancel(); };
  if (preference.matches || !boxInViewport(from, innerWidth, innerHeight) || !boxInViewport(to, innerWidth, innerHeight) || typeof element.animate !== "function") {
    element.hidden = true; finish(); return cleanup;
  }
  Object.assign(element.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  try {
    animation = element.animate([
      { transform: "translate(0, 0) scale(1, 1)", opacity: 1 },
      { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})`, opacity: 0.95 },
    ], { duration: 650, easing: "cubic-bezier(.22,.75,.2,1)", fill: "both" });
    timer = setTimeout(finish, 1000);
    window.addEventListener("resize", finish);
    window.addEventListener("scroll", finish, true);
    document.addEventListener("visibilitychange", visibility);
    preference.addEventListener("change", finish);
    void animation.finished.then(finish, finish);
  } catch { finish(); }
  return cleanup;
}

export function ArtworkFlight({ plan, destination, onComplete }: { plan: ArtworkFlightPlan; destination: RefObject<HTMLDivElement | null>; onComplete: () => void }) {
  const ghost = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    // Wait until the native dialog is open and the destination is laid out.
    const frame = requestAnimationFrame(() => {
      if (!ghost.current) { onComplete(); return; }
      try { cleanup = animateArtworkFlight(ghost.current, plan.from, artworkBox(destination.current), onComplete); }
      catch { onComplete(); }
    });
    return () => { cancelAnimationFrame(frame); cleanup?.(); };
  }, [plan, destination, onComplete]);
  return <div ref={ghost} className="dashboard-artwork-flight" aria-hidden="true"><CelebrationArtwork animate={false} /></div>;
}
