import { watch, type FSWatcher } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { join } from "node:path";
import { CONTENT_RELOAD_PORT } from "@/dev/content-reload-script";

// Dev only. Next's dev server watches only files in its module graph, and the site reads its content
// with fs at request time, so editing that content doesn't reload anything. This watches the content
// folders and tells open pages over Server-Sent Events; <ContentReloadScript> (in the root layout)
// listens and reloads the page, which re-renders it with the new content.

// Folders to watch, and which file names in them count. Watching the folder instead of the file
// survives editors that save by writing a new file and renaming it over the old one.
const watched: { dir: string[]; match: (name: string) => boolean }[] = [
  { dir: ["src"], match: (name) => /^career-data(\.override)?\.yaml$/.test(name) },
  { dir: ["private"], match: (name) => name === "cover-letter.md" },
  { dir: ["src", "posts"], match: (name) => name.endsWith(".md") },
];

// Survives Next re-running instrumentation, so there's only ever one server and one set of watchers.
const state = globalThis as typeof globalThis & { __contentReload?: true };

export function startContentReloadServer() {
  if (state.__contentReload) return;
  state.__contentReload = true;

  const clients = new Set<ServerResponse>();
  const server = createServer((req, res) => {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      // The page is served from Next's port, so this is a cross-origin EventSource.
      "Access-Control-Allow-Origin": "*",
    });
    res.write(": connected\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
  });
  server.on("error", (error) => {
    console.warn(`[content-reload] off: can't listen on port ${CONTENT_RELOAD_PORT} (${error.message})`);
  });
  server.listen(CONTENT_RELOAD_PORT);

  // Editors often fire several events per save; send one reload.
  let timer: NodeJS.Timeout | undefined;
  const notify = (file: string) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      console.log(`[content-reload] ${file} changed, reloading ${clients.size} page(s)`);
      for (const client of clients) client.write("data: reload\n\n");
    }, 100);
  };

  const watchers: FSWatcher[] = [];
  for (const { dir, match } of watched) {
    const path = join(process.cwd(), ...dir);
    try {
      watchers.push(
        watch(path, (_event, name) => {
          if (name && match(name)) notify(join(...dir, name));
        }),
      );
    } catch {
      // A missing folder (no private/ on a fresh clone) just isn't watched.
    }
  }
}
