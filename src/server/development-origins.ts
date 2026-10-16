// Pure configuration shared by next.config.ts and the server-only auth config.
// This does not read environment variables or trust request headers.
export function developmentOrigins(env: Record<string, string | undefined>): string[] {
  if (env.NODE_ENV !== "development" || env.BANDHANHQ_ENV !== "development") return [];
  const value = env.AUTH_DEV_ORIGINS?.trim();
  if (!value) return [];
  return value.split(",").map(item => {
    const origin = item.trim();
    let url: URL;
    try { url = new URL(origin); }
    catch { throw new Error("AUTH_DEV_ORIGINS must contain comma-separated exact HTTP origins."); }
    if (!["http:", "https:"].includes(url.protocol) || url.origin !== origin || url.username || url.password || url.hostname.includes("*")) {
      throw new Error("AUTH_DEV_ORIGINS must contain comma-separated exact HTTP origins.");
    }
    return origin;
  });
}
