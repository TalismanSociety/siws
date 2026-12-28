# Protected call

A signed-in visitor calls an API that returns random text. The same call without a session is refused, which shows that the server checks the session token.

## Sub-features

- `protected-allowed` returns a new 16-character hex text on each call.
- `protected-refused` shows `You are not logged in!` and removes the previous text.
- `protected-copy` copies the text to the clipboard.
- `sign-out` returns to the account list.
- `sign-out-live` signs out when the wallet no longer has the account.

## How to get to it (user POV)

- Sign in, then choose `Generate Random Text`.
- Choose `here` at the bottom of the card to make the call as a logged-out user.
- Choose the copy icon next to the text, or the exit icon next to the account.

## Driving it with verify

Preconditions:

- Signed in as Alice, with the **Success** journey of [`sign-in.md`](./sign-in.md).

- **Allowed.** Click `Generate Random Text`, then `"$V" ab wait p.text-zinc-400`. `"$V" ab get text p.text-zinc-400` prints 16 hex characters.
- **Copy.** Run `"$V" ab click "xpath=(//main//button[not(normalize-space())])[2]"`. The toast shows `Copied!` and the text.
- **Refused.** Click `here`, then `"$V" ab wait --text "Failed to generate"`. The toast shows `You are not logged in!`, and `"$V" ab get count p.text-zinc-400` prints `0`.
- **Sign out.** Run `"$V" ab click "xpath=(//main//button[not(normalize-space())])[1]"`, then `"$V" ab wait --text "Select an account"`.
- **Live sign-out.** Sign in again, then run `"$V" wallet accounts bob`. `"$V" ab wait --text "Select an account"` succeeds without a click, and the list shows only Bob.
- **Proof.** Run `"$V" ab screenshot "$E/protected-<step>.png"` after each step.

## Gotchas

- The exit and copy buttons have no accessible name, so they are found by position. The copy button exists only while a text is shown.
- `"$V" ab clipboard read` is denied in headless Chromium. To check the clipboard itself, paste it in the docs search: `"$V" open /docs/`, `"$V" ab find role button click --name "Search"`, `"$V" ab focus "dialog[open] input"`, `"$V" ab clipboard paste`, then `"$V" ab get value "dialog[open] input"`. This ends the session.
- The session lives in memory for up to one hour. A reload signs the user out.
- **Live sign-out** has the same bug as **Account returns** in [`connect-wallet.md`](./connect-wallet.md): a change that leads back to the accounts of the first connection does not sign the user out, even when the signed-in account is gone.
