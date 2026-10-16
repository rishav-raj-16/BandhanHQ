"use client";

import Link from "next/link";

export function ProtectedError({ reset }: { reset: () => void }) {
  return <main className="auth-test-page"><h1>We couldn’t load your workspace.</h1><p role="alert">The service is temporarily unavailable. Your saved information has not been changed.</p><button type="button" className="button button-primary" onClick={reset}>Try again</button><Link href="/signin">Return to Sign In</Link></main>;
}
