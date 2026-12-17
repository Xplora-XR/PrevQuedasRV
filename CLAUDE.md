# PrevQuedasRV

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues for Xplora-XR/PrevQuedasRV, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

Every agreed implementation plan or grilling session gets an issue before any code: the problem, what changes, out of scope and done criteria (closed issue #40 is the model). Reuse the issue when one already exists. The PR then closes it.

### Triage labels

Uses the five default triage labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Pull requests

Always write PR bodies with the `pr-template` skill (`.claude/skills/pr-template/`). It wraps the `/pr` skill's evidence and merge-danger sections into this repo's format.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
