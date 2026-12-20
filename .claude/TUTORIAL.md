# CLAUDE.md — An Interactive Tutorial (that is also a working CLAUDE.md)

Claude Code loads this file automatically at the start of every session in this
folder. That makes it a lesson and a real, working CLAUDE.md at the same time.

> **How to use this file**
> - **Part A** (lessons) is for reading. Each lesson ends with a 🧪 **Try it** step.
> - **Part B** (your workspace) is where **you write**. Look for the ✏️ markers.
> - Anything still in `[square brackets]` is a placeholder for you to replace.
> - Stuck? Tell Claude: **"interview me to fill in my CLAUDE.md"**, and it will
>   ask you one question at a time and write the answers in for you.

### Your progress
- [ ] Lesson 1: Saw that Claude reads this file
- [ ] Lesson 2: Know where CLAUDE.md files can live
- [ ] Lesson 3: Opened `/memory`
- [ ] Lesson 4: Tried an `@import`
- [ ] Part B: Filled in Project overview
- [ ] Part B: Filled in Commands
- [ ] Part B: Filled in Conventions
- [ ] Part B: Added a rule of your own and watched it change Claude's behavior

(To check a box, change `[ ]` to `[x]`, or ask Claude to do it.)

---

# PART A: Lessons (read these)

## Lesson 1: What is CLAUDE.md?
A plain Markdown file that gives Claude a briefing, like the one you'd give a new
teammate: what the project is, how to run it, and the house rules. It needs no
special syntax, and Claude follows it in every request.

🧪 **Try it:** Ask Claude, *"What rules are you following in this folder?"* It
should list the rules in Part B.

## Lesson 2: Where CLAUDE.md files can live

| Location | Applies to | Use it for |
|---|---|---|
| `~/.claude/CLAUDE.md` | You, in every project | Personal preferences ("keep answers short") |
| `./CLAUDE.md` or `./.claude/CLAUDE.md` ← **this file** | This project, whole team | Commands, architecture, conventions |
| `./CLAUDE.local.md` | This project, just you | Private notes (add it to `.gitignore`) |
| `./subfolder/CLAUDE.md` | That subfolder only | Rules for one part of the code |

On Windows, `~` is `C:\Users\<you>`.

🧪 **Try it:** Decide where each of these belongs (answers at the bottom of Part A):
1. "I like explanations with analogies."
2. "Run `npm test` before finishing."
3. "My local database password hint is in my notebook."

## Lesson 3: Creating and editing
- `/init`: Claude scans a project and writes a starter CLAUDE.md.
- `/memory`: opens your memory files for editing.
- Just ask: *"Add a rule to CLAUDE.md that we always use metric units."*

🧪 **Try it:** Type `/memory` and check that this file is listed.

## Lesson 4: Importing other files
Use `@path` to pull in another file, e.g. `See @notes/workouts.md`. Relative
paths resolve from this file. Imports inside code blocks are ignored.

🧪 **Try it:** Create `notes.md` next to this file containing one rule, then add
`@notes.md` in Part B and ask Claude whether it can see the rule.

## Lesson 5: What makes a good rule

| ✅ Good (specific) | ❌ Weak (vague) |
|---|---|
| "Weights are stored in kg; show lb in the UI." | "Handle units properly." |
| "Run `pytest` after every change." | "Make sure things work." |
| "Never edit `data/raw/`; it's source data." | "Be careful with data." |

Leave out secrets (API keys, passwords), long essays, and anything Claude can
already see in the code. Every line costs context in every session.

🧪 **Try it:** Rewrite this weak rule as a good one in Part B: *"Write clean code."*

**Answers to Lesson 2:** 1 → `~/.claude/CLAUDE.md` · 2 → this file · 3 → `CLAUDE.local.md` (and never put the password itself in any of them)

---

# PART B: Your workspace (write here ✏️)

> Replace each `[bracketed]` line with your own text. Delete the hint lines
> (starting with 💡) once a section is filled in.

## ✏️ Project overview
💡 One or two sentences: what is this project, and who is it for?
FitnessAgent is an IOS app that functions as a workout generator, planner, and logger. This app will be used to create personalized plans and track progress.

## ✏️ Commands
💡 How do you run, test, and install things? If you don't know yet, leave it.

- Install: `[e.g. pip install -r requirements.txt]`
- Run: `[e.g. python main.py]`
- Test: `[e.g. pytest]`

## ✏️ Architecture
💡 The main folders and what each one does. Skip it until you have folders.
- `[folder/]`: [what lives here]

## ✏️ Conventions
💡 Style choices you want Claude to always follow.
- The app should have a modern look and feel and have a "dark mode" coloring.
- [e.g. Use Python 3.12 and type hints.]
- [e.g. Units are metric internally.]

## ✏️ Your own rules
- Code should be kept as simple and readable as possible.

## Rules for this folder (active now)
- This folder will serve as the git repo for the fitness app. 
This folder is a sandbox for learning Claude Code; nothing here is production code.
- When explaining a concept, include a short example.
- Keep answers brief unless I ask for more detail.
- Before deleting or overwriting any file, tell me what will change.

## Instructions for Claude (tutorial mode)
- Lines in `[square brackets]` and lines starting with 💡 are unfilled
  placeholders. Don't treat them as real rules.
- If the user says "interview me" (or similar), go through the ✏️ sections in
  order. Ask one short question per section, offer an example answer, and write
  their answer into this file. Then tick the matching box in "Your progress".
- When the user finishes a 🧪 Try it step, offer to tick its box.
