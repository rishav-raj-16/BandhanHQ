"use client";

import Image from "next/image";
import { DashboardOverview } from "./overview";
import type { DashboardOverviewData, DashboardSamples } from "@/shared/dashboard";
import Link from "next/link";
import type { Ref, ReactNode } from "react";
import { Icon, type IconName } from "@/components/landing/icon";
import { CelebrationArtwork } from "@/components/celebration/celebration-artwork";
import { coupleInitials, formatWeddingDate, type Workspace } from "@/shared/wedding";
import "@/components/celebration/celebration.css";
import "./overview.css";

const navigation: { title: string; items: { label: string; icon: IconName }[] }[] = [
  { title: "Planning", items: [{ label: "Events", icon: "calendar" }, { label: "Guests", icon: "people" }, { label: "Tasks", icon: "tasks" }] },
  { title: "Money & Vendors", items: [{ label: "Vendors", icon: "shop" }, { label: "Expenses", icon: "wallet" }] },
  { title: "Communication", items: [{ label: "Invitations & RSVP", icon: "mail" }, { label: "Live Streams", icon: "video" }] },
  { title: "Memories", items: [{ label: "Gallery", icon: "photo" }, { label: "Guest Portal", icon: "play" }] },
  { title: "Your workspace", items: [{ label: "Activity", icon: "clock" }, { label: "Settings", icon: "shield" }] },
];

function DashboardNavigation({ currentPage = "dashboard" }: { currentPage?: "dashboard" | "team" | "events" | "live-streams" | "tasks" | "guests" | "invitations" } = {}) {
  return <nav aria-label="Wedding navigation">
    <p className="dashboard-nav-label">Overview</p>
    <Link href="/dashboard" className={currentPage === "dashboard" ? "dashboard-nav-current" : "dashboard-nav-link"} aria-current={currentPage === "dashboard" ? "page" : undefined}><span aria-hidden="true">▦</span>Dashboard</Link>
    {navigation.map(group => <div className="dashboard-nav-group" key={group.title}>
      <p className="dashboard-nav-label">{group.title}</p>
      {group.title === "Your workspace" && <Link href="/settings/team" className={currentPage === "team" ? "dashboard-nav-current" : "dashboard-nav-link"} aria-current={currentPage === "team" ? "page" : undefined}><Icon name="people" size={17} />Your Team</Link>}
      {group.items.map(item => item.label === "Guests" || item.label === "Invitations & RSVP" ? <Link href={item.label === "Guests" ? "/guests" : "/invitations"} key={item.label} className={currentPage === (item.label === "Guests" ? "guests" : "invitations") ? "dashboard-nav-current" : "dashboard-nav-link"} aria-current={currentPage === (item.label === "Guests" ? "guests" : "invitations") ? "page" : undefined}><Icon name={item.icon} size={17} />{item.label}</Link> : item.label === "Events" || item.label === "Live Streams" || item.label === "Tasks" ? <Link href={item.label === "Tasks" ? "/tasks" : item.label === "Events" ? "/events" : "/live-streams"} key={item.label} className={currentPage === (item.label === "Tasks" ? "tasks" : item.label === "Events" ? "events" : "live-streams") ? "dashboard-nav-current" : "dashboard-nav-link"} aria-current={currentPage === (item.label === "Tasks" ? "tasks" : item.label === "Events" ? "events" : "live-streams") ? "page" : undefined}><Icon name={item.icon} size={17} />{item.label}</Link> : <span className="dashboard-nav-unavailable" aria-disabled="true" key={item.label}><Icon name={item.icon} size={17} />{item.label}<span className="dashboard-nav-soon">Soon</span></span>)}
    </div>)}
  </nav>;
}

export function DashboardScreen({ workspace, name, busy, onSignOut, onReplay, keepsakeArtRef, replayButtonRef, artworkMoving = false, currentPage = "dashboard", children, previewData, samples, previewControls }: { workspace: Workspace; name: string; busy: boolean; onSignOut: () => void; onReplay?: () => void; keepsakeArtRef?: Ref<HTMLDivElement>; replayButtonRef?: Ref<HTMLButtonElement>; artworkMoving?: boolean; currentPage?: "dashboard" | "team" | "events" | "live-streams" | "tasks" | "guests" | "invitations"; children?: ReactNode; previewData?: DashboardOverviewData; samples?: DashboardSamples; previewControls?: ReactNode }) {
  const location = [workspace.city, workspace.country].filter(Boolean).join(", ");
  const role = workspace.role === "ADMIN" ? `${workspace.adminSlot === "BRIDE" ? "Bride" : "Groom"} · Administrator` : "Manager";
  return <div className={`dashboard-page${currentPage === "dashboard" ? " dashboard-home" : ""}`}>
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
        {previewData ? <aside className="dashboard-preview-banner"><strong>Design preview · Sample data</strong><p>Illustrative figures only. Nothing here changes your wedding records.</p><Link href="/dashboard">Back to your Dashboard →</Link>{previewControls}</aside> : <div className="overview-page-intro"><span>YOUR PLANNING HOME</span>{process.env.NODE_ENV === "development" && <Link href="/dashboard/design-preview" prefetch={false}>View populated design preview ↗</Link>}</div>}
        <section className="dashboard-identity" aria-labelledby="dashboard-heading">
          <div className="dashboard-identity-copy"><p className="dashboard-eyebrow">Your wedding · Your people</p><h1 id="dashboard-heading">{workspace.title}</h1><p className="dashboard-couple">{workspace.brideName} &amp; {workspace.groomName}</p><div className="dashboard-identity-meta"><span><Icon name="calendar" size={17} />{formatWeddingDate(workspace.weddingDate)}</span>{location && <span className="dashboard-location"><span aria-hidden="true">◇</span>{location}</span>}</div></div>
          <div className="dashboard-identity-seal" aria-hidden="true"><span className="dashboard-seal-ornament">✧</span><strong>{coupleInitials(workspace.brideName, workspace.groomName)}</strong><span>A shared beginning</span></div>
        </section>
        <DashboardOverview workspace={workspace} previewData={previewData} samples={samples}>
            <section className="dashboard-keepsake" aria-labelledby="keepsake-heading"><div className="dashboard-keepsake-content"><div ref={keepsakeArtRef} className="dashboard-keepsake-art" style={{ visibility: artworkMoving ? "hidden" : "visible" }} aria-hidden="true"><CelebrationArtwork animate={false} /></div><div><p className="dashboard-eyebrow">A moment to keep</p><h2 id="keepsake-heading">Your Beautiful Beginning</h2><p>Relive the moment your wedding journey began.</p></div></div><button ref={replayButtonRef} type="button" onClick={onReplay} disabled={busy || !onReplay} className="dashboard-replay"><Icon name="play" size={16} />Replay Celebration</button></section>
        </DashboardOverview>
        </>}
        <footer className="dashboard-footer"><span>BandhanHQ</span><span>Made for the moments that bring us together.</span></footer>
      </main>
    </div>
  </div>;
}
