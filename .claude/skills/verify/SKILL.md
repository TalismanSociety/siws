---

name: verify
description: Drive SIWS the way its users do and capture proof. Runs the production build of the demo dapp and docs, a headless Chromium with a test wallet, and the packed @talismn/siws library in one Docker container per checkout, so several worktrees can verify at once. Use to verify a change to the demo, the docs or the library, reproduce a sign-in bug in the browser, or prove that a signature is accepted or rejected.
---

# Verify SIWS

There are three surfaces, all inside the container:

- **Demo**: `http://localhost:5173`, the production build of `apps/demo` on Cloudflare's local runtime (`vite preview`). This is the primary surface: it signs in with the library in the browser and verifies with it on the server.
- **Docs**: `http://localhost:5173/docs/`, built into the demo as in production.
- **Library**: `@talismn/siws`, packed as a release does and installed in an empty npm project.

The host needs Docker, git and bash. Every `localhost` here is the container's own. Nothing is published on the host.

All commands go through one helper, from anywhere in the checkout. `$V` alone prints its usage.

```bash
V=$(git rev-parse --show-toplevel)/.claude/skills/verify/verify
```

Read the matching file in [`features/`](features/README.md) before you drive a feature.

## Isolation: one container per checkout

- The container is named `siws-verify-<checkout folder>-<hash of the checkout path>`. Each one has its own ports, browser, wallet, cookies and build, so any number of worktrees can run at the same time.
- The container gets a copy of the files that Git tracks or would add, without ignored files, `.env*`, `.dev.vars*` or `.npmrc`. The checkout itself is not mounted, so a run cannot read your local secrets or write to your `dist` or `node_modules`. It creates its own `JWT_SECRET`.
- The image holds the tools and `node_modules`. Its tag is a hash of the lockfile, the package manifests and `container/`, so worktrees with the same dependencies share one image. No Docker volume is created.
- One run per checkout at a time. `up` refuses to start when the checkout's container exists.

## Launch

```bash
"$V" up
E=$("$V" evidence)   # this run's evidence folder, same path on the host and in the container
```

`up` builds the image if needed, starts the container, builds the lib, docs and demo with the repo's own `build` script, and opens `/` in the browser. It ends with `ready:`. If a step fails, it removes the container and names the log folder. It takes 10 to 30 s when the image exists and 1 to 4 minutes when it must be built, so give the command a timeout of at least 5 minutes.

**After an edit**, run `"$V" open <path>`, `"$V" consumer` or `"$V" sync`. Each one copies the changed files and rebuilds everything in 10 to 30 s, or does nothing when no file changed. Other commands act on the last build. If the build fails, the command prints the errors and exits 1. If dependencies or `container/` changed, it asks for `"$V" down`, then `"$V" up`.

## Doctor

```bash
"$V" doctor
```

This check is read-only and exits 0 only when every line is `OK`. It checks that the container runs, the image matches the dependencies, the last build succeeded and matches the checkout, `/` and `/docs/` answer, and the browser is on the demo with the test wallet. Run it first when anything looks off.

## Drive

`"$V" ab <args>` is [agent-browser](https://agent-browser.dev) in the container. For its commands, run `"$V" ab skills get core`.

```bash
"$V" open /                                                      # waits for hydration, prints the final URL
"$V" ab find role button click --name "Connect Wallet" --exact
"$V" ab wait --text "Select an account"
"$V" ab snapshot -i                                              # accessible names and refs
"$V" ab get text main                                            # the page as text
```

- Navigate with `"$V" open`, not `"$V" ab open`. A click on a page that React has not hydrated yet is lost without an error.
- The demo keeps its state in memory. `"$V" open /` always returns to `Connect Wallet`.
- Always pass `--exact` with `--name`, which otherwise matches substrings.
- Wait on text or an element, never on a fixed delay.

### Test wallet

The wallet is injected at `window.injectedWeb3`, the interface that every Substrate wallet extension provides and the only one the demo uses. It makes real signatures with the public dev keys, wrapped in `<Bytes>` like the extensions do, or with `personal_sign` for the Ethereum account. No popup appears: `"$V" wallet` plays the user.

| Command                       | Effect                                                                                                                                        |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `"$V" wallet show`            | Settings, whether a request is waiting, and every request received with its exact message                                                     |
| `"$V" wallet accounts <list>` | `alice`, `bob`, `alice-ed25519`, `alice-ecdsa`, `alith` (Ethereum), comma-separated, or `""` for none. Connected pages see the change at once |
| `"$V" wallet connect <how>`   | `approve`, `reject`, or `ask` to hold the request                                                                                             |
| `"$V" wallet sign <how>`      | `approve`, `reject`, `ask`, `wrong-key` to sign with another account, or `unsupported` for a wallet without `signRaw`                         |
| `"$V" wallet answer <how>`    | `approve` or `reject` the request that `ask` holds                                                                                            |
| `"$V" wallet installed <how>` | `yes` or `no`, from the next `"$V" open`                                                                                                      |
| `"$V" wallet reset`           | Refuses a waiting request, then goes back to Alice and Bob, everything approved, no recorded request                                          |

Settings survive navigation. Run `"$V" wallet reset` before you start a feature file, and where its steps say so.

### Library

```bash
"$V" consumer <<'JS'
import { Address } from "@talismn/siws"
console.log(Address.fromSs58("5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY").toSs58(0))
JS
```

The script runs in Node with only the packed library installed. It can also import `accounts` and `signRaw(<account>, <message>)` from `/opt/verify/keys.mjs`, which sign like the test wallet.

## Evidence

Write proof to `$E` (`.claude/skills/verify/evidence/<date>-<time>/`, gitignored). `logs/build.log` and `logs/server.log` land there too.

- Use the real path: clicks for the demo, the packed library for the API. Don't call server functions with `fetch`, and don't change React state or tokens with `ab eval`.
- Capture the state before and after the action: `"$V" ab screenshot "$E/<feature>-<step>.png"` and `"$V" ab get text main > "$E/<feature>-<step>.txt"`.
- Check the other side too: `"$V" wallet show` for what the user was asked to sign, `"$V" ab cookies get` for the nonce, and the protected call for a working session.
- To compare before and after a change, run each version in its own worktree at the same time.
- The test wallet stands in for real extensions. Say so in your report when the change concerns how a specific wallet signs.

## Cleanup

```bash
"$V" down
```

`down` removes this checkout's container, with its browser and build, and keeps the evidence. Run it after every run that you started, failed ones included, and before you delete the worktree. If `up` says that the container already exists, you did not start it: do not run `down` unless you know that no one else is verifying this checkout.

Images stay for the next launch. To delete those that no container uses, run `docker image prune --all --filter label=siws-verify`.
