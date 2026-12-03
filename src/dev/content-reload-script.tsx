export const CONTENT_RELOAD_PORT = Number(process.env.CONTENT_RELOAD_PORT) || 3099;

// Dev only: reloads the page when src/dev/content-reload.ts reports a content change.
// EventSource reconnects on its own after the dev server restarts.
export function ContentReloadScript() {
  if (process.env.NODE_ENV !== "development") return null;
  const script = `new EventSource(location.protocol + "//" + location.hostname + ":${CONTENT_RELOAD_PORT}/")
  .onmessage = function () { location.reload(); };`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
