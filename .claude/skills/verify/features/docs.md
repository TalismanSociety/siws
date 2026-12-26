# Docs

The documentation is a static site served by the demo's Worker under `/docs/`. Links to its old address, `docs.siws.xyz`, redirect to `siws.xyz/docs`.

## Sub-features

- `docs-home` shows the landing page and leads to the guide.
- `docs-navigate` opens each guide and reference page from the sidebar.
- `docs-search` finds pages by their content.
- `docs-redirect` keeps old `docs.siws.xyz` links working.

## How to get to it (user POV)

- Choose `Docs` on the demo, which opens a new tab.
- Open `/docs/` or any page under it.
- Choose `Search` in the header.
- Follow an old `docs.siws.xyz` link.

## Driving it with verify

Preconditions:

- `"$V" doctor` exits 0. The wallet is not used.

- **From the demo.** Run `"$V" open /`, then `"$V" ab get attr "main a[target=_blank]" href`. It prints `/docs/`.
- **Home.** Run `"$V" open /docs/`, then `"$V" ab find role link click --name "Read Docs"` and `"$V" ab wait --fn "location.pathname === '/docs/getstarted/overview/'"`. `"$V" ab get text h1` prints `Overview`.
- **Navigate.** Run `"$V" ab find role link click --name "Quickstart" --exact` and `"$V" ab wait --fn "location.pathname === '/docs/getstarted/quickstart/'"`. `"$V" ab get text h1` prints `Quickstart`.
- **Search.** Run `"$V" ab find role button click --name "Search"`, `"$V" ab wait "dialog[open] input"`, `"$V" ab fill "dialog[open] input" "personal_sign"` and `"$V" ab wait .pagefind-ui__result-link`. `"$V" ab get text .pagefind-ui__results` lists the `SiwsMessage` page.
- **Old links.** Run `"$V" exec curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" -H "Host: docs.siws.xyz" "http://localhost:5173/reference/address/?a=1"`. It prints `301 https://siws.xyz/docs/reference/address/?a=1`.
- **Proof.** Run `"$V" ab screenshot --full "$E/docs-<page>.png"` on each page that changed.

## Gotchas

- An unknown page under `/docs/` shows the demo's plain `Not Found`, not a docs page.
- To drive the docs without losing the demo's state, use a second browser session: `"$V" ab --session docs open http://localhost:5173/docs/`. `"$V" open` always uses the default one.
