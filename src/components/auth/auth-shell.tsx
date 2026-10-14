import Image from "next/image";
import Link from "next/link";
import { type ReactNode } from "react";
import { LandingInteractions } from "@/components/landing/interactions";

export function AuthShell({ children, heading, intro, headingId }: { children: ReactNode; heading: string; intro: string; headingId: string }) {
  return <LandingInteractions><div className="auth-page">
    <header className="auth-header"><Link href="/#top" aria-label="BandhanHQ home"><Image src="/landing/bandhanhq-logo.png" alt="BandhanHQ" width={705} height={195} priority /></Link><Link href="/#top" className="auth-back">← Back to home</Link></header>
    <main className="auth-main"><section className="auth-brand-panel" aria-label="Welcome to BandhanHQ"><div className="auth-ring-motif" aria-hidden="true"><svg viewBox="0 0 83 64" fill="none" strokeWidth="2.4" strokeLinejoin="round"><g stroke="var(--plum)"><circle cx="26" cy="38" r="19" /><path d="M18 9h16l-8 10z" /></g><g stroke="var(--gold)"><circle cx="55" cy="38" r="19" /><path d="M47 9h16l-8 10z" /></g></svg></div><p className="eyebrow">Where every wedding comes together</p><h1>Your celebration.<br />Your people.<br /><span>One place.</span></h1><p>Bring the details together, so you can be present for the moments that matter.</p><div className="auth-brand-bottom">A little less coordination.<br />A little more celebration.</div></section><section className="auth-card" aria-labelledby={headingId}><p className="eyebrow">BandhanHQ · Organizer portal</p><h2 id={headingId}>{heading}</h2><p className="auth-intro">{intro}</p>{children}</section></main>
    <footer className="auth-footer"><span>© {new Date().getFullYear()} BandhanHQ. All rights reserved.</span><span>Where every wedding comes together.</span></footer>
  </div></LandingInteractions>;
}
