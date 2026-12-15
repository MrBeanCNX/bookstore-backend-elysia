```
main ────────────────────●────────────●───────────────▶
                          ▲            ▲
                     release/1.1   hotfix/critical-bug
                          │            │
                          │            └──────┐
develop ──●───●───●───●───●───●───●───●───●───●───────▶
           ▲       ▲           ▲
           │       │           │ (squash merge)
      feature/x  bugfix/y   feature/z

Allowed:        feature/* ──▶ develop
                 bugfix/* ──▶ develop
                release/* ──▶ main
                release/* ──▶ develop   (sync back after release)
                hotfix/*  ──▶ main
                hotfix/*  ──▶ develop   (sync back so the fix isn't lost)

Forbidden:       develop ──▶ feature/*  (rebase feature onto develop instead)
                 develop ──▶ bugfix/*
            anything else ──▶ main      (only release/* and hotfix/* may merge into main)
```
