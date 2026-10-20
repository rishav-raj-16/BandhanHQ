"use client";

import Link from "next/link";
import { RemoveManager } from "./remove-manager";
import { useEffect, useState } from "react";
import { InviteForm, InvitationList } from "./team-invitations";
import { Icon } from "@/components/landing/icon";
import type { TeamRoster, Workspace } from "@/shared/wedding";

function PartnerAnchor() {
  useEffect(() => {
    // The target mounts only after the server-backed session/roster check.
    const reveal = () => { if (window.location.hash === "#partner") document.getElementById("partner")?.scrollIntoView({ block: "start", behavior: "instant" }); };
    reveal(); window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, []);
  return null;
}

export function TeamContent({ workspace, team }: { workspace: Workspace; team: TeamRoster }) {
  const [invitationRevision, setInvitationRevision] = useState(0);
  const changed = () => setInvitationRevision(value => value + 1);
  const admin = workspace.role === "ADMIN";
  const managers = team.members.filter(member => member.role === "MANAGER");
  return <div className="team-page">
    <nav className="team-breadcrumb" aria-label="Breadcrumb"><Link href="/dashboard">Dashboard</Link><span aria-hidden="true">/</span><span>Settings</span><span aria-hidden="true">/</span><span aria-current="page">Your Team</span></nav>
    <header className="team-heading"><p className="dashboard-eyebrow">Your wedding · Your people</p><h1>Your Team</h1><p>A shared celebration, with the people you trust.</p><span className="team-workspace-name">{workspace.title}</span></header>
    <div className="team-access"><Icon name="shield" size={19} /><p>{admin ? "You’re an Admin. Invite your planning team and manage their invitations here. Recipients join by signing in and explicitly accepting." : "Your team, at a glance. You have read-only access here; Bride and Groom Admins manage team membership."}</p></div>
    <section className="team-section" id="partner" aria-labelledby="team-partners-heading">
      <PartnerAnchor />
      <div className="team-section-heading"><span className="team-section-icon"><Icon name="people" size={22} /></span><div><h2 id="team-partners-heading">Bride &amp; Groom</h2><p>Two permanent Admin positions. One shared beginning.</p></div><span className="team-tag">Permanent Admins</span></div>
      <div className="team-partners">{(["BRIDE", "GROOM"] as const).map(slot => {
        const member = team.members.find(item => item.role === "ADMIN" && item.adminSlot === slot);
        const weddingName = slot === "BRIDE" ? workspace.brideName : workspace.groomName;
        return <article className={`team-partner${member ? " team-partner-joined" : ""}`} key={slot}>
          <div className="team-partner-top"><span className="team-monogram" aria-hidden="true">{[...weddingName][0]}</span><span className={`team-status${member ? " team-status-joined" : ""}`}>{member ? "Joined" : "Not joined"}</span></div>
          <p className="team-slot">{slot === "BRIDE" ? "Bride" : "Groom"} Admin</p><h3>{weddingName}</h3><p className="team-name-note">Name saved with your wedding</p>
          {member ? <div className="team-member-details"><Icon name="check" size={17} /><p>Joined organizer: <strong>{member.name ?? "Name unavailable"}</strong>{member.isYou && <span className="team-you">You</span>}<small>Active wedding membership</small></p></div> : <div className="team-member-details"><Icon name="people" size={17} /><p>No ACTIVE Admin has joined this position.<small>An invitation does not create an active membership.</small></p></div>}
          <p className="team-permanent"><Icon name="lock" size={14} />Admin positions cannot be removed or demoted.</p>
        </article>;
      })}</div>
      {admin && team.members.filter(member => member.role === "ADMIN").length < 2 && <div className="team-partner-invite"><div><h3>Bring your partner into the planning.</h3><p>Invite your {workspace.adminSlot === "BRIDE" ? "Groom" : "Bride"} Admin. The server verifies that this opposite position is available.</p></div><InviteForm kind="PARTNER" position={workspace.adminSlot === "BRIDE" ? "Groom Admin" : "Bride Admin"} onChange={changed} /></div>}
    </section>
    <section className="team-section" aria-labelledby="team-managers-heading"><div className="team-section-heading"><span className="team-section-icon"><Icon name="people" size={22} /></span><div><h2 id="team-managers-heading">Managers</h2><p>Your trusted people, helping bring the details together.</p></div></div>
      <p className="team-section-copy">Managers share operational wedding-planning access. Only Admins manage team membership.</p>
      {managers.length ? <ul className="team-roster">{managers.map(member => <li key={member.id}><span className="team-roster-avatar" aria-hidden="true"><Icon name="people" size={19} /></span><div><h3>{member.name ?? "Name unavailable"}{member.isYou && <span className="team-you">You</span>}</h3><p>Manager · Active member</p></div>{admin && <RemoveManager id={member.id} name={member.name ?? "this Manager"} />}</li>)}</ul> : <div className="team-empty"><span className="team-empty-icon"><Icon name="people" size={25} /></span><h3>No Managers have joined yet.</h3><p>{admin ? "Invite trusted family and helpers below. Invitations do not activate membership." : "Joined Managers will appear here, alongside your Bride and Groom Admins."}</p></div>}
      {team.hasMoreManagers && <p className="team-section-copy">Showing the first 50 Managers. Browsing additional roster pages is not available in this initial view.</p>}

    </section>
    {admin && <section className="team-section" aria-label="Invite Manager"><h2>Invite a Manager</h2><InviteForm kind="MANAGER" position="Manager" onChange={changed} /></section>}
    {admin && <section className="team-section" aria-labelledby="team-invitations-heading"><div className="team-section-heading"><span className="team-section-icon"><Icon name="mail" size={22} /></span><div><h2 id="team-invitations-heading">Pending Invitations</h2><p>Invitations and history · Invitation validity and email status are separate.</p></div></div><InvitationList revision={invitationRevision} /></section>}
    <p className="team-footnote"><Icon name="lock" size={15} />Your Team manages organizer access. Wedding guest invitations stay in Invitations &amp; RSVP.</p>
  </div>;
}
