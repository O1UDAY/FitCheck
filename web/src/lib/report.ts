/** Tells the site that a page crashed: the page and the message, nothing else. Each message is sent once per visit. */
const told = new Set<string>();
export function report(message: string) { if (!message || told.has(message) || told.size > 5) return; told.add(message); fetch("/api/oops", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ place: location.pathname, message: message.slice(0, 600) }), keepalive: true }).catch(() => {}); }
