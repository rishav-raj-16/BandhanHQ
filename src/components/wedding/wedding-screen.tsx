"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { coupleInitials, formatWeddingDate, suggestedWeddingTitle, weddingInput, type WeddingField, type WeddingInput, type WeddingResult, type Workspace } from "@/shared/wedding";

export function WeddingShell({ name, busy, onSignOut, children }: { name: string; busy: boolean; onSignOut: () => void; children: ReactNode }) {
  return <div className="wedding-page">
    <header className="welcome-header"><Link href="/#top" aria-label="BandhanHQ home"><Image src="/landing/bandhanhq-logo.png" alt="BandhanHQ" width={705} height={195} priority /></Link><div className="welcome-account"><span className="welcome-name">{name}<small>Signed in</small></span><button type="button" className="text-button welcome-signout" disabled={busy} onClick={onSignOut}>{busy ? "Signing out…" : "Sign Out"}<span aria-hidden="true">→</span></button></div></header>
    <main className="wedding-main">{children}</main>
    <footer className="welcome-footer"><span>© {new Date().getFullYear()} BandhanHQ. All rights reserved.</span><span>Made for the moments that bring us together.</span></footer>
  </div>;
}

export function WeddingSetup({ name, submit }: { name: string; submit: (input: unknown) => Promise<WeddingResult> }) {
  const [values, setValues] = useState<Omit<WeddingInput, "adminSlot"> & { adminSlot: WeddingInput["adminSlot"] | "" }>({ adminSlot: "", brideName: "", groomName: "", title: "", weddingDate: "", city: "", country: "" });
  const [customTitle, setCustomTitle] = useState(false);
  const suggestionVersion = useRef(0);
  const [result, setResult] = useState<WeddingResult | null>(null);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = result && !result.ok ? result.fields : undefined;
  function update(field: WeddingField, value: string) {
    setValues(previous => {
      const next = { ...previous, [field]: value };
      if (!customTitle && (field === "brideName" || field === "groomName")) next.title = suggestedWeddingTitle(next.brideName, next.groomName, suggestionVersion.current);
      return next;
    });
    setResult(null);
  }
  function showFailure(failure: WeddingResult) {
    setResult(failure);
    if (!failure.ok && failure.fields) {
      const first = Object.keys(failure.fields)[0];
      const control = formRef.current?.elements.namedItem(first);
      if (control instanceof HTMLElement) control.focus();
      else if (first === "adminSlot") formRef.current?.querySelector<HTMLInputElement>('input[name="adminSlot"]')?.focus();
    }
  }
  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const parsed = weddingInput.safeParse(values);
    if (!parsed.success) {
      const fields: Partial<Record<WeddingField, string>> = {};
      for (const issue of parsed.error.issues) fields[issue.path[0] as WeddingField] ??= issue.message;
      showFailure({ ok: false, message: "Please check the highlighted details.", fields }); return;
    }
    submitting.current = true; setBusy(true); setResult(null);
    try {
      const response = await submit(parsed.data);
      if (response.ok) { setResult(response); window.location.replace("/dashboard"); return; }
      showFailure(response);
    } catch { showFailure({ ok: false, message: "Unable to reach the service. Your details are still here; please try again." }); }
    submitting.current = false; setBusy(false);
  }
  function field(fieldName: Exclude<WeddingField, "adminSlot">, label: string, options: { type?: string; required?: boolean; placeholder?: string; maxLength?: number } = {}) {
    return <div className="wedding-field"><label htmlFor={`wedding-${fieldName}`}>{label}{options.required && <span aria-hidden="true"> *</span>}</label><input id={`wedding-${fieldName}`} name={fieldName} value={values[fieldName]} type={options.type ?? "text"} required={options.required} maxLength={options.maxLength} placeholder={options.placeholder} autoComplete="off" aria-invalid={!!errors?.[fieldName]} aria-describedby={errors?.[fieldName] ? `${fieldName}-error` : undefined} onChange={event => { if (fieldName === "title") setCustomTitle(true); update(fieldName, event.target.value); }} />{errors?.[fieldName] && <p className="wedding-field-error" id={`${fieldName}-error`}>{errors[fieldName]}</p>}</div>;
  }
  return <section className="wedding-card" aria-labelledby="wedding-heading">
    <div className="wedding-card-content"><p className="wedding-eyebrow">✧ Your Wedding · Getting Started</p><h1 id="wedding-heading">Let’s set up your wedding.</h1><p className="wedding-lead">Tell us a little about your big day. We’ll bring the essentials together in your own wedding workspace.</p><p className="wedding-note">Just the essentials for now. Planning details can come later.</p>
      <form ref={formRef} noValidate onSubmit={submitForm} className="wedding-form" aria-busy={busy}>
        <fieldset disabled={busy}>
          <fieldset className="wedding-role-group" aria-describedby={`role-help${errors?.adminSlot ? " adminSlot-error" : ""}`} aria-invalid={!!errors?.adminSlot}>
            <legend>Who are you in this celebration? <span aria-hidden="true">*</span></legend><p id="role-help">Choose your permanent Admin seat. The other seat is reserved for your partner.</p>
            <div className="wedding-grid">{(["BRIDE", "GROOM"] as const).map(slot => <label className={`wedding-role ${values.adminSlot === slot ? "selected" : ""}`} key={slot}><input type="radio" name="adminSlot" value={slot} checked={values.adminSlot === slot} onChange={() => update("adminSlot", slot)} required /><span className="wedding-role-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">{slot === "BRIDE" ? <>{[0, 60, 120, 180, 240, 300].map(angle => <ellipse key={angle} cx="12" cy="6.5" rx="2.4" ry="3.5" transform={`rotate(${angle} 12 12)`} />)}<circle cx="12" cy="12" r="2" /></> : <><path d="M4 7 8 11 12 4 16 11 20 7 18 17H6Z" /><path d="M6 20h12M6 17h12" /></>}</svg></span><span><strong>I’m the {slot === "BRIDE" ? "Bride" : "Groom"}</strong><small>Wedding Administrator</small></span></label>)}</div>
            {errors?.adminSlot && <p id="adminSlot-error" className="wedding-field-error">{errors.adminSlot}</p>}
            {values.adminSlot && <p className="wedding-role-context">Signed in as {name}. Your partner’s Admin seat will remain vacant until they accept an invitation.</p>}
          </fieldset>
          <section className="wedding-section" aria-labelledby="couple-heading"><h2 id="couple-heading">The Couple</h2><div className="wedding-grid">{field("brideName", "Bride’s name", { required: true, placeholder: "e.g. Palak", maxLength: 120 })}{field("groomName", "Groom’s name", { required: true, placeholder: "e.g. Rishav", maxLength: 120 })}</div></section>
          <div className="wedding-section">{field("title", "Wedding workspace name", { required: true, maxLength: 160, placeholder: "Name your wedding workspace" })}<div className="wedding-title-help"><p>A name for your shared space. Use our suggestion or make it your own.</p><button type="button" className="text-button" disabled={!values.brideName.trim() || !values.groomName.trim()} onClick={() => { suggestionVersion.current = (suggestionVersion.current + 1) % 3; setCustomTitle(false); update("title", suggestedWeddingTitle(values.brideName, values.groomName, suggestionVersion.current)); }}>Try another name ↻</button></div></div>
          <div className="wedding-section">{field("weddingDate", "Main wedding date", { required: true, type: "date" })}<p className="wedding-help">Choose your main wedding day. Other ceremonies can be added later.</p></div>
          <section className="wedding-location wedding-section" aria-labelledby="location-heading"><h2 id="location-heading">Wedding destination <small>(Optional)</small></h2><p className="wedding-help">A city or region is enough. No venue addresses needed right now.</p><div className="wedding-grid">{field("city", "City or region", { placeholder: "e.g. Jaipur", maxLength: 120 })}{field("country", "Country", { placeholder: "e.g. India", maxLength: 120 })}</div></section>
          <div className="wedding-summary"><span className="wedding-monogram" aria-hidden="true">{coupleInitials(values.brideName, values.groomName)}</span><div><strong>{values.title.trim() || "Your wedding workspace"}</strong><p>{[values.city.trim(), values.country.trim(), values.weddingDate && formatWeddingDate(values.weddingDate)].filter(Boolean).join(" · ") || "Your details will appear here"}</p></div></div>
          {result && !result.ok && <p className="wedding-error" role="alert">{result.message}</p>}
          <div className="wedding-actions"><Link href="/auth-check" className="text-button">← Back to Welcome</Link><button className="button button-primary" type="submit" disabled={busy}>{busy ? "Creating your workspace…" : "Create My Wedding"}<span aria-hidden="true">→</span></button></div>
          {result?.ok && <p role="status" className="wedding-status">Your workspace is ready. Opening it now…</p>}
        </fieldset>
      </form>
    </div>
  </section>;
}

export function WeddingWorkspace({ workspace }: { workspace: Workspace }) {
  return <section className="wedding-card workspace-card" aria-labelledby="workspace-heading"><div className="wedding-card-content"><p className="wedding-eyebrow">Your Wedding Workspace</p><h1 id="workspace-heading">{workspace.title}</h1><p className="wedding-lead">Your wedding workspace is ready.</p><div className="workspace-details"><p className="workspace-couple">{workspace.brideName} &amp; {workspace.groomName}</p><p>{formatWeddingDate(workspace.weddingDate)}</p>{(workspace.city || workspace.country) && <p>{[workspace.city, workspace.country].filter(Boolean).join(", ")}</p>}<span className="workspace-role">{workspace.role === "ADMIN" ? `${workspace.adminSlot === "BRIDE" ? "Bride" : "Groom"} · Administrator` : "Manager"}</span></div><div className="workspace-empty"><span aria-hidden="true">✧</span><h2>A beautiful beginning.</h2><p>Your shared space is set up. Wedding planning features will arrive here as we build the next chapter.</p></div></div></section>;
}
