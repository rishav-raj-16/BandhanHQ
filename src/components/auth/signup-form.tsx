"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Icon } from "@/components/landing/icon";

function PasswordField({ confirmation = false, disabled }: { confirmation?: boolean; disabled: boolean }) {
  const [visible, setVisible] = useState(false);
  const id = confirmation ? "signup-confirm-password" : "signup-password";
  const label = confirmation ? "Confirm Password" : "Password";
  return <div><label htmlFor={id}>{label}</label><div className="auth-input"><Icon name="lock" size={18} /><input id={id} name={confirmation ? "confirmPassword" : "password"} type={visible ? "text" : "password"} autoComplete="new-password" placeholder={confirmation ? "Enter your password again" : "Create your password"} required disabled={disabled} aria-describedby={confirmation ? undefined : "signup-password-guidance"} /><button type="button" className="password-toggle" onClick={() => setVisible(!visible)} aria-label={`${visible ? "Hide" : "Show"} ${confirmation ? "confirmation password" : "password"}`} aria-pressed={visible} disabled={disabled}>{visible ? "Hide" : "Show"}</button></div></div>;
}

export function SignupForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const password = String(fields.get("password") ?? "");
    const confirmation = String(fields.get("confirmPassword") ?? "");
    if ([...password].length < 15 || [...password].length > 128) { setError("Use a password between 15 and 128 Unicode characters."); return; }
    if (password !== confirmation) { setError("Passwords must match exactly."); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/v1/auth/signup", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: fields.get("name"), email: fields.get("email"), password, confirmPassword: confirmation }),
      });
      const result = await response.json();
      if (!response.ok) { setError(result.error?.message ?? "Unable to create your account. Please try again."); setBusy(false); return; }
      form.reset(); window.location.replace(result.data?.redirectTo === "/join" ? "/join" : "/auth-check");
    } catch { setError("Unable to connect. Please try again."); setBusy(false); }
  }
  return <form method="post" className="login-form signup-form" onSubmit={submit}>
    <div><label htmlFor="signup-name">Name</label><div className="auth-input"><Icon name="people" size={18} /><input id="signup-name" name="name" type="text" autoComplete="name" placeholder="Your name" required maxLength={100} disabled={busy} /></div></div>
    <div><label htmlFor="signup-email">Email address</label><div className="auth-input"><Icon name="mail" size={18} /><input id="signup-email" name="email" type="email" autoComplete="username" placeholder="you@example.com" required maxLength={320} disabled={busy} /></div></div>
    <PasswordField disabled={busy} />
    <p id="signup-password-guidance" className="signup-guidance">Use 15–128 Unicode characters. Spaces are welcome; no uppercase, number, or symbol rules. Avoid commonly used passwords.</p>
    <PasswordField confirmation disabled={busy} />
    {error && <p id="signup-error" className="auth-error" role="alert">{error}</p>}
    <button className="button button-primary auth-submit" type="submit" disabled={busy} aria-describedby={error ? "signup-error" : undefined}>{busy ? "Creating account…" : "Create Account"}<Icon name="arrow" size={18} /></button>
    <div className="auth-signup">Already have an account? <Link href="/signin" className="auth-forgot">Sign In <Icon name="arrow" size={14} /></Link></div>
  </form>;
}
