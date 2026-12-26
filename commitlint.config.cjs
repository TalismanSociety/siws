module.exports = {
  extends: ["@commitlint/config-conventional"],
  // commitlint skips messages such as "1.2.3" or "fixup! ...", which are never valid PR titles
  defaultIgnores: !process.env.PR_TITLE,
  rules: {
    // semantic-release doesn't recognize "feat!:" and would skip the release
    "subject-exclamation-mark": [2, "never"],
  },
}
