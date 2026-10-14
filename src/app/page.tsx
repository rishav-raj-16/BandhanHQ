import Image from "next/image";
import Link from "next/link";
import { ComingSoonButton, GalleryPreview, LandingHeader, LandingInteractions } from "@/components/landing/interactions";
import { Icon, type IconName } from "@/components/landing/icon";

const features: { icon: IconName; title: string; description: string; label: string }[] = [
  { icon: "calendar", title: "Events", description: "From Haldi to the farewell brunch. Bring every date, venue, guest assignment, and YouTube Live link into one multi-event schedule.", label: "Multi-event schedule" },
  { icon: "people", title: "Guests", description: "One family and party guest list. Keep event invitations, invited counts, RSVP responses, and invitation status beautifully organized.", label: "Guest directory & RSVP" },
  { icon: "tasks", title: "Tasks", description: "Give every little detail an owner. Share responsibilities with assignees, priorities, due dates, and optional event links.", label: "Team task management" },
  { icon: "shop", title: "Vendors", description: "Keep your vendor details, agreed amounts, recorded payments, and remaining balances together. Fewer follow-ups, more clarity.", label: "Vendor commitments" },
  { icon: "wallet", title: "Expenses", description: "See what’s paid, what’s payable, and what’s coming up. Track standalone expenses without setting a rigid wedding budget.", label: "Financial oversight" },
  { icon: "mail", title: "Invitations & RSVP", description: "Share invitations by email. Guests open their secure family link and respond to each invited event, without creating an account.", label: "Account-free guest access" },
  { icon: "video", title: "Live Streams", description: "Let faraway family be part of the moment. Share organizer-provided YouTube Live links through the guest experience.", label: "YouTube Live integration" },
  { icon: "photo", title: "Gallery", description: "A home for the official portraits and the candid moments. Bring Official Photos and Guest Uploads together in event-based albums.", label: "Wedding memories" },
];
const problems: { icon: IconName; title: string; description: string; solution: string; solutionIcon: IconName }[] = [
  { icon: "chat", title: "Planning scattered across family chats", description: "Updates, responsibilities, and decisions get lost between dozens of messages.", solution: "Shared tasks with clear assignees, priorities, deadlines, and event links.", solutionIcon: "tasks" },
  { icon: "people", title: "RSVPs scattered across calls and messages", description: "Changing plans make attendance difficult to track across different events.", solution: "Event-level RSVP through secure invitation links. No guest account needed.", solutionIcon: "mail" },
  { icon: "wallet", title: "Vendor payments living in spreadsheets", description: "Agreed amounts, payments, and pending dues are rarely all in one place.", solution: "Vendor commitments, payment history, expenses, and upcoming dues together.", solutionIcon: "check" },
  { icon: "photo", title: "Wedding photos scattered across phones", description: "The best candid moments stay in camera rolls and forgotten group chats.", solution: "One event-based gallery for Official Photos and Guest Uploads.", solutionIcon: "photo" },
];
const steps = [
  ["Create your wedding", "Set your wedding details and bring your multi-day celebration into one workspace.", "Your celebration, organized"],
  ["Invite your planning team", "Bride and groom invite trusted family members and helpers to join as Managers.", "Bring your people together"],
  ["Organize everything together", "Manage events, guests, tasks, vendors, payments, and invitations in one place.", "One shared workspace"],
  ["Share the guest experience", "Send invitation links, collect event-level RSVPs, and share live streams and memories.", "Make every guest feel included"],
];

function SectionHeading({ eyebrow, title, description, centered = false }: { eyebrow: string; title: string; description?: string; centered?: boolean }) {
  return <div className={`section-heading ${centered ? "centered" : ""}`}><p className="eyebrow">{eyebrow}</p><h2>{title}</h2>{description && <p className="section-description">{description}</p>}</div>;
}

function WorkspacePreview() {
  return <div className="workspace-preview panel" aria-label="Illustrative wedding workspace">
    <div className="workspace-top"><div className="couple-identity"><span className="avatar couple-avatar">P&R</span><div><h3>Palak & Rishav’s Wedding</h3><p>Udaipur · 4-day celebration</p></div></div><span className="badge badge-gold"><Icon name="clock" size={13} />In 87 days</span></div>
    <div className="preview-metrics"><div><span>Guests</span><strong>480 invited</strong><small>392 confirmed RSVPs</small></div><div><span>Tasks</span><strong>34 pending</strong><small>8 due this week</small></div><div><span>Total Spent</span><strong>₹42.8L</strong><small>Recorded payments</small></div></div>
    <div className="next-event"><div className="row-between"><span className="eyebrow">Next upcoming event</span><span className="badge badge-gold">Day 2</span></div><h4>Mehendi & Sangeet</h4><p><Icon name="calendar" size={15} />14 December · 6:30 PM</p><p>The Oberoi · Grand Ballroom</p><div className="event-assignee"><span>Family leads</span><strong>Chachi & Priya</strong></div></div>
    <div className="payment-notice"><span className="icon-tile"><Icon name="wallet" /></span><div><strong>Decor & Florals</strong><span>₹3,50,000 due in 3 days</span></div><ComingSoonButton topic="Payment recording" className="button button-small">Record Payment</ComingSoonButton></div>
    <div className="row-between workspace-bottom"><span className="team-status"><span className="status-dot" />4 Managers helping plan</span><div className="avatar-stack" aria-hidden="true"><span>P</span><span>R</span><span>C</span><span>+1</span></div></div><span className="sample-label">Sample workspace · illustrative data</span>
  </div>;
}

function TeamPreview() {
  const team = [
    { initial: "P", name: "Palak", description: "Bride · Wedding & Manager administration", role: "Admin" },
    { initial: "R", name: "Rishav", description: "Groom · Wedding & Manager administration", role: "Admin" },
    { initial: "U", name: "Uncle Rajesh", description: "Helping with guests, vendors, and tasks", role: "Manager" },
    { initial: "P", name: "Priya", description: "Helping with events and shared responsibilities", role: "Manager" },
  ];
  return <div className="panel team-preview"><div className="panel-heading"><div><h3>Your wedding, your people</h3><p>One team. Clear roles. Shared responsibility.</p></div><span className="badge badge-gold">Sample team</span></div>{team.map((person, index) => <div className="team-row" key={person.name}><span className={`avatar avatar-${index}`}>{person.initial}</span><div><h4>{person.name}</h4><p>{person.description}</p></div><span className={`badge ${person.role === "Admin" ? "badge-plum" : "badge-gold"}`}>{person.role}</span></div>)}</div>;
}

function GuestPreview() {
  const shortcuts: { icon: IconName; label: string }[] = [
    { icon: "calendar", label: "View Events" },
    { icon: "check", label: "RSVP" },
    { icon: "video", label: "Watch Live" },
    { icon: "photo", label: "Upload Photos" },
    { icon: "photo", label: "View Gallery" },
  ];
  return <div className="guest-preview panel" aria-label="Illustrative guest invitation">
    <div className="guest-cover"><span className="guest-cover-label">Celebration of Togetherness</span><h3>Palak & Rishav</h3><p>Udaipur</p></div>
    <div className="guest-body">
      <div className="guest-rsvp">
        <div className="row-between"><h4>Your RSVP</h4><span className="badge badge-gold">No account required</span></div>
        <p className="guest-rsvp-event">Mehendi & Sundowner</p>
        <div className="guest-rsvp-options"><ComingSoonButton topic="Guest RSVP" className="guest-attending">Attending (2 Guests)</ComingSoonButton><ComingSoonButton topic="Guest RSVP" className="guest-decline">Decline</ComingSoonButton></div>
        <p className="guest-rsvp-status"><Icon name="check" size={14} />Attending Mehendi & Sundowner</p>
      </div>
      <div className="guest-events"><h4>Invited Events</h4>
        <div className="guest-event"><strong>1. Mehendi & Sundowner</strong><span>Dec 14, 4:00 PM</span></div>
        <div className="guest-event"><strong>2. Sangeet Night</strong><span>Dec 14, 7:30 PM</span></div>
        <div className="guest-event"><strong>3. Wedding Ceremony</strong><span>Dec 15, 10:00 AM</span></div>
      </div>
      <div className="guest-shortcuts">{shortcuts.map(({ icon, label }) => <ComingSoonButton key={label} topic={`Guest experience: ${label}`} className="guest-shortcut"><Icon name={icon} size={16} />{label}</ComingSoonButton>)}<ComingSoonButton topic="Invitation download" className="guest-download"><Icon name="download" size={14} />Download Invitation</ComingSoonButton></div>
      <span className="sample-label">Sample guest experience · illustrative data</span>
    </div>
  </div>;
}

export default function Home() {
  return <LandingInteractions>
    <a className="skip-link" href="#main-content">Skip to content</a><LandingHeader />
    <main id="main-content">
      <section id="top" className="hero section"><div className="container hero-grid"><div className="hero-copy"><span className="hero-badge"><Icon name="shield" size={16} />Built for Indian weddings</span><h1>Plan the whole wedding.<br /><span>Together.</span></h1><p className="hero-description">BandhanHQ brings your events, guests, tasks, vendors, expenses, invitations, and memories into one shared wedding workspace.</p><div className="hero-actions"><Link href="/signup" className="button button-primary">Start Your Wedding <Icon name="arrow" size={18} /></Link><a className="button button-secondary" href="#how-it-works"><Icon name="play" size={19} />See How It Works</a></div><div className="hero-benefits"><span><Icon name="calendar" size={15} />Multi-event planning</span><span><Icon name="people" size={15} />Shared family workspace</span><span><Icon name="lock" size={15} />No guest accounts</span></div></div><WorkspacePreview /></div></section>
      <section className="section reality-section"><div className="container"><SectionHeading eyebrow="The reality of Indian weddings" title="Indian weddings are majestic. Managing them shouldn’t be chaotic." description="Multiple events, hundreds of guests, family chats, scattered spreadsheets, and a dozen vendor contracts. Bring the moving pieces together, so you can be present for the moments that matter." /><div className="problem-grid">{problems.map(problem => <article className="problem-card" key={problem.title}><div className="problem-title"><span className="icon-tile"><Icon name={problem.icon} /></span><h3>{problem.title}</h3></div><p>{problem.description}</p><div className="solution"><span>THE BANDHANHQ WAY</span><p><Icon name={problem.solutionIcon} size={18} />{problem.solution}</p></div></article>)}</div></div></section>
      <section id="features" className="section features-section"><div className="container"><SectionHeading eyebrow="The whole celebration, in one place" title="Everything required to run a 3-day or 7-day celebration." description="Thoughtful tools for the details. A little more room for the joy." centered /><div className="feature-grid">{features.map(feature => <article className="feature-card" key={feature.title}><span className="icon-tile"><Icon name={feature.icon} size={25} /></span><h3>{feature.title}</h3><p>{feature.description}</p><span className="feature-label">{feature.label}</span></article>)}</div></div></section>
      <section id="how-it-works" className="section how-section"><div className="container"><SectionHeading eyebrow="A thoughtful beginning" title="How It Works" description="From the first auspicious date to the final send-off, in four simple steps." centered /><div className="steps-grid">{steps.map(([title, description, label], index) => <article className="step-card" key={title}><span className="step-number">0{index + 1}</span><h3>{title}</h3><p>{description}</p><span className="step-label">{label}<Icon name="arrow" size={15} /></span></article>)}</div></div></section>
      <section className="section family-section"><div className="container split-grid"><div><SectionHeading eyebrow="Made for your people" title="Delegation without friction. Dignity without micromanagement." description="Keep the family aligned without another group chat. Bride and groom remain Admins, while trusted family members join as Managers to help coordinate the celebration." /><div className="detail-callout"><Icon name="shield" size={25} /><div><h3>Simple roles. Shared trust.</h3><p>Admins and Managers share operational access. Only Admins manage Manager access.</p></div></div></div><TeamPreview /></div></section>
      <section id="guest-experience" className="section guest-section"><div className="container split-grid guest-grid"><GuestPreview /><div><SectionHeading eyebrow="A warm welcome, before they arrive" title="A thoughtful wedding experience in every guest’s pocket." description="No app downloads. No accounts. Just a personalized invitation link with invited events, event-level RSVP, YouTube Live streams, and wedding memories." /><div className="detail-list"><div><span className="icon-tile"><Icon name="video" /></span><div><h3>Bring faraway family closer</h3><p>Share your YouTube Live links, so they can celebrate with you from wherever they are.</p></div></div><div><span className="icon-tile"><Icon name="photo" /></span><div><h3>Every perspective, one gallery</h3><p>Guests can view ready photos across your wedding albums. Guest Uploads bring more memories into the collection.</p></div></div><div><span className="icon-tile"><Icon name="mail" /></span><div><h3>An invitation that keeps things simple</h3><p>One family link, clear invited-event details, and an RSVP for each event.</p></div></div></div></div></div></section>
      <section id="finance" className="section finance-section"><div className="container"><SectionHeading eyebrow="Financial clarity" title="Track every commitment without the spreadsheet anxiety." description="Vendor commitments, recorded payments, standalone expenses, and upcoming dues. A clear picture of your wedding finances, without a fixed budget cap." /><div className="finance-preview panel"><div className="finance-metrics"><div><span>Total Spent</span><strong>₹42,80,000</strong><small>Paid across vendors & expenses</small></div><div><span>Total Payable</span><strong>₹17,20,000</strong><small>Remaining commitments</small></div><div><span>Total Financial Commitment</span><strong>₹60,00,000</strong><small>Total Spent + Total Payable</small></div></div><div className="finance-table-wrap" role="region" aria-label="Sample vendor finances, scroll horizontally on smaller screens" tabIndex={0}><table><caption>Sample vendor records · part of the overall financial summary</caption><thead><tr><th scope="col">Vendor & Deliverable</th><th scope="col">Agreed Amount</th><th scope="col">Paid</th><th scope="col">Remaining</th><th scope="col">Status</th></tr></thead><tbody><tr><th scope="row">The Palace Hotel<span>Venue & catering</span></th><td>₹28,00,000</td><td>₹20,00,000</td><td>₹8,00,000</td><td><span className="badge badge-gold">Partially paid</span></td></tr><tr><th scope="row">ShutterStories<span>Photography & film</span></th><td>₹7,50,000</td><td>₹4,00,000</td><td>₹3,50,000</td><td><span className="badge badge-plum">Payment pending</span></td></tr><tr><th scope="row">Royal Decorators<span>Stage & florals</span></th><td>₹11,00,000</td><td>₹6,50,000</td><td>₹4,50,000</td><td><span className="badge badge-gold">Due soon</span></td></tr></tbody></table></div><div className="finance-note"><Icon name="wallet" /><p>Know what’s coming up. BandhanHQ records payments; it doesn’t process money transfers.</p><span className="sample-label">Illustrative data</span></div></div></div></section>
      <section id="gallery" className="section gallery-section"><div className="container"><SectionHeading eyebrow="Your shared memory vault" title="Every smile captured. Official and candid." description="The portraits you’ll frame. The moments you almost missed. Wedding memories, beautifully organized by event." /><GalleryPreview /></div></section>
      <section className="closing-section"><div className="container closing-content"><p className="eyebrow">For the celebration. For your people.</p><h2>Make your wedding unforgettable.<br /><span>Leave the chaos behind.</span></h2><p>Bring your events, people, responsibilities, and memories into one shared wedding workspace.</p><Link href="/signup" className="button button-light">Start Your Wedding <Icon name="arrow" size={18} /></Link><span className="closing-note">Less chasing the details. More being in the moment.</span></div></section>
    </main>
    <footer className="site-footer"><div className="container"><div className="footer-main"><div className="footer-brand"><a href="#top" aria-label="BandhanHQ home"><Image src="/landing/bandhanhq-logo.png" alt="BandhanHQ" width={705} height={195} /></a><h3>Where every wedding<br />comes together.</h3><p>Thoughtful planning for multi-day celebrations and the people who make them special.</p></div><nav aria-label="Explore BandhanHQ"><h3>Explore</h3><a href="#features">Features</a><a href="#how-it-works">How It Works</a><a href="#guest-experience">Guest Experience</a><a href="#finance">Financial Tracking</a><a href="#gallery">Wedding Gallery</a></nav><nav aria-label="BandhanHQ information"><h3>BandhanHQ</h3><ComingSoonButton topic="About BandhanHQ" className="footer-link">About us</ComingSoonButton><ComingSoonButton topic="Contact information" className="footer-link">Contact</ComingSoonButton><ComingSoonButton topic="Our privacy policy" className="footer-link">Privacy</ComingSoonButton><ComingSoonButton topic="Our terms of use" className="footer-link">Terms</ComingSoonButton></nav><div className="footer-message"><span className="icon-tile"><Icon name="people" size={25} /></span><h3>A wedding takes a village.<br />Give yours a shared workspace.</h3><Link href="/signup" className="footer-start">Start your wedding <Icon name="arrow" size={17} /></Link></div></div><div className="footer-bottom"><p>© {new Date().getFullYear()} BandhanHQ. All rights reserved.</p><span>Made for multi-day, multi-generational celebrations.</span><a href="#top">Back to top ↑</a></div></div></footer>
  </LandingInteractions>;
}
