"use client";

import Image from "next/image";
import { LandingAccountLink, LandingSessionProvider, LandingSignInLink } from "./session-links";
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { Icon } from "./icon";

const ComingSoonContext = createContext<(topic: string) => void>(() => {});

export function LandingInteractions({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [topic, setTopic] = useState("Your wedding workspace");
  function open(nextTopic: string) { setTopic(nextTopic); dialog.current?.showModal(); }
  return <LandingSessionProvider><ComingSoonContext.Provider value={open}>{children}
    <dialog ref={dialog} className="coming-soon" aria-labelledby="coming-soon-title" aria-describedby="coming-soon-description" onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="dialog-content"><button className="icon-button dialog-close" aria-label="Close dialog" onClick={() => dialog.current?.close()}><Icon name="close" /></button><span className="icon-tile"><Icon name="calendar" size={28} /></span><p className="eyebrow">A little more to look forward to</p><h2 id="coming-soon-title">{topic} is coming soon.</h2><p id="coming-soon-description">We’re bringing BandhanHQ to life, one thoughtful detail at a time. For now, explore what your shared wedding workspace will look like.</p><button className="button button-primary" onClick={() => dialog.current?.close()}>Keep exploring <Icon name="arrow" /></button></div>
    </dialog>
  </ComingSoonContext.Provider></LandingSessionProvider>;
}

export function ComingSoonButton({ children, topic = "Your wedding workspace", className = "button button-primary" }: { children: ReactNode; topic?: string; className?: string }) {
  const open = useContext(ComingSoonContext);
  return <button type="button" className={className} onClick={() => open(topic)}>{children}</button>;
}

const navigation = [["Features", "features"], ["How It Works", "how-it-works"], ["Guest Experience", "guest-experience"], ["Finance", "finance"]] as const;
export function LandingHeader() {
  const [expanded, setExpanded] = useState(false);
  return <header className="site-header"><div className="container header-inner"><a href="#top" aria-label="BandhanHQ home" className="brand"><Image src="/landing/bandhanhq-logo.png" alt="BandhanHQ" width={705} height={195} priority /><span>Where every wedding comes together</span></a><nav className="desktop-nav" aria-label="Main navigation">{navigation.map(([label, id]) => <a href={`#${id}`} key={id}>{label}</a>)}</nav><div className="header-actions"><LandingSignInLink className="text-button login-link" /><LandingAccountLink className="button button-primary header-cta" arrow={false} /><button className="icon-button menu-button" aria-label={expanded ? "Close navigation" : "Open navigation"} aria-expanded={expanded} aria-controls="mobile-navigation" onClick={() => setExpanded(!expanded)}><Icon name={expanded ? "close" : "menu"} /></button></div></div>{expanded && <nav id="mobile-navigation" className="mobile-nav container" aria-label="Mobile navigation">{navigation.map(([label, id]) => <a href={`#${id}`} key={id} onClick={() => setExpanded(false)}>{label}</a>)}<LandingSignInLink className="text-button" onClick={() => setExpanded(false)} /><LandingAccountLink className="text-button" arrow={false} onClick={() => setExpanded(false)} /></nav>}</header>;
}

const photos = [
  { src: "/landing/haldi.jpg", event: "Haldi", title: "Haldi Ceremony", source: "Official", credit: "Official Photos", alt: "Bride in yellow surrounded by marigolds during a Haldi celebration" },
  { src: "/landing/sangeet.jpg", event: "Sangeet", title: "Sangeet Night", source: "Guest", credit: "Guest Uploads", alt: "Family members dancing together under warm Sangeet stage lights" },
  { src: "/landing/wedding.jpg", event: "Wedding", title: "The Wedding Ceremony", source: "Official", credit: "Official Photos", alt: "Bride and groom celebrating their wedding beneath a floral mandap" },
];
export function GalleryPreview() {
  const [event, setEvent] = useState("All");
  const [source, setSource] = useState("All");
  const visible = photos.filter(photo => (event === "All" || event === photo.event) && (source === "All" || source === photo.source));
  return <div className="gallery-preview"><div className="gallery-controls"><div className="filter-group" aria-label="Filter sample photos by source">{[["All", "All Photos"], ["Official", "Official Photos"], ["Guest", "Guest Uploads"]].map(([value, label]) => <button key={value} aria-pressed={source === value} className={`filter-button ${source === value ? "selected" : ""}`} onClick={() => setSource(value)}>{label}</button>)}</div><span className="sample-label">Sample gallery</span></div><div className="event-filters" aria-label="Filter sample photos by event">{["All", "Haldi", "Sangeet", "Wedding"].map(value => <button key={value} aria-pressed={event === value} className={`filter-button ${event === value ? "selected" : ""}`} onClick={() => setEvent(value)}>{value} <span>{value === "All" ? photos.length : photos.filter(photo => photo.event === value).length}</span></button>)}</div><div className="gallery-grid" aria-live="polite" aria-atomic="true">{visible.length ? visible.map(photo => <figure className="photo-card" key={photo.src}><div className="photo-image"><Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 767px) 100vw, (max-width: 1100px) 50vw, 33vw" /></div><figcaption><h3>{photo.title}</h3><p><Icon name={photo.source === "Official" ? "shield" : "photo"} size={15} />{photo.credit}</p></figcaption></figure>) : <div className="gallery-empty"><Icon name="photo" size={30} /><h3>No sample photos in this view</h3><p>Try another event or photo source.</p><button className="text-button" onClick={() => { setEvent("All"); setSource("All"); }}>View all sample photos <Icon name="arrow" size={16} /></button></div>}</div></div>;
}
