# Contributing to Margo

Thanks for helping improve Margo. Start from a clean branch and keep changes
focused on one behavior, documentation contract, or dependency update.

## Repository language

Write repository documentation, GoDoc, source-code identifiers, code comments and developer-facing tooling messages in English, including upstream contributions. Published content and UI labels follow the configured locale. Preserve intentional localization/Unicode fixtures and compatibility-sensitive values.

## Prerequisites

- Go 1.27.3 or newer (`go version`)
- Chromium only when running browser-backed PDF or site tests
- Dagger v0.21.11 for the full local pipeline (optional; CI pins this version)

The repository intentionally keeps the CLI and library in one root Go module.
Build the executable with `go build -o margo ./cmd/margo`; `go build .` builds
the root library archive.

## Verify a change

Run the focused package tests first, then the complete checks:

```sh
GOWORK=off go test ./... -count=1
GOWORK=off go test -race ./site -count=1
GOWORK=off go vet ./site
CGO_ENABLED=0 GOWORK=off go build -o margo ./cmd/margo
```

If the change touches the site or generated references, also run:

```sh
GOWORK=off go generate ./...
GOWORK=off go run ./cmd/margo site showcase.yaml --output-dir showcase/dist --assets local --allow-unsafe-html
```

The Dagger adapters expose the same gates used in CI. Run `dagger call
test`, `dagger call lint`, and `dagger call pages-site export` when Dagger is
available. PDF and deck tests need an explicitly selected standalone
Chromium; Margo never downloads a browser.

## Documentation and generated files

The public contract spans `README.md`, `showcase/content/`, CLI `--help`, and
the generated references under `docs/reference/`. Edit source schemas in
`schema/v1/`, then run `go generate ./...` so the reference Markdown remains
in sync. Do not hand-edit generated files. Keep examples copyable with the
current binary and quote RFC 3339 YAML timestamps.

When adding a CLI command or flag, update its long help and example, the
README command map, and the matching page under `showcase/content/cli/`.
When changing a site route or manifest contract, update the site tests and
the sitemap/`llms.txt` expectations. For upstream or dependency changes,
document the compatibility boundary and update the relevant version pin.

## Goshtoso compatibility

Margo uses Goshtoso `v0.6.6-0.20261231152803-1ce8a050ae55` (HTMX 4 and Alpine.js 3.17.2) with App Shells
`v0.1.9`, which supplies the compatible documentation-shell navigation runtime. The older App Shells v0.1.8 release
still uses HTMX 2 events. Upgrade these dependencies together. Margo listeners
use colon-separated HTMX events, request context in `detail.ctx`, and settle
tasks in `detail.task`; standalone documents still work without HTMX.

The root `go.mod` selects templ v0.3.1118 for both the runtime and generator.
Regenerate Margo templates with
`GOWORK=off go run github.com/a-h/templ/cmd/templ generate`. Application consumers
should upgrade their compiler and runtime together and regenerate their own templates.

Markdown images and Mermaid share the optional Goshtoso `MediaViewer` and its
`MediaViewport` and `MediaControls`. Margo ships one empty viewer template
with the runtime, then moves each loaded image or rendered SVG into a separate
instance. The document stylesheet for the viewer keeps the article toolbar,
print layout and fullscreen fallback. Use `HTMLAssetHandler` or the generated
local assets when serving these files. Each includes the matching Goshtoso
resources from the pinned module.

Run both `image-viewer.spec.mjs` and `mermaid-viewer.spec.mjs` when changing
the media integration or upgrading Goshtoso. Verify the standalone document,
local assets and navigation from a page without a viewer.

Typed docs restore history through `#main-content` and update family navigation,
sidebar controls, and the TOC out of band. Keep the sidebar container stable for
Alpine's drawer bindings. Browser coverage must distinguish swaps from reloads
and exercise both desktop links and the mobile family selector with Back/Forward.

Document CSS declares the shared Goshtoso/Margo layer order, including the
upstream `base`, `components`, and `utilities` layers. Site composition emits
the single shared base stylesheet before page styles even when a shell owns
it. Preserve requirement ordering when deduplicating assets. Scope inline-code
presentation to renderer-owned `.margo-inline-code` elements so component
internals keep their own styles. `TestShowcaseHomepageComposition` builds the
real showcase and checks computed styles and exact chart data in light/dark,
local/inline assets, and mobile/tablet/desktop widths, including late base CSS.

## Pull requests

Explain the user-facing contract, security implications, and verification in
the pull request description. Include focused tests for new diagnostics or
validation and attach browser/PDF evidence when a visual projection changes.
Keep generated output out of commits unless it is a checked-in reference
produced by `go generate ./...`.

Ordinary bugs and documentation issues belong in a public GitHub issue. Do not
include credentials, private URLs, or sensitive source content. Security
vulnerabilities must follow [`SECURITY.md`](SECURITY.md) and must not be
reported publicly.
