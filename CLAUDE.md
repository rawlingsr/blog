# CLAUDE.md

Personal website: resume, blog, and contact page. Built with Next.js 16 (App Router), React 19, and TypeScript. There is no database and no CMS. All content comes from YAML and Markdown files in `src/`, which server components read from disk at request or build time.

The YAML → resume logic and the resume React components live in their own repo, `yaml-to-resume` (`github.com/rawlingsr/yaml-to-resume`, MIT, not yet on npm), so they can be used from other sites. The site installs it from GitHub; see "yaml-to-resume" below.

## Commands

Use **pnpm**. It's the only package manager that has been tested with this repo.

```sh
pnpm install
pnpm dev      # next dev --turbopack
pnpm build    # production build; also type-checks
pnpm start
pnpm lint     # eslint (next core-web-vitals + typescript configs)
pnpm test     # vitest run (site tests only; the package's tests live in its repo)
pnpm test:watch
```

Check changes with `pnpm lint`, `pnpm test`, and `pnpm build`. After dependency changes, also run `pnpm audit`. Two known findings remain as of Nov 2026, and neither affects the deployed site: a low-severity `katex` advisory (pulled in by `remark-math`; the site renders math with MathJax, not KaTeX) and a moderate `minimatch` one (ESLint tooling, dev-only). `@xmldom/xmldom` is pinned to `>=0.9.12` through `pnpm.overrides` (it comes in via `rehype-mathjax`).

## Tests

Vitest. `vitest.config.mts` sets the `@` alias, includes `test/**/*.test.ts`, and sets `TZ=Pacific/Honolulu` on purpose so code that mixes local time and UTC fails in tests.

- `test/career-loader.test.ts`, `test/posts.test.ts`: the site's loaders, which read from `process.cwd()`. They use `vi.spyOn(process, "cwd")` to point at directories under `test/fixtures/<name>/`, each shaped like the repo root (`src/career-data.yaml`, `src/posts/`).
- `test/real-content.test.ts`: smoke test on the real `src/career-data.yaml` (plus your local override, if you have one) and checks that every real post loads.

## Layout

```
src/
  app/
    layout.tsx              # root: yaml-to-resume/styles.css then global.css, Fira Sans, FontAwesome CSS setup
    (main)/                 # site chrome: Header + Footer, title template "%s | Ryan Rawlings"
      page.tsx              # home = <Resume> from yaml-to-resume/react
      blog/page.tsx         # post list
      blog/[slug]/page.tsx  # single post (notFound() if the file is missing)
      contact/page.tsx      # <ContactLinks> from yaml-to-resume/react
    (print)/resume/page.tsx # print-optimized resume: <ResumeHeader> + <Resume> (no site nav/footer), preceded by the optional <CoverLetter>
  components/
    blog-post.tsx           # react-markdown with plugins enabled per post
    contact.tsx             # fontAwesomeContactIcon(size): the site's renderIcon for the package's contact links
    theme-toggle.tsx        # <ThemeToggle> button (header) + <ThemeScript> inline script (root layout)
  utils/
    career-data.ts          # getResume() (validated ResumeData, used by pages), getData() (raw merged YAML); re-exports the getters/types
    posts.ts                # loads Markdown posts with front-matter
    cover-letter.ts         # getCoverLetter(): private/cover-letter.md or null
  dev/                      # dev-only content reload (see Conventions)
  instrumentation.ts        # starts the dev content watcher
  career-data.yaml          # resume source of truth (committed)
  career-data.override.example.yaml
  posts/*.md                # blog posts; the filename is the slug
  global.css                # site styles (chrome, nav, blog, page-level print); resume styles come from the package
test/                       # site vitest tests + fixtures (see Tests)
```

The `@/*` import alias maps to `src/*`.

## yaml-to-resume

- **Where it lives:** its own repo, cloned at `../yaml-to-resume` (`~/projects/yaml-to-resume`). Its `CLAUDE.md` covers its code, tests, YAML rules, and npm publishing. Package changes (and their lint/typecheck/test runs) happen there, not here.
- **How the site gets it:** `"yaml-to-resume": "github:rawlingsr/yaml-to-resume#semver:^0.3.0"`. The `#semver:` range matches the repo's `vX.Y.Z` tags, and `pnpm-lock.yaml` pins the exact commit. The package's `exports` point at TypeScript source in `src/` and GitHub installs build nothing, so `next.config.ts` lists it in `transpilePackages`. Keep that until the site switches to an npm release (which would ship compiled `dist/`).
- **Updating:** release in the package repo (bump `version`, commit, tag `vX.Y.Z`, push with tags), then here `pnpm update yaml-to-resume` and commit `package.json`/`pnpm-lock.yaml`. A new major (or a 0.x minor, under `^0.3.0`) needs the spec in `package.json` changed.
- **Trying package changes before a release:** either way, the committed `package.json` and lockfile must end up back on the `#semver:` spec, or Vercel can't install it.
  - **Pushed to a branch, untagged (use this one):** push the package branch (e.g. `working`), pin the exact commit, `github:rawlingsr/yaml-to-resume#<full sha>`, and `pnpm install`. This installs from GitHub the way Vercel does, so `next dev`, `next build`, and the tests all work. Update the sha after each push. Pushing to a branch instead of `main` keeps GitHub's README (which names the next `#semver:` range) from pointing at a tag that doesn't exist yet. Don't commit the pinned `package.json`/lockfile; stage other files by name while pinned.
  - **Local, unpushed (tests only):** `pnpm link ../yaml-to-resume` works for `pnpm test`, but **not** for `next dev` or `next build`: Turbopack won't load files from outside the project root, so every page fails with "Module not found: Can't resolve 'yaml-to-resume'". pnpm 10 records the link as a `"yaml-to-resume": "link:../yaml-to-resume"` entry in `pnpm.overrides` in `package.json` (an override beats any version spec); undo it by removing that entry and running `pnpm install`, or `git checkout -- package.json pnpm-lock.yaml`.

## Career data (resume)

- `getResume()` in `src/utils/career-data.ts` calls `loadResume` from `yaml-to-resume/node` with `src/career-data.yaml` and `src/career-data.override.yaml` and returns a validated `ResumeData`; pages pass it to the `yaml-to-resume/react` components. `getData()` reads the same files with `readResumeYaml` and returns the raw merged data (the site tests use it). Build these paths from literal segments (`join(process.cwd(), "src", "career-data.yaml")`); a variable path makes Turbopack trace the whole project and warn. If the override file exists (it's gitignored), it is deep-merged on top. Objects merge key by key. Scalars, arrays, and `null` replace the base value, so overriding `skills` or `companies` replaces the whole list. Use the override file for private details (phone, email) and for per-application tweaks such as `target_position`.
- The top level of each file must be a YAML mapping. YAML syntax errors name the file.
- `normalizeResume(raw)` (used by `loadResume`) runs the `getCompanies`, `getSchools`, `getSkills`, `getCertifications`, `getProjects`, and `getContactInfo` getters, converts date strings to `Date`, and resolves `intro` from `summary`/`objective`. They and `deepMerge` live in the package's `src/normalize.ts`; `src/utils/career-data.ts` re-exports the getters and types.
- `hidden: true` on a company, position, school, project, skill group, or certification leaves it out (that's how iTOK and the American Fork library job are hidden). A hidden entry isn't validated, and only a real boolean counts. Company `dates_worked` is required: a company without it fails the build (before 0.3.0, missing dates silently hid it). Position `dates_worked` is optional. Write dates as `[from]` or `[from, to]`; a `to` of null or empty renders as "Present".
- Malformed dates fail the build instead of rendering. `parseDate` / `parseDateRange` throw an error that names the entry for a bad value (e.g. `2020-13`), an empty `dates_worked: []`, or a missing `graduation_date`.
- `contact_info` may be missing or `null`. Pages then render no contact links. `contactLinks()` in the package's `format.ts` owns the URL rules: `website` may be a bare domain (gets `https://`) or a full URL; `linkedin`/`github` may be a username or a full URL on that site. Any other `linkedin`/`github` value fails at load time with an error naming the field.
- Top-level keys used by pages: `name`, `target_position`, `summary` or `objective` (summary wins), `schools`, `skills` (groups of `name` plus `keywords`, or a flat list of names, which renders as a grid; the site uses groups), `companies` (each with `positions`, which have `achievements`), `certifications`, and `contact_info` (see the contact rules above). The package also supports `projects` (name, url, dates, description, technologies, achievements); the site doesn't use it yet.
- `certifications` is an optional list: `name` (required), plus optional `issuer`, `date` (written like other dates; only the year is shown), and `url` (a full http(s) link, such as a verification page, which makes the name a link). A missing name, a bad `date` (or a leftover 0.2.0 `year` field), or a non-http(s) URL fails at load time with an error naming the entry. The section renders nothing when the list is empty.
- Paths are built from `process.cwd()`, so the app has to run from the repo root.

## Blog posts

- Each `src/posts/<slug>.md` file has front-matter with these fields: `title`, `published_at` (ISO date), `snippet`, `math`, `gfm`, `cc_licensed`. The `Post` interface in `src/utils/posts.ts` documents each one.
- `math: true` turns on remark-math and rehype-mathjax (LaTeX). `gfm: true` turns on remark-gfm (GitHub Flavored Markdown: tables, strikethrough, task lists, autolinked URLs, footnotes). `cc_licensed: true` adds a CC BY-NC-SA badge (`public/by-nc-sa.png`).
- Front-matter is type-checked, not trusted: the three flags are on only for a real YAML `true` (a quoted `"true"` or `"false"` is a string, so it's off), and a missing `snippet` becomes `""`.
- `getPosts()` reads only the `*.md` files in `src/posts/` (other files are ignored) and sorts by `published_at`, newest first.
- Slugs (filenames without `.md`) may only contain letters, numbers, and hyphens. `getPost()` rejects anything else so URLs can't reach files outside `src/posts`, which means a file named any other way 404s.
- A post with a missing or blank `title`, or a missing or invalid `published_at`, is treated as not found: it 404s and is left off `/blog`. `getPost()` reads the file once and returns `null` only for a missing file (ENOENT); other read errors are thrown.

## Print resume

`/resume` is the page to print to PDF. If `private/cover-letter.md` exists (the `private/` folder is gitignored, so never on the deployed site), the page first renders it as Markdown inside the package's `<CoverLetter>`, whose print styles (`break-after: page` on `.resume-cover-letter`, roomier `.resume-cover-letter-body p`) put the letter on page 1 and the resume on page 2. The letter gets its own header element (`letterHeader`, with `homeHref={null}` so the name isn't a link), separate from `resumeHeader`, so the two can look different later; for now they match. The page-break rules (`break-inside: avoid-page` on `.resume-company-summary`, `.resume-position`, `.resume-education`, `.resume-project`, `.resume-skills`, and `.resume-certifications`) live in the package's `src/styles.css`. The site's `@media print` block at the end of `src/global.css` forces `color-scheme: light` (so a dark theme, from the OS or the toggle, still prints dark text on white), sets print sizing to keep `/resume` at two Letter pages (`@page { margin: 0.5in }`, 10.5pt root font, tighter heading/paragraph/list margins), and otherwise handles only the page chrome: it hides `.page-footer` and `nav p, nav li`, and removes the `.page-header` background. The site header's logo and name are **not** hidden, so the `(main)` pages don't print cleanly; use `/resume`. Section order differs from the home page (Skills, Experience, Education, then Certifications, which fills the space at the end of page 2), set with `<Resume sections={[…]}>`. The home page uses the package's default order, which puts Certifications last. Check page fit in a real Firefox print preview; layout-height estimates don't account for where page breaks land. The print page passes `introHeadingClassName="intro-heading"` (a site rule in `global.css`). The browser tab title (and so the default PDF filename) is `${name} - ${target_position}`, or just `name` when `target_position` is empty.

## Security headers

`next.config.ts` sends these on every route and sets `poweredByHeader: false`:
- `Content-Security-Policy: frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'`
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` (for browsers without `frame-ancestors`), and a `Permissions-Policy` that turns off camera, microphone, geolocation, and `interest-cohort`.

There's no `script-src` on purpose: Next's inline RSC scripts would need a per-request nonce, and nonces force dynamic rendering, which this static site avoids. No HSTS either: Vercel sends it for HTTPS domains, and setting it in the app would also apply to `next start` on localhost. If a new feature conflicts, loosen the one directive instead of removing the headers: an off-site form needs its origin in `form-action`, an `<object>`/`<embed>` needs `object-src`, being framed by another site needs `frame-ancestors` (and dropping `X-Frame-Options`), and camera/mic/location need `Permissions-Policy`. Third-party scripts, images, fonts, and iframes on these pages aren't restricted. The browser console names the directive that blocked something. To check, run `pnpm build && pnpm start -p 3123` and `curl -sI http://localhost:3123/`.

## Conventions

- Everything renders on the server: no `"use client"` components, no API routes, and no Server Actions. Components are a mix of sync and async server components. Don't add `"use server"` to data helpers like `src/utils/posts.ts`, because that would turn them into publicly callable endpoints.
- The one piece of client JS is the three-way theme toggle in `src/components/theme-toggle.tsx`. Each click cycles system → light → dark, and the button's icon shows the current mode. `<ThemeScript>` is an inline `<script>` in the root layout's `<head>`. Before paint it applies the saved choice (`localStorage.theme`, `light` or `dark`) as `data-theme` on `<html>`, and it handles clicks on the server-rendered `.theme-toggle` button in the header through a delegated document listener. `global.css` maps `data-theme` to `color-scheme`, so any color written with `light-dark()` follows it. System mode is no `data-theme` and nothing saved, so the site follows `prefers-color-scheme`. `<html>` has `suppressHydrationWarning` because of that attribute.
- **Content reload (dev only).** Next's dev server watches only files in the module graph, and content is read with `fs`, so `src/instrumentation.ts` starts `src/dev/content-reload.ts` under `next dev`. It watches `src/career-data*.yaml`, `private/cover-letter.md`, and `src/posts/*.md`, and serves Server-Sent Events on port 3099 (`CONTENT_RELOAD_PORT` overrides it). `<ContentReloadScript>` in the root layout's `<head>` listens and calls `location.reload()`. Both are no-ops outside development, so production HTML has no such script. If the port is taken, the watcher logs a warning and stays off. Next 16 refuses a second `next dev` in the same folder, so to test alongside a running server, copy the project elsewhere.
- Styling is plain global CSS with class names. No CSS modules and no Tailwind. `src/app/layout.tsx` imports `yaml-to-resume/styles.css` before `global.css` so site rules can override the package's.
- `yaml-to-resume` must stay framework-neutral (no `next/*` imports, nothing site-specific such as paths, branding, or FontAwesome). Site-specific code stays in `src/` and goes in through props (`logo`, `renderIcon`, `className`). Its components only use class names that start with `resume-`.
- `.idea/` is committed because the author uses JetBrains IDEs.
