```
# ✓ correct
feat(authors): add admin create endpoint with role selection
fix(auth): chain authPlugin into authorRoutes so requireAdmin can resolve customerId
refactor(customers): extract safe-field projection into shared constant
chore: add seed-admin script for bootstrapping the first admin
feat(auth)!: require refresh token rotation on every refresh call

BREAKING CHANGE: clients must persist the new refresh token returned
from /auth/refresh; the old token is invalidated immediately.

# ✗ wrong — no type prefix
added admin endpoint

# ✗ wrong — vague, no scope, doesn't say what changed
fix: bug fix

# ✗ wrong — multiple unrelated changes in one commit, can't tell what type applies
feat: add author endpoint, fix customer bug, update readme

# ✗ wrong — past tense / trailing period (not imperative mood)
fixed the login bug.
```
