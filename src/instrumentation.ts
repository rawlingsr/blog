// Runs once when the Next server starts. In dev only, start the content watcher
// (src/dev/content-reload.ts) so edits to the resume YAML, cover letter, or posts reload the page.
export async function register() {
  if (process.env.NODE_ENV === "development" && process.env.NEXT_RUNTIME === "nodejs") {
    const { startContentReloadServer } = await import("@/dev/content-reload");
    startContentReloadServer();
  }
}
