# Commit messages and PR titles

Use Conventional Commits, with a gitmoji after the prefix: `fix: 🐛 accept ecdsa signatures`. This applies here even if your general instructions prefer another style.

Versioning is automatic. On every push to `main`, semantic-release reads the commit messages to decide whether to publish `@talismn/siws` to npm, and under which version. A message without a valid prefix, such as `🐛 Fix signatures`, doesn't trigger a release by itself, so the change doesn't reach users until another commit does.

commitlint enforces the prefix in the `commit-msg` hook because versioning depends on it. Don't bypass the hook with `--no-verify`. The gitmoji is a style convention and isn't checked.

PR titles need the same format, and CI checks them, because a squash merge can use the PR title as the commit message.

| Message                                                  | npm release |
| -------------------------------------------------------- | ----------- |
| scoped `(demo)` or `(docs)`, whatever the type or footer | none        |
| any other commit with a `BREAKING CHANGE: ...` footer    | major       |
| `fix:`, `perf:`                                          | patch       |
| `feat:`                                                  | minor       |
| `chore:`, `docs:`, `test:`, `ci:`, `refactor:`           | none        |

- Don't use `!`, as in `feat!:`. commitlint rejects it because it doesn't trigger a release. Use the `BREAKING CHANGE:` footer instead, and keep it in the squash commit message.
- Use `fix(deps):` instead of `chore(deps):` when a dependency update must reach library users, such as a security patch.

The release rules are in `.releaserc.json`.

# Verifying changes

Use the `verify` skill (`.claude/skills/verify/SKILL.md`) to prove a change the way a user sees it. It runs the demo, the docs, the packed library and a browser with a test wallet in one Docker container per checkout, so several worktrees can verify at once.
