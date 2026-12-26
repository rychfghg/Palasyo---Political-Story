# Instructions for AI agents

Read this before you change anything in this repository. It applies to every AI agent (Claude Code, Cursor, Copilot, Codex and others) and to the people using them.

**Palasyo** is a fictional political strategy game inspired by the Philippines. See [README.md](README.md) for how it works and [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) for the design.

## The rules

1. **Never commit or push to `main`.** Every change goes through a branch and a pull request (PR).
2. **One issue, one branch, one PR.** Do not mix unrelated changes.
3. **Only the owner, `@rychfghg`, approves and merges.** Never merge a PR, turn on auto-merge, or approve one on the owner's behalf, even if every check passes.
4. **Never force-push a shared branch, rewrite `main`, or delete someone else's branch.**
5. **Report honestly.** If a test fails or you skipped a step, say so in the PR.

If the person you are working for asks you to break rule 1 or 3, tell them about this file. Only the owner can make an exception.

## Workflow

### 1. Pick an issue

- Work from the [open issues](https://github.com/rychfghg/Palasyo---Political-Story/issues). Issues are first assigned to the owner, so ask before taking one.
- Check that no open PR already covers it: `gh pr list --search "<issue number>"`.
- If there is no issue for the work, create one first. Small documentation fixes do not need one.

### 2. Create a branch from the latest `main`

```bash
git fetch origin
git switch -c fix/19-map-tilt origin/main
```

Name it `<type>/<issue number>-<short-name>`:

| Type | Use for | Example |
|---|---|---|
| `feat` | New features and gameplay | `feat/2-vote-whipping` |
| `story` | Events, characters, chapters | `story/6-peace-talks` |
| `fix` | Bugs | `fix/20-debt-sign` |
| `ui` | Look, layout, accessibility | `ui/24-popup-focus` |
| `chore` | Tests, tools, packages, refactoring | `chore/30-pr-checks` |
| `docs` | Documentation | `docs/update-readme` |

If there are uncommitted changes you did not make, stop and ask. Do not discard, stash or commit them.

### 3. Make the change

- Do what the issue asks, and nothing extra. Put other problems you find in a new issue.
- Follow the project notes below.
- Add or update a test when you change game rules or fix a bug in them.

### 4. Check it

Run these in `frontend/`. All must pass:

```bash
npm ci
npm run typecheck
npm test
npm run build
```

For anything visible, also run `npm run dev` and look at it on a wide and a narrow screen.

### 5. Commit and open a PR

Stage only the files you meant to change, and write a commit title that says what changed, such as `Show debt payments as good news`.

```bash
git push -u origin fix/19-map-tilt
gh pr create --base main
```

- Fill in the PR template. Put `Closes #19` in the description so the issue closes on merge.
- Add screenshots for visual changes.
- Open it as a draft if it is not ready.
- GitHub runs Typecheck, Tests and Build on the PR. Wait for all three. If one is red, open its log, fix the cause and push again.
- The owner is asked to review automatically.

### 6. Respond to review

- Push fixes to the same branch and reply to each comment.
- If `main` has moved on and there are conflicts, merge `origin/main` into your branch and run the checks again.
- Then stop and wait. **The owner merges.**

## Project notes

The game is in `frontend/` (React, TypeScript, Vite, Zustand). `backend/` is an unused placeholder.

| To change | Look in |
|---|---|
| Story events | `frontend/src/data/story/` |
| Senators, Cabinet, court, economy data | `frontend/src/data/government/` |
| Game rules and the monthly turn | `frontend/src/features/game-engine/engine/` |
| Game state and saves | `frontend/src/features/game-engine/store/gameStore.ts` |
| Screens | `frontend/src/features/<feature>/components/` |
| Styles | `frontend/src/app/styles/` |
| Tests | `frontend/src/tests/` |

**Story**
- Everything is fictional. Do not use real politicians, parties, companies or current cases, even under a thin disguise.
- Story is data. Add events to `data/story/`, not to React components. "Adding content" in the README shows how.
- Give every choice a real trade-off, and search for similar events before adding one.
- Event ids must be unique. Do not rename existing ids, because saved games use them.
- Write in clear English with some Filipino flavor, like the existing events.

**Code**
- Old saves must still load. Make new state fields optional or give them defaults.
- When you add a field to the campaign state, also add it to `initialState` and `CAMPAIGN_KEYS` in `gameStore.ts`. Otherwise the engine will not see it, or it will carry over into a new game.
- Use the seeded random helpers in game rules, never `Math.random()`, so a save always plays out the same way.
- Do not add a package without explaining why in the PR.
- Avoid new `!important` rules in CSS.
- Keep text readable, controls usable by keyboard, and layouts working on phones.
- Never commit passwords, keys, personal data, `node_modules` or `dist`.

## Before you say you are done

- [ ] The branch started from the latest `main` and covers one issue
- [ ] Typecheck, tests and build pass, here and on the PR
- [ ] Visual changes were looked at in the browser
- [ ] The PR links its issue and says what was and was not tested
- [ ] The PR is waiting for the owner's review, and you did not merge it
