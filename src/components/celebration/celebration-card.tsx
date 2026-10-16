"use client";

import { useId, useState, type Ref } from "react";
import localFont from "next/font/local";
import { CelebrationArtwork } from "./celebration-artwork";
import { CelebrationConfetti } from "./celebration-confetti";
import "./celebration.css";

const celebrationHeading = localFont({ src: "../../app/fonts/bree-serif.ttf", variable: "--font-celebration-heading", weight: "400", display: "swap" });

export type CelebrationCardProps = {
  coupleNames: readonly [string, string];
  /** A calendar date in YYYY-MM-DD format, not a timestamp. */
  weddingDate: string;
  onStartPlanning: () => void;
  animateArtwork?: boolean;
  /** The Dashboard modal supplies one persistent CTA outside the artwork. */
  showStartPlanning?: boolean;
  artworkRef?: Ref<HTMLDivElement>;
};

function calendarDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return "Wedding date to be confirmed";
  return new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date);
}

export function CelebrationCard({ coupleNames, weddingDate, onStartPlanning, animateArtwork = true, showStartPlanning = true, artworkRef }: CelebrationCardProps) {
  const headingId = useId();
  const [sequence, setSequence] = useState(0);
  const [motionEnabled, setMotionEnabled] = useState(animateArtwork);
  return <>{motionEnabled && <CelebrationConfetti key={sequence} seed={sequence + 1} />}<article className={`celebration-card ${celebrationHeading.variable}`} aria-labelledby={headingId}>
    <div className="celebration-top-ornament" aria-hidden="true"><svg viewBox="0 0 42 44" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round"><path d="m19 9 5 12 11 5-11 5-5 12-5-12-11-5 11-5Z"/><path d="m34 1 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/></svg></div>
    <header key={`heading-${sequence}`} className={`celebration-heading${motionEnabled ? " celebration-heading-motion" : ""}`}>
      <svg className="celebration-heading-ornaments" viewBox="0 0 1000 180" fill="none" aria-hidden="true">
        <g stroke="#734061" strokeWidth="2.4" strokeLinecap="round"><path d="M94 4c-10 26 20 32 22 18s-25-3-12 13s18 15 24 14M911 39v-13m0 47v13m-23-32h-13m59 0h13m-26-17 9-9m-38 39-9 9m38-9 9 9m-38-39-9-9"/></g>
        <g fill="#c8a573" stroke="#ac8958" strokeWidth="1.5"><path d="M53 48q1-19 12-7l7 15-10-3ZM878 8c-19-8-19 5-12 12s-17 9-15 22c10-10 29-10 22-25s-3-10 5-9Z"/><path d="m943 111 3 8 8 3-8 3-3 8-3-8-8-3 8-3ZM109 139l4 10 8 4-8 4-4 10-4-10-8-4 8-4Z"/></g>
        <g fill="#ab819a" stroke="#6c3157" strokeWidth="1.6"><path d="m39 96 3 9 8 4-8 3-3 9-3-9-8-3 8-4ZM919 140l4 9 8 4-8 4-4 9-4-9-8-4 8-4Z"/><path d="M71 155q17 5 11-14l-9-7q1 12-2 21ZM897 166q12-1 14-8l-9-14-8 4Z"/><circle cx="844" cy="52" r="4"/></g>
        <g data-layer="heading-hearts" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M0 4C-7-3-12 4-8 9L0 17 8 9C12 4 7-3 0 4Z" transform="translate(151 19) rotate(-18) scale(.8)" fill="#aa7c97" stroke="#6b3055"/>
          <path d="M0 4C-7-3-12 4-8 9L0 17 8 9C12 4 7-3 0 4Z" transform="translate(191 36) rotate(18) scale(.55)" stroke="#b29565"/>
          <path d="M0 4C-7-3-12 4-8 9L0 17 8 9C12 4 7-3 0 4Z" transform="translate(790 25) rotate(16) scale(.75)" fill="#cfaf79" stroke="#ad8a56"/>
          <path d="M0 4C-7-3-12 4-8 9L0 17 8 9C12 4 7-3 0 4Z" transform="translate(825 9) rotate(-17) scale(.5)" stroke="#733657"/>
          <path d="M0 4C-7-3-12 4-8 9L0 17 8 9C12 4 7-3 0 4Z" transform="translate(154 157) rotate(-15) scale(.55)" fill="#b58ca5" stroke="#733657"/>
          <path d="M0 4C-7-3-12 4-8 9L0 17 8 9C12 4 7-3 0 4Z" transform="translate(853 143) rotate(17) scale(.65)" stroke="#ad8a56"/>
        </g>
      </svg>
      <p className="celebration-eyebrow">A beautiful beginning</p>
      <h1 id={headingId}>Congratulations, <span>{coupleNames[0]} &amp; {coupleNames[1]}!</span></h1>
      <p className="celebration-subtitle">Your forever story is coming together.</p>
    </header>
    <div ref={artworkRef} className="celebration-artwork"><CelebrationArtwork key={sequence} animate={motionEnabled} /></div>
    <p className="celebration-message">Your wedding workspace is ready. Here’s to beautiful celebrations, unforgettable moments, and everything you’ll build together.</p>
    <section className="celebration-date" aria-label="Your wedding day">
      <p>Your wedding day</p>
      <div><time dateTime={weddingDate}>{calendarDate(weddingDate)}</time><svg aria-hidden="true" viewBox="0 0 34 36" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="28" height="27" rx="4"/><path d="M10 2v8M24 2v8M3 14h28"/><path d="M17 27s-8-4-6-8c1-3 5-2 6 0c1-2 5-3 6 0c2 4-6 8-6 8Z" fill="currentColor" stroke="none"/></svg></div>
    </section>
    {showStartPlanning && <button type="button" className="celebration-start" onClick={onStartPlanning}>Start Planning <span aria-hidden="true">→</span></button>}
    {animateArtwork && <div className="celebration-animation-control"><button type="button" aria-pressed={!motionEnabled} onClick={() => { setMotionEnabled(value => !value); setSequence(value => value + 1); }}>{motionEnabled ? "Pause animation" : "Play animation"}</button></div>}
    <span className="celebration-bottom-sparkle" aria-hidden="true">✧</span>
  </article></>;
}
