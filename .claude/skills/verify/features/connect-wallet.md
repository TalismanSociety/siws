# Connect a wallet

A visitor connects their wallet extension to the demo and sees its accounts. The list follows the wallet: accounts added or removed there appear or disappear without a reload.

## Sub-features

- `connect-list` shows the name and short address of each account.
- `connect-single` selects the account when there is only one.
- `connect-pending` shows `Connecting wallet...` while the wallet waits for the user.
- `connect-refused` and `connect-no-wallet` both show `No account connected.`
- `connect-live` follows account changes in the wallet.
- `connect-cancel` returns to the first step.

## How to get to it (user POV)

- Open `/` and choose `Connect Wallet` under `Try it out`.

## Driving it with verify

Preconditions:

- The baseline in [`README.md`](./README.md).

- **List.** Connect. `"$V" ab get text main` lists `Alice` with `5Grwv...KutQY` and `Bob` with `5FHne...694ty`. `"$V" ab is enabled "xpath=//button[.='Sign In']"` prints `false`, because no account is selected.
- **Select.** Click the account with `"$V" ab click "xpath=//button[contains(., 'Bob')]"`. `Sign In` becomes enabled.
- **Live change.** Continue with `"$V" wallet accounts bob,alith`, then `"$V" ab wait --text "Alith"`. The list shows Bob and Alith (`0xf24...66cac`), without Alice.
- **Account returns.** Connect again after `"$V" wallet reset`, run `"$V" wallet accounts alice` and then `"$V" wallet accounts alice,bob`. Bob disappears, then `"$V" ab wait --text "Bob"` succeeds.
- **Cancel.** Click `Cancel`, then `"$V" ab wait --text "Try it out"`.
- **Single account.** Run `"$V" wallet accounts alice` and Connect. `Sign In` is enabled at once.
- **Pending.** Run `"$V" wallet connect ask`, `"$V" open /`, and click `Connect Wallet`. `"$V" ab wait --text "Connecting wallet..."` succeeds. Run `"$V" wallet answer approve`, then `"$V" ab wait --text "Select an account"`.
- **Refused.** Run `"$V" wallet connect reject`, `"$V" open /`, and click `Connect Wallet`. `"$V" ab wait --text "No account connected"` succeeds and `Sign In` is disabled.
- **No wallet.** Run `"$V" wallet installed no`, `"$V" open /`, and click `Connect Wallet`. The result is the same as for a refusal.
- **Proof.** Run `"$V" ab screenshot "$E/connect-<step>.png"` after each step.

## Gotchas

- `"$V" wallet installed` takes effect on the next `"$V" open`. The other settings apply at once.
- A refusal and a missing wallet look the same to the user. That is how the demo works, not a broken run.
- The demo asks the wallet for access once per page load. Run `"$V" open /` before you test another answer.
- **Account returns** fails today: the page ignores a change that leads back to the accounts of the first connection. `Cancel` then `Connect Wallet`, or a reload, shows the right list. It is a bug in the demo, not in the run.
