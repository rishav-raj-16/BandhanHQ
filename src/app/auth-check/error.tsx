"use client";

export default function AuthenticationCheckError({ reset }: { reset: () => void }) {
  return <main className="auth-test-page"><h1>Unable to verify your session.</h1><p>Please try again when the connection is available.</p><button className="button button-primary" onClick={reset}>Try again</button></main>;
}
