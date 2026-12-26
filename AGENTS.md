# Commit messages and PR titles

Use Conventional Commits, with a gitmoji after the prefix: `fix: 🐛 accept ecdsa signatures`. This applies here even if your general instructions prefer another style.

Versioning is automatic. On every push to `main`, semantic-release reads the commit messages to decide whether to publish `@talismn/siws` to npm, and under which version. A message without a valid prefix, such as `🐛 Fix signatures`, publishes nothing, so the change never reaches users.

commitlint checks this in the `commit-msg` hook. Don't bypass it with `--no-verify`. Nothing checks PR titles, and a squash merge can use the PR title as the commit message, so give PR titles the same format.

| Message                                        | npm release |
| ---------------------------------------------- | ----------- |
| `fix:`, `perf:`                                | patch       |
| `feat:`                                        | minor       |
| any type with a `BREAKING CHANGE: ...` footer  | major       |
| `chore:`, `docs:`, `test:`, `ci:`, `refactor:` | none        |
| any type scoped `(demo)` or `(docs)`           | none        |

- `feat!:` passes commitlint but publishes nothing. Use the `BREAKING CHANGE:` footer, and keep it in the squash commit message.
- Use `fix(deps):` instead of `chore(deps):` when a dependency update must reach library users, such as a security patch.

The release rules are in `.releaserc.json`.
