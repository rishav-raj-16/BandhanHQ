"use client";

import Image from "next/image";
import { PartnerReminder } from "./partner-reminder";
import Link from "next/link";
import type { Ref, ReactNode } from "react";
import { Icon, type IconName } from "@/components/landing/icon";
import { CelebrationArtwork } from "@/components/celebration/celebration-artwork";
import { coupleInitials, formatWeddingDate, type Workspace } from "@/shared/wedding";
import "@/components/celebration/celebration.css";

const navigation: { title: string; items: { label: string; icon: IconName }[] }[] = [
  { title: "Planning", items: [{ label: "Events", icon: "calendar" }, { label: "Guests", icon: "people" }, { label: "Tasks", icon: "tasks" }] },
  { title: "Money & Vendors", items: [{ label: "Vendors", icon: "shop" }, { label: "Expenses", icon: "wallet" }] },
  { title: "Communication", items: [{ label: "Invitations & RSVP", icon: "mail" }, { label: "Live Streams", icon: "video" }] },
  { title: "Memories", items: [{ label: "Gallery", icon: "photo" }, { label: "Guest Portal", icon: "play" }] },
  { title: "Your workspace", items: [{ label: "Activity", icon: "clock" }, { label: "Settings", icon: "shield" }] },
];

function DashboardNavigation({ currentPage = "dashboard" }: { currentPage?: "dashboard" | "team" | "events" | "live-streams" } = {}) {
  return <nav aria-label="Wedding navigation">
    <p className="dashboard-nav-label">Overview</p>
    <Link href="/dashboard" className={currentPage === "dashboard" ? "dashboard-nav-current" : "dashboard-nav-link"} aria-current={currentPage === "dashboard" ? "page" : undefined}><span aria-hidden="true">▦</span>Dashboard</Link>
    {navigation.map(group => <div className="dashboard-nav-group" key={group.title}>
      <p className="dashboard-nav-label">{group.title}</p>
      {group.title === "Your workspace" && <Link href="/settings/team" className={currentPage === "team" ? "dashboard-nav-current" : "dashboard-nav-link"} aria-current={currentPage === "team" ? "page" : undefined}><Icon name="people" size={17} />Your Team</Link>}
      {group.items.map(item => item.label === "Events" || item.label === "Live Streams" ? <Link href={item.label === "Events" ? "/events" : "/live-streams"} key={item.label} className={currentPage === (item.label === "Events" ? "events" : "live-streams") ? "dashboard-nav-current" : "dashboard-nav-link"} aria-current={currentPage === (item.label === "Events" ? "events" : "live-streams") ? "page" : undefined}><Icon name={item.icon} size={17} />{item.label}</Link> : <span className="dashboard-nav-unavailable" aria-disabled="true" key={item.label}><Icon name={item.icon} size={17} />{item.label}<span className="dashboard-nav-soon">Soon</span></span>)}
    </div>)}
  </nav>;
}

function PlanningSection({ id, title, subtitle, icon, heading, description }: { id: string; title: string; subtitle: string; icon: IconName; heading: string; description: string }) {
  return <section className={`dashboard-card dashboard-section dashboard-${id}`} aria-labelledby={`${id}-heading`}>
    <header className="dashboard-card-heading"><div className="dashboard-section-title"><span className="dashboard-section-icon"><Icon name={icon} size={19} /></span><div><h2 id={`${id}-heading`}>{title}</h2><p>{subtitle}</p></div></div><span className="dashboard-soon">Coming soon</span></header>
    <div className="dashboard-empty"><span className="dashboard-empty-icon"><Icon name={icon} size={27} /></span><h3>{heading}</h3><p>{description}</p></div>
  </section>;
}

export function DashboardScreen({ workspace, name, busy, onSignOut, onReplay, keepsakeArtRef, replayButtonRef, artworkMoving = false, currentPage = "dashboard", children }: { workspace: Workspace; name: string; busy: boolean; onSignOut: () => void; onReplay?: () => void; keepsakeArtRef?: Ref<HTMLDivElement>; replayButtonRef?: Ref<HTMLButtonElement>; artworkMoving?: boolean; currentPage?: "dashboard" | "team" | "events" | "live-streams"; children?: ReactNode }) {
  const location = [workspace.city, workspace.country].filter(Boolean).join(", ");
  const role = workspace.role === "ADMIN" ? `${workspace.adminSlot === "BRIDE" ? "Bride" : "Groom"} · Administrator` : "Manager";
  return <div className="dashboard-page">
    <a className="dashboard-skip" href="#dashboard-content">Skip to {currentPage} content</a>
    <aside className="dashboard-sidebar" aria-label="Wedding sidebar">
      <Link className="dashboard-brand" href="/#top" aria-label="BandhanHQ home"><Image src="/landing/bandhanhq-logo.png" alt="BandhanHQ" width={705} height={195} priority /></Link>
      <DashboardNavigation currentPage={currentPage} />
      <p className="dashboard-sidebar-note"><Icon name="lock" size={15} />Your private wedding workspace</p>
    </aside>
    <div className="dashboard-body">
      <header className="dashboard-header">
        <div className="dashboard-header-intro"><Link className="dashboard-mobile-brand" href="/#top" aria-label="BandhanHQ home"><Image src="/landing/bandhanhq-logo.png" alt="BandhanHQ" width={705} height={195} /></Link><div className="dashboard-greeting"><p>Welcome, {name}</p><span>Here’s where your wedding comes together.</span></div></div>
        <div className="dashboard-account"><span className="dashboard-account-avatar" aria-hidden="true"><Icon name="people" size={18} /></span><span className="dashboard-account-name">{name}<small>{role}</small></span><button type="button" onClick={onSignOut} disabled={busy} className="text-button dashboard-signout">{busy ? "Signing out…" : "Sign Out"}<Icon name="arrow" size={15} /></button></div>
      </header>
      <details className="dashboard-mobile-navigation"><summary><Icon name="menu" size={20} /><span>Wedding menu</span></summary><DashboardNavigation currentPage={currentPage} /></details>
      <main className="dashboard-content" id="dashboard-content" tabIndex={-1}>
        {children ?? <>
        <section className="dashboard-identity" aria-labelledby="dashboard-heading">
          <div className="dashboard-identity-copy"><p className="dashboard-eyebrow">Your wedding · Your people</p><h1 id="dashboard-heading">{workspace.title}</h1><p className="dashboard-couple">{workspace.brideName} &amp; {workspace.groomName}</p><div className="dashboard-identity-meta"><span><Icon name="calendar" size={17} />{formatWeddingDate(workspace.weddingDate)}</span>{location && <span className="dashboard-location"><span aria-hidden="true">◇</span>{location}</span>}</div></div>
          <div className="dashboard-identity-seal" aria-hidden="true"><span className="dashboard-seal-ornament">✧</span><strong>{coupleInitials(workspace.brideName, workspace.groomName)}</strong><span>A shared beginning</span></div>
        </section>
        <PartnerReminder workspace={workspace}><section className="dashboard-notice" aria-label="Planning features status"><span className="dashboard-notice-icon"><Icon name="shield" size={21} /></span><div><h2>A place for every detail.</h2><p>Your wedding details are saved. Planning features are on their way.</p></div><span className="dashboard-status-label">Your workspace is ready</span></section></PartnerReminder>
        <div className="dashboard-columns">
          <div className="dashboard-main-column">
            <section className="dashboard-card dashboard-section" aria-labelledby="events-heading"><header className="dashboard-card-heading"><div className="dashboard-section-title"><span className="dashboard-section-icon"><Icon name="calendar" size={19} /></span><div><h2 id="events-heading">Wedding Events</h2><p>Every function, brought together</p></div></div><Link href="/events" className="text-button">Open Events →</Link></header><div className="dashboard-empty"><span className="dashboard-empty-icon"><Icon name="calendar" size={27} /></span><h3>A place for every celebration.</h3><p>Create and manage ceremonies, dates and venue details in Events. Manage YouTube links in Live Streams.</p><Link href="/events">Plan your events →</Link></div></section>
            <PlanningSection id="tasks" title="Tasks" subtitle="The details that make the day" icon="tasks" heading="Great plans begin with small details." description="Shared tasks and assignments will help your planning team stay in step. Task management is coming soon." />
            <section className="dashboard-card dashboard-finances" aria-labelledby="finances-heading"><header className="dashboard-card-heading"><div className="dashboard-section-title"><span className="dashboard-section-icon"><Icon name="wallet" size={19} /></span><div><h2 id="finances-heading">Finances</h2><p>Recorded payments &amp; commitments</p></div></div><span className="dashboard-soon">Coming soon</span></header><div className="dashboard-finance-labels"><div><span>Total Spent</span><small>Not available yet</small></div><div><span>Total Payable</span><small>Not available yet</small></div><div><span>Total Commitment</span><small>Not available yet</small></div></div><div className="dashboard-empty dashboard-finance-empty"><h3>Clarity for every commitment.</h3><p>Vendor commitments and recorded payments will appear here once financial tracking is available.</p></div><p className="dashboard-finance-note"><Icon name="lock" size={14} />BandhanHQ records payments; it does not transfer money.</p></section>
          </div>
          <div className="dashboard-support-column">
            <section className="dashboard-keepsake" aria-labelledby="keepsake-heading"><div className="dashboard-keepsake-content"><div ref={keepsakeArtRef} className="dashboard-keepsake-art" style={{ visibility: artworkMoving ? "hidden" : "visible" }} aria-hidden="true"><CelebrationArtwork animate={false} /></div><div><p className="dashboard-eyebrow">A moment to keep</p><h2 id="keepsake-heading">Your Beautiful Beginning</h2><p>Relive the moment your wedding journey began.</p></div></div><button ref={replayButtonRef} type="button" onClick={onReplay} disabled={busy || !onReplay} className="dashboard-replay"><Icon name="play" size={16} />Replay Celebration</button></section>
            <PlanningSection id="rsvp" title="Guest RSVP" subtitle="Responses for each event" icon="people" heading="A warm welcome for your people." description="Event-by-event guest responses will appear here when invitations and RSVP are available." />
            <PlanningSection id="vendors" title="Vendors" subtitle="The people behind the celebration" icon="shop" heading="Your trusted team, in one place." description="Vendor details and commitments will have a home here. Vendor management is coming soon." />
            <section className="dashboard-guest-preview" aria-labelledby="guest-preview-heading"><Icon name="photo" size={23} /><h2 id="guest-preview-heading">See what your guests see.</h2><p>A preview of your guest experience will be available when the guest portal is ready.</p><span className="dashboard-soon">Guest preview · Coming soon</span></section>
            <PlanningSection id="activity" title="Recent Activity" subtitle="Your wedding’s shared story" icon="clock" heading="Stay connected to the details." description="Wedding updates will appear here as activity history becomes available." />
          </div>
        </div>
        </>}
        <footer className="dashboard-footer"><span>BandhanHQ</span><span>Made for the moments that bring us together.</span></footer>
      </main>
    </div>
  </div>;
}
