# Undoing a change

Every change reaches production through a pull request, so there are three ways back.

## 1. Fastest: roll back the live site in Vercel (no code change)
Vercel project > Deployments > pick the last good production deployment > "..." menu > Instant Rollback
(or "Promote to Production"). The site switches back in seconds. Automatic deploys from main are paused
until you promote again, so also do step 2 or 3 to fix the code.

## 2. Undo one pull request on GitHub
Open the merged pull request > "Revert" button > merge the revert pull request it creates.
Vercel deploys the result. Use this to undo a whole push.

## 3. Undo one commit
    git revert <commit-sha>
    git push
Use this to undo one change inside a pull request, e.g. only the UI or only the content edits.

## Restore points
Before a set of changes, a branch is created from main named `baseline-YYYY-MM-DD`. It is a snapshot of
exactly what was live. To go back to it completely:
- In Vercel: Deployments > filter by that branch > Promote to Production, or
- In git: open a pull request from the baseline branch into main (or `git revert` the later commits).

Do not delete baseline branches; they cost nothing and are the guaranteed way back.
