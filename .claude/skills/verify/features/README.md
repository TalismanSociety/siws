# SIWS verification map

This directory is the maintained source for verifying what SIWS users see: visitors of the demo and docs, and developers who install the library. Read this index, then use the matching feature file as the recipe.

## Baseline preconditions

- `"$V" up` reached `ready:` and `"$V" doctor` exits 0. `V` and `E` are set as in [`SKILL.md`](../SKILL.md).
- `"$V" wallet reset` ran, so the wallet holds Alice and Bob and approves everything.
- Never drive a container that this checkout's `"$V" up` did not start.

## Driving conventions

- A journey continues from the state that the previous one left, unless its steps open a page or use **Connect**.
- `click "<name>"` stands for `"$V" ab find role button click --name "<name>" --exact`.
- `toast` stands for `"$V" ab wait "[role=region] li"`, then `"$V" ab get text "[role=region] li"`. A toast closes after 5 seconds: run the action, `toast` and any click on the toast's button in one shell command.
- **Connect** stands for `"$V" open /`, click `Connect Wallet`, then `"$V" ab wait --text "Select an account"`.

## Proof and skip reporting

- Capture the action and the resulting state: a screenshot plus the text of what changed.
- Prove a refusal by its message, and by the page that did not change.
- Report a path you could not reach with the command and the missing precondition. Do not report it as verified through another path.

## Feature entry contract

Each file has an H1 title, one paragraph on the user-visible behavior, then exactly four H2 sections: `Sub-features`, `How to get to it (user POV)`, `Driving it with verify`, `Gotchas`.

## Features

- [Connect a wallet](./connect-wallet.md): account list, refusal, no wallet, live account changes.
- [Sign in](./sign-in.md): every key type, wallet refusals, invalid signatures, nonce checks.
- [Protected call](./protected-call.md): random text for signed-in users, refusal when logged out, copy, sign out.
- [Library](./library.md): the packed `@talismn/siws` in a Node project.
- [Docs](./docs.md): the site under `/docs/`, its search, and the old `docs.siws.xyz` links.
