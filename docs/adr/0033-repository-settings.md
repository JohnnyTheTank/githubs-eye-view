# 0033: Repository settings: pull requests, linear history and pinned actions

- Status: Accepted
- Date: 2026-12-11

## Context

Changes reach `main` through pull requests, and the [daily workflow](../features/daily-workflow.md) commits the
manifest and the catalogue straight to `main` as `github-actions[bot]` ([ADR 0022](0022-collect-on-schedule-deploy-on-push.md)).
The repository still had GitHub's defaults: merged branches stayed, merge commits were allowed, `main` could be
force-pushed or deleted, and workflows used actions by moving tags.

A ruleset that requires pull requests would also stop the daily commit. The workflow pushes with its own
`GITHUB_TOKEN`, which acts as the GitHub Actions app. GitHub refuses that app as a bypass actor of a ruleset in a
personal repository ("must be part of the ruleset source or owner organization", tried on 11 December 2026). Classic
branch protection refuses the same exception: "allow specified actors to bypass required pull requests" is only for
repositories of an organization.

## Decision

- Branches are deleted when their pull request is merged.
- Pull requests are merged by squash or rebase; merge commits are off, so the history of `main` stays linear.
  A squash commit takes the pull request's title and description.
- Auto-merge and "Update branch" are on.
- The ruleset "Protect main" forbids deleting `main`, force pushes and merge commits on it, for everyone. It does not
  require a pull request or passing checks, so the daily commit keeps working.
- Workflows use actions pinned to a commit SHA, with the version in a comment; Dependabot updates both. The
  repository enforces this: a workflow with an action by tag or branch fails to start.
- Dependabot alerts and security updates, secret scanning with push protection, and private vulnerability reporting
  are on. [SECURITY.md](../../SECURITY.md) says how to report.
- Wiki and Projects are off: the documentation lives in `docs/`.

The current values are listed in [Repository settings](../topics/repository-settings.md).

## Consequences

- A direct push to `main` without a pull request is still possible for the maintainer. Requiring pull requests and CI
  needs the daily commit to push with a credential that can be a bypass actor first: a deploy key or a GitHub App
  of our own. A pull request opened with `GITHUB_TOKEN` would not help, because it starts no CI run.
- A new action, or a new major version, has to be added with its SHA.
