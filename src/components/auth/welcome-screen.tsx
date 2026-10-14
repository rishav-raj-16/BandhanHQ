"use client";

import { useId, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/landing/icon";
import { ComingSoonButton, LandingInteractions } from "@/components/landing/interactions";

function WeddingArtwork() {
  const patternId = useId();
  const clipId = useId();
  function reset(event: PointerEvent<HTMLElement>) {
    for (const property of ["--art-x", "--art-y", "--light-x", "--light-y"]) event.currentTarget.style.removeProperty(property);
  }
  function move(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse" || !window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const element = event.currentTarget;
    const bounds = element.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    const y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
    element.style.setProperty("--art-x", `${(0.5 - y) * 5}deg`);
    element.style.setProperty("--art-y", `${(x - 0.5) * 5}deg`);
    element.style.setProperty("--light-x", `${x * 100}%`);
    element.style.setProperty("--light-y", `${y * 100}%`);
  }
  return <figure className="welcome-artwork" onPointerMove={move} onPointerLeave={reset} onPointerCancel={reset} aria-label="Two wedding rings beneath a decorative golden arch">
    <span className="welcome-corner top-left" /><span className="welcome-corner top-right" />
    <svg viewBox="0 0 400 420" fill="none" aria-hidden="true">
      <defs>
        <pattern id={patternId} width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M12 0 24 12 12 24 0 12Z" stroke="#d8b777" strokeWidth=".6" opacity=".3" />
          <circle cx="12" cy="12" r="1.1" fill="#d8b777" opacity=".5" />
        </pattern>
        <clipPath id={clipId}><path d="M79 370V227C79 151 164 144 200 80C236 144 321 151 321 227V370Z" /></clipPath>
      </defs>
      <g className="art-detail" clipPath={`url(#${clipId})`}>
        <path d="M79 370V227C79 151 164 144 200 80C236 144 321 151 321 227V370Z" fill="#f8e7be" opacity=".15" />
        <rect x="79" y="104" width="242" height="266" fill={`url(#${patternId})`} />
      </g>
      <g className="art-architecture" stroke="#b28a47" strokeWidth="1.2" opacity=".65">
        <path className="art-arch art-arch-outer" pathLength="1" d="M65 370V225C65 140 155 132 200 60C245 132 335 140 335 225V370" />
        <path className="art-arch art-arch-inner" pathLength="1" d="M79 370V227C79 151 164 144 200 80C236 144 321 151 321 227V370" />
        <path d="M94 370V230C94 166 168 157 200 102C232 157 306 166 306 230V370" strokeDasharray="2 7" />
        <g className="art-finial" strokeLinecap="round">
          <path d="M200 61V29M200 29C191 20 200 13 200 13C200 13 209 20 200 29Z" fill="#b28a47" fillOpacity=".45" />
          <path d="M200 38C181 26 181 47 196 44M200 38C219 26 219 47 204 44M196 44 187 62M204 44 213 62" />
          <circle cx="200" cy="8" r="1.7" fill="#b28a47" stroke="none" />
        </g>
        <path d="M87 250q22 68 113 83q91-15 113-83" strokeDasharray="2 8" />
      </g>
      <g className="art-lotus art-detail">
        <path d="M200 308C181 312 173 302 170 292C182 296 190 302 200 308Z" fill="#793966" />
        <path d="M200 308C219 312 227 302 230 292C218 296 210 302 200 308Z" fill="#793966" />
        <path d="M200 308C188 304 186 293 190 286C198 292 201 300 200 308Z" fill="#d2ae65" />
        <path d="M200 308C212 304 214 293 210 286C202 292 199 300 200 308Z" fill="#d2ae65" />
        <path d="M200 308C190 297 195 286 200 280C205 286 210 297 200 308Z" fill="#6b2d5c" />
        <path d="M200 304C197 297 198 290 200 285C202 290 203 297 200 304Z" fill="#e9ca86" />
        <path d="M179 311Q200 318 221 311" stroke="#b28a47" strokeWidth=".8" />
        <path d="m200 351 2.8 3.5-2.8 3.5-2.8-3.5z" fill="#987339" />
      </g>
      <g strokeWidth="4" strokeLinejoin="round">
        <circle className="art-ring art-ring-left" cx="166" cy="214" r="49" stroke="var(--plum)" />
        <path className="art-diamond art-diamond-left" d="M154 151h24l-12 15z" stroke="var(--plum)" />
        <circle className="art-ring art-ring-right" cx="230" cy="214" r="49" stroke="#b28a47" />
        <path className="art-diamond art-diamond-right" d="M218 151h24l-12 15z" stroke="#b28a47" />
      </g>
      <g fill="var(--plum)"><circle cx="78" cy="264" r="3" /><circle cx="322" cy="264" r="3" /><circle cx="200" cy="335" r="3" /></g>
      <g fill="#b28a47"><path d="m112 155 3-7 3 7-3 7zM285 155l3-7 3 7-3 7z" /><circle cx="130" cy="320" r="2" /><circle cx="270" cy="320" r="2" /></g>
    </svg>
    <figcaption>The adventure of togetherness<span>BandhanHQ</span></figcaption>
    <span className="welcome-corner bottom-left" /><span className="welcome-corner bottom-right" />
  </figure>;
}

export function WelcomeScreen({ name, busy, onSignOut }: { name: string; busy: boolean; onSignOut: () => void }) {
  return <LandingInteractions><div className="welcome-page">
    <header className="welcome-header"><Link href="/#top" aria-label="BandhanHQ home"><Image src="/landing/bandhanhq-logo.png" alt="BandhanHQ" width={705} height={195} priority /></Link><div className="welcome-account"><span className="welcome-avatar" aria-hidden="true"><Icon name="people" size={16} /></span><span className="welcome-name">{name}<small>Signed in</small></span><button className="text-button welcome-signout" onClick={onSignOut} disabled={busy}>{busy ? "Signing out…" : "Sign Out"}<Icon name="arrow" size={15} /></button></div></header>
    <main className="welcome-main" id="welcome-main"><section className="welcome-copy" aria-labelledby="welcome-heading">
      <p className="welcome-badge"><span aria-hidden="true" />Welcome to BandhanHQ</p>
      <h1 id="welcome-heading">Let’s bring your wedding <span>together.</span></h1>
      <p className="welcome-intro">Your wedding planning starts here. Create your workspace, and we’ll help you bring every detail together.</p>
      <ComingSoonButton topic="Wedding onboarding" className="button button-primary welcome-create">Create Your Wedding<Icon name="arrow" size={19} /></ComingSoonButton>
      <p className="welcome-assurance"><Icon name="shield" size={16} /><span>Just a few details to get started. You can plan everything else at your own pace.</span></p>
      <div className="welcome-features">{([{ icon: "calendar", title: "Ceremonies", detail: "Every event, together" }, { icon: "people", title: "Guest lists", detail: "Your people, organized" }, { icon: "photo", title: "Celebrations", detail: "Memories in one place" }] as const).map(item => <div key={item.title}><Icon name={item.icon} size={17} /><strong>{item.title}</strong><small>{item.detail}</small></div>)}</div>
      <p className="welcome-invitation"><Icon name="mail" size={19} /><span><strong>Joining someone else’s wedding?</strong> Open the organizer invitation link shared with you.</span></p>
    </section><WeddingArtwork /></main>
    <footer className="welcome-footer"><span>© {new Date().getFullYear()} BandhanHQ. All rights reserved.</span><span>Made for the moments that bring us together.</span></footer>
  </div></LandingInteractions>;
}
