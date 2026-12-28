# Library

A developer installs `@talismn/siws`, builds a sign-in message for their user, and verifies the signature on their server. The package has no build step on their side and must work in plain Node.

## Sub-features

- `lib-package` ships only `dist`, the readme and the license, with its dependencies declared.
- `lib-verify` accepts a genuine signature of each key type and returns the parsed message.
- `lib-reject` throws for a changed message, another signer, another address, or a message outside its dates.
- `lib-parse` reads a text message back into its fields.
- `lib-address` compares and converts addresses.

## How to get to it (user POV)

- Run `npm install @talismn/siws` and import it, as in the docs' Quickstart.

## Driving it with verify

Preconditions:

- `"$V" doctor` exits 0. The browser is not used.

- **Verify and reject.** Run this script. It prints `ok` for each of the five accounts and exits 0. An `AssertionError` is a finding.

```bash
"$V" consumer <<'JS' >"$E/library-verify.txt" && cat "$E/library-verify.txt"
import assert from "node:assert/strict"
import { parseMessage, SiwsMessage, verifySIWS } from "@talismn/siws"
import { accounts, signRaw } from "/opt/verify/keys.mjs"

const prepare = (address, dates) =>
  new SiwsMessage({ domain: "myapp.com", uri: "https://myapp.com/signin", address, nonce: "n1", statement: "Welcome!", ...dates }).prepareMessage()

for (const [key, { address }] of Object.entries(accounts)) {
  const other = key === "bob" ? "alice" : "bob"
  const message = prepare(address, { expirationTime: Date.now() + 60_000 })
  const signature = signRaw(key, message)
  const verified = await verifySIWS(message, signature, address)
  assert.equal(verified.nonce, "n1")
  assert.equal(verified.address, address)
  assert.equal(parseMessage(message).statement, "Welcome!")

  const invalid = { message: "SIWS Error: Invalid signature." }
  await assert.rejects(verifySIWS(message.replace("myapp.com", "evil.com"), signature, address), invalid)
  await assert.rejects(verifySIWS(message, signRaw(other, message), address), invalid)
  await assert.rejects(verifySIWS(message, signature, accounts[other].address), invalid)

  const notMine = prepare(accounts[other].address)
  await assert.rejects(verifySIWS(notMine, signRaw(key, notMine), address), { message: "SIWS Error: Address does not match the signed message." })
  const early = prepare(address, { notBefore: Date.now() + 60_000 })
  await assert.rejects(verifySIWS(early, signRaw(key, early), address), { message: "SIWS Error: message is not valid yet!" })
  const brief = prepare(address, { expirationTime: Date.now() + 50 })
  const briefSignature = signRaw(key, brief)
  await new Promise(resolve => setTimeout(resolve, 60))
  await assert.rejects(verifySIWS(brief, briefSignature, address), { message: "SIWS Error: Invalid SIWS message." })
  console.log(`${key} ok`)
}
JS
```

- **Addresses.** Run the script in [`SKILL.md`](../SKILL.md#library). It prints `15oF4uVJwmo4TdGW7VfQxNLavjCXviqxT9S1MgbjMNHr6Sp5`.
- **Package.** Run `cat "$E/package-files.txt"` after any `"$V" consumer`. It lists only `package.json`, `README.md`, `LICENSE` and files under `dist/`.

## Gotchas

- An expired message is reported as `Invalid SIWS message.`, not as expired. For a text message, its `cause` holds the precise error. For a JSON message, the `cause` has no message.
- `verifySIWS` does not check the nonce or the domain. That is the caller's job, so a wrong one is not a finding here.
- Do not pipe `consumer` into another command: the pipe hides a failed exit code.
- The packed version is `0.0.0-verify`, because the release sets the real one.
- The script sees only the library's declared dependencies. An import error for `@noble/*` or `@scure/*` is a real packaging bug.
