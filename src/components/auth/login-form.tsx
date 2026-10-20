"use client";

import { useState, type FormEvent } from "react";
import { Icon } from "@/components/landing/icon";
import Link from "next/link";
import { ComingSoonButton } from "@/components/landing/interactions";

export function LoginForm() {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: fields.get("email"), password: fields.get("password") }),
      });
      const result = await response.json();
      if (!response.ok) { setError(result.error?.message ?? "Sign-in is temporarily unavailable."); setBusy(false); return; }
      form.reset();
      window.location.replace(result.data?.redirectTo === "/join" ? "/join" : "/auth-check");
    } catch { setError("Unable to connect. Please try again."); setBusy(false); }
  }
  return <form method="post" className="login-form" onSubmit={submit}>
    <div><label htmlFor="login-email">Email address</label><div className="auth-input"><Icon name="mail" size={18} /><input id="login-email" name="email" type="email" autoComplete="username" placeholder="you@example.com" required maxLength={320} disabled={busy} /></div></div>
    <div><div className="auth-label-row"><label htmlFor="login-password">Password</label><ComingSoonButton topic="Password recovery" className="auth-forgot">Forgot password?</ComingSoonButton></div><div className="auth-input"><Icon name="lock" size={18} /><input id="login-password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" required disabled={busy} placeholder="Enter your password" /><button type="button" className="password-toggle" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"} aria-pressed={visible}>{visible ? "Hide" : "Show"}</button></div></div>
    {error && <p id="login-error" className="auth-error" role="alert">{error}</p>}
    <p className="auth-security"><Icon name="shield" size={16} />A private workspace for your wedding team.</p>
    <button className="button button-primary auth-submit" type="submit" disabled={busy} aria-describedby={error ? "login-error" : undefined}>{busy ? "Signing in…" : "Sign In"}<Icon name="arrow" size={18} /></button>
    <div className="auth-signup">Planning a new wedding? <Link href="/signup" className="auth-forgot">Start your wedding <Icon name="arrow" size={14} /></Link></div>
  </form>;
}
