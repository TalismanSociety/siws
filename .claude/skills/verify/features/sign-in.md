# Sign in

The visitor signs a readable message with the selected account, and the server checks it before opening a session. Every refusal shows the toast `Uh oh! Couldn't sign in.` with the reason and a `Try Again` button.

## Sub-features

- `sign-in-keys` accepts sr25519, ed25519, ecdsa and Ethereum accounts.
- `sign-in-message` shows the user a message with the domain, address, nonce and a two-minute expiry.
- `sign-in-refused` reports a request that the user refuses, and lets them try again.
- `sign-in-unsupported` reports a wallet that cannot sign messages.
- `sign-in-bad-signature` rejects a signature from another account.
- `sign-in-nonce` rejects a nonce that the server did not issue to this browser, or no nonce.

## How to get to it (user POV)

- Connect a wallet, select an account, and choose `Sign In`.
- After a failure, choose `Try Again` in the toast.

## Driving it with verify

Preconditions:

- The baseline in [`README.md`](./README.md), then `"$V" wallet accounts alice` so that the account is selected on connection.

- **Success.** Connect and click `Sign In`. `"$V" ab wait --text "securely signed in"` succeeds and `"$V" ab get text main` shows `Alice`.
- **Other keys.** Repeat with `"$V" wallet accounts alice-ed25519`, `alice-ecdsa` and `alith`. Each one signs in under its own name.
- **Message.** Run `"$V" wallet show`. The last request's `data` starts with `siws.xyz wants you to sign in with your Polkadot account:`, then the same address as the request, and its `Expiration Time` is two minutes after `Issued At`.
- **Refused, then retried.** Run `"$V" wallet accounts alice` and `"$V" wallet sign reject`, Connect, and click `Sign In`. The toast shows `Cancelled`. Run `"$V" wallet sign approve` and click `Try Again`. The user is signed in.
- **Unsupported wallet.** Run `"$V" wallet sign unsupported`, Connect, and click `Sign In`. The toast shows `Wallet does not support signing message.`
- **Wrong key.** Run `"$V" wallet sign wrong-key`, Connect, and click `Sign In`. The toast shows `SIWS Error: Invalid signature.`
- **Another nonce.** Run `"$V" wallet sign ask`, Connect, click `Sign In`, and `"$V" ab wait --text "Signing In..."`. Replace the nonce with `"$V" ab cookies set siws-nonce forged --url http://localhost:5173 --http-only --secure --same-site Strict`, then `"$V" wallet answer approve`. The toast shows `Invalid nonce! Please try again.`
- **No nonce.** Do the same with `"$V" ab cookies clear` instead. The toast shows `Invalid session! Please try again.`
- **Single use.** After an attempt that reached the server, accepted or not, `"$V" ab cookies get` no longer lists `siws-nonce`. A request that the wallet refuses never reaches the server, so its nonce stays until the next attempt replaces it.
- **Proof.** Run `"$V" ab screenshot "$E/sign-in-<step>.png"` after each step, and `"$V" wallet show > "$E/sign-in-requests.json"`.

## Gotchas

- The demo converts Substrate addresses to the Polkadot format. The request for Alice names `15oF4...`, while the page shows `5Grwv...`. It is the same account.
- The message says `Polkadot account` for Alith too. The demo sets that name for every account.
- The domain is always `siws.xyz`, even on `localhost`. The wrong-domain refusal cannot be reached from the page.
- The two-minute expiry cannot be reached quickly from the page. Prove expiry with the library.
- Real extensions are not covered. Known differences, such as Ledger hashing long messages, have vectors in `packages/siws/test/vectors.ts`.
