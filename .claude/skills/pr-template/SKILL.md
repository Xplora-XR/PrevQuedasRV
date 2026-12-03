---
name: pr-template
description: "Standard pull request body for PrevQuedasRV: 'Proposta desse PR' (what it solves + the issue it closes) and 'Impactos desse PR' (one-line bullets of what changed), followed by evidence and merge risk. Use this whenever the user asks to create, open, write or update a PR, a pull request, or a PR description in this repo — including 'abre o PR', 'cria um pull request', 'manda pro GitHub', or `gh pr create` — and use it instead of any generic PR template, combining with the /pr skill's evidence and merge-danger sections as described below."
---

# PR template

Every PR in this repo uses the same body so reviewers always find the same things in the same place: why the PR exists, what it touches, proof it works, and how risky merging is.

## 1. Gather the facts

- The diff against the base branch: `git log --oneline <base>..HEAD` and `git diff <base>...HEAD --stat` (base is `main` unless the user says otherwise). Read the diff itself where the stat isn't enough to say what changed.
- **The issue this PR closes.** Look in this order: the user's request, the branch name (e.g. `12-teleporte`), commit messages (`#12`), then `gh issue list --state open` for an obvious match. If you find one, confirm with `gh issue view <n>`. If you can't find one, ask the user; if there really is none, write `Sem issue vinculada.` Never guess a number: `Closes #N` closes that issue on merge, and the wrong number closes someone else's work.

## 2. Write the body

Write in Portuguese, the language of this repo and its team. Use the vocabulary in `GLOSSARY.md` if it exists. No preamble, no filler: reviewers skim.

```markdown
## Proposta desse PR

<2–4 lines: the problem or need this PR answers, and the approach in one sentence.>

Closes #<n>

## Impactos desse PR

- <one change, one line, starting with a verb: "Adiciona…", "Corrige…", "Remove…">
- <…>

## Evidências

- **Antes:** <what happened before: screenshot, console output, or the behaviour on the Quest>
  **Depois:** <the same check after the change>

## Risco do merge

**Porta:** <mão única | mão dupla>

**Alcance:** <one word, e.g. cena, desempenho, sessão-VR, ferramentas>

<optional: one or two lines on what could break and for whom>
```

### Section notes

- **Proposta:** say *why*, not a list of files. "Closes #n" goes on its own line so GitHub links and closes the issue on merge.
- **Impactos:** one bullet per user-visible or developer-visible change, one line each. Group trivial edits (renames, formatting) into a single bullet rather than listing them. Usually 2–6 bullets.
- **Evidências:** this is an A-Frame/WebXR app with no automated tests yet, so evidence is usually a screenshot, a short description of what was checked on the Meta Quest or in the browser (`npm start`), or console output. If nothing was verified, write `Não verificado` and say what the reviewer should check — an honest gap beats invented proof.
- **Risco do merge:** *mão dupla* (two-way door) means a revert undoes it cleanly; *mão única* (one-way door) means it can't be cleanly undone — deleted assets, changed export formats other tools depend on, data migrations. Alcance is the blast radius: what could break if this is wrong.

## 3. Create or update the PR

- New PR: `gh pr create --title "<short imperative title in Portuguese>" --body-file <tmpfile>` (a file avoids shell-quoting problems with backticks and `#`). Push the branch first if it has no upstream. Never push to or open the PR from `main`; if the work is on `main`, stop and tell the user.
- Existing PR: `gh pr edit <n> --body-file <tmpfile>`.
- End the body with any attribution lines the session requires.

Show the user the final body and the PR URL.

## Example

Illustrative only: the issue number and measurements are made up. Take real ones from the diff and the user.

```markdown
## Proposta desse PR

No Quest a sessão VR não abria mais depois que o multiview foi ligado. Este PR desliga o multiview e mantém a junção de objetos estáticos, que já trazia o ganho de desempenho.

Closes #41

## Impactos desse PR

- Desliga o multiview no renderer do VR
- Mantém a junção de objetos estáticos da casa

## Evidências

- **Antes:** botão "Enter VR" no Quest 3 não abria a sessão (tela preta)
  **Depois:** sessão abre normalmente na casa do Blender, 72 fps estáveis

## Risco do merge

**Porta:** mão dupla

**Alcance:** desempenho

Sem multiview o custo de GPU sobe; cenas mais pesadas podem cair abaixo de 72 fps.
```
