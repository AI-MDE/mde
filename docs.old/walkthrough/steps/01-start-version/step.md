## Objective

Start an isolated version branch for unreleased work.

## Background
"Version" is a dedicated git branch that allow you to work in isolation.
Once, work is completed and verified, you can consolidate the version into "main" branch using `mde release`


## User Input / AI Command

```input
mde start version "startup"
```

## Feedback

The tabs below show various feedback that you can view.

=== "AI Response"

```text

mde start version "startup" ✓
Step	Result
Name confirmed	startup
Base branch	main (= released state)
branchPrefix	"" (policy default) → branch name = exactly startup
Branch created	git checkout -b startup ✓ now on startup
Uncommitted work	The mde-policy.md edit was carried onto startup by the checkout (per step 3) — not lost
Version tag	None created (per step 5 — tags happen at release)
Now on branch startup. main stays clean as released state; plan execution commits will land here.
-----------------
```
=== "Git Before/After"

Before:

```text
>git log --oneline

398ca22 (HEAD -> main) MDE installation

```

After:

```text
>git log --oneline
398ca22 (HEAD -> mde/startup, main) MDE installation
```

