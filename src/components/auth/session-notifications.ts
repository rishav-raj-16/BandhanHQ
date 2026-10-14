const CHANNEL = "bandhanhq-organizer-session";
const LOGOUT = "logout";

// This signal carries no session data and is never authorization evidence.
export function subscribeToLogout(onLogout: () => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (event: MessageEvent<unknown>) => {
    if (event.data === LOGOUT) onLogout();
  };
  return () => channel.close();
}

export function notifyLogout(): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(LOGOUT);
  channel.close();
}
