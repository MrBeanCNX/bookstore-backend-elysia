---
name: git-workflow
description: Mandatory git branching, commit message, rebase/squash, and merge-direction rules for this repo — Conventional Commits prefixes (feat/fix/docs/refactor/...), branch types (main/develop/feature/bugfix/release/hotfix), and strict one-way merge direction (feature → develop → main, never the reverse). Always check this skill before creating a branch, writing a commit message, rebasing, squashing, merging, or pushing — not just when explicitly asked about git conventions.
---

# Git Workflow Conventions

Industry-standard rules this repo follows: [Conventional Commits 1.0.0](https://www.conventionalcommits.org/) for messages, [Git Flow](https://nvie.com/posts/a-successful-git-branching-model/) for branching. Follow without exception.

## Rule 1 — Branch Types

| Branch | Branched from | Purpose | Protected |
|--------|---------------|---------|-----------|
| `main` | — | Production-ready code only. Every commit here is releasable. | Yes |
| `develop` | `main` | Integration branch. Always reflects the next release in progress. | Yes |
| `feature/<name>` | `develop` | One new feature or module. | No |
| `bugfix/<name>` | `develop` | Non-urgent bug fix targeting the next release. | No |
| `hotfix/<name>` | `main` | Urgent production fix. | No |
| `release/<x.y.z>` | `develop` | Stabilize/version-bump before shipping to `main`. | No |

Naming: lowercase kebab-case, no ticket prefix required unless the team adopts one — e.g. `feature/customer-admin-create`, `bugfix/authors-missing-auth-plugin`.

## Rule 2 — Merge Direction Is One-Way

Allowed merges only:
- `feature/*` → `develop`
- `bugfix/*` → `develop`
- `release/*` → `main` **and** `release/*` → `develop` (keep both in sync after a release)
- `hotfix/*` → `main` **and** `hotfix/*` → `develop` (back-merge immediately so the fix isn't lost on the next release)

**Forbidden:**
- `develop` → `feature/*` or `develop` → `bugfix/*` — never merge a shared integration branch back into a working branch.
- Any direct merge into `main` except from `release/*` or `hotfix/*`.

To bring a feature/bugfix branch up to date with `develop`, **rebase onto it** instead (Rule 3) — that satisfies "get the latest changes" without violating the one-way rule, since a rebase replays your commits on top rather than creating a merge commit pointing back from `develop`.

```bash
git fetch origin
git rebase origin/develop   # while on feature/<name>
```

## Rule 3 — Rebase Rules

- Rebase only **your own, not-yet-reviewed** branches (`feature/*`, `bugfix/*` before a PR is open or while it's still in draft).
- Never rebase `main` or `develop` — they are shared/protected; rewriting their history breaks everyone else's clone.
- After rebasing a branch that's already pushed, force-push with `--force-with-lease` (never bare `--force`) so you don't silently clobber a teammate's concurrent push:
  ```bash
  git push --force-with-lease origin feature/<name>
  ```
- Use `git rebase -i origin/develop` to clean up local WIP commits (squash/reorder/reword) **before** opening a PR — reviewers should see a coherent commit sequence, not "wip", "fix typo", "actually fix it".

## Rule 4 — Squash Rules

- `feature/*` / `bugfix/*` → `develop`: **squash merge** (GitHub/GitLab "Squash and merge"). One feature = one commit on `develop`. Use the PR title (in Conventional Commits format, Rule 5) as the squash commit message.
- `release/*` → `main` and `hotfix/*` → `main`: **regular merge commit** (no squash). Preserve the individual commits that went into the release so `main`'s history stays traceable to what shipped.

## Rule 5 — Commit Message Format (Conventional Commits)

```
<type>(<scope>): <short summary, imperative mood, no trailing period>

[optional body — wrap at ~72 chars, explain why not what]

[optional footer — BREAKING CHANGE: ..., Refs #123]
```

**Types** (matches this repo's existing history — see `git log`):
| Type | Use for | SemVer bump |
|------|---------|-------------|
| `feat` | New feature/endpoint/capability | minor |
| `fix` | Bug fix | patch |
| `refactor` | Code change that neither fixes a bug nor adds a feature | — |
| `perf` | Performance improvement | patch |
| `test` | Adding/correcting tests | — |
| `docs` | Documentation only | — |
| `style` | Formatting, whitespace, no logic change | — |
| `build` | Build system, dependencies | — |
| `ci` | CI/CD config | — |
| `chore` | Tooling, repo housekeeping — no production code change | — |
| `revert` | Reverts a previous commit | — |

**Scope** = the module/feature touched, matching `src/modules/<scope>/` — e.g. `feat(authors): add admin create endpoint`, `fix(auth): chain authPlugin into authorRoutes`.

**Breaking changes**: append `!` after the type/scope (`feat(auth)!: ...`) and/or add a `BREAKING CHANGE:` footer — triggers a major SemVer bump.

`release: ...` (no scope) is reserved for the commit that bumps version/changelog on a `release/*` branch — matches this repo's `9ddad98 release: initial bookstore API with books CRUD`.

## Rule 6 — Push Rules

- Never force-push to `main` or `develop`, under any circumstances.
- `--force-with-lease` is allowed on your own `feature/*`/`bugfix/*` branch, only before the PR has been approved (rewriting history mid-review confuses reviewers and resets their "viewed" state).
- Always `git pull --rebase` (not the default merge pull) when syncing a branch you own, to keep history linear.

## Rule 7 — Pull Request Discipline

- One feature/bugfix branch → one PR → squash-merged into `develop`.
- PR title written in Conventional Commits format (it becomes the squash commit message).
- Require passing CI + at least one review before merge.
- Delete the source branch immediately after merge — don't let merged feature branches accumulate.

### examples/
- `commit-messages.md` — good vs. bad commit message examples
- `branch-flow.md` — ASCII diagram of allowed merge/rebase directions
