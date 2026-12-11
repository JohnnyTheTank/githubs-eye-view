# Repository settings

GitHub settings are not stored in the repository, so this page lists them. Why they are set like this:
[ADR 0033](../adr/0033-repository-settings.md). Check them with `gh api repos/JohnnyTheTank/githubs-eye-view` and
`gh api repos/JohnnyTheTank/githubs-eye-view/rulesets`.

## Pull requests

| Setting                     | Value                                     |
| --------------------------- | ----------------------------------------- |
| Merge methods               | Squash and rebase; no merge commits       |
| Squash commit               | Title and description of the pull request |
| Delete branch after merge   | On                                        |
| Auto-merge                  | On                                        |
| Suggest updating the branch | On                                        |

## Ruleset "Protect main"

Applies to the default branch, with no exceptions:

- `main` cannot be deleted.
- No force pushes.
- Linear history: no merge commits.

Pull requests and passing checks are not required: the daily workflow commits to `main` with `GITHUB_TOKEN`, and
GitHub accepts GitHub Actions as an exception neither in a ruleset nor in classic branch protection of a personal
repository. There is no classic branch protection rule; the ruleset is the protection.

## Security

| Setting                             | Value                                              |
| ----------------------------------- | -------------------------------------------------- |
| Dependabot alerts                   | On                                                 |
| Dependabot security updates         | On                                                 |
| Dependabot version updates          | Weekly, npm and actions (`.github/dependabot.yml`) |
| Secret scanning and push protection | On                                                 |
| Private vulnerability reporting     | On ([SECURITY.md](../../SECURITY.md))              |
| Default `GITHUB_TOKEN` permissions  | Read; workflows ask for more themselves            |
| Actions in workflows                | Pinned to a commit SHA                             |

## Other

- Wiki and Projects are off; Issues are on, with the forms in `.github/ISSUE_TEMPLATE/`.
- GitHub Pages deploys from the workflows; the `github-pages` environment accepts deployments from `main` only.
