# 0018: Use data unless reuse is forbidden in writing

- Status: Accepted
- Date: 2026-12-11

## Context

Many source repositories have no licence file, or their publishers set conditions such as "non-commercial only". Earlier
rounds held such sources back or removed them. GitHub's Eye View has no commercial use.

## Decision

The project is and stays non-commercial. A source may be used unless its repository or publisher forbids redistribution
or reuse in writing. A bare copyright notice ("All rights reserved") with no sentence that forbids copying or
redistribution does not count as such a prohibition. Required attribution is given, and the terms are recorded in the source's licence field. This rule
does not change the privacy rules ([ADR 0008](0008-no-private-individuals.md)) or the quality bar.

## Consequences

- More sources: those with no licence, unclear terms or non-commercial conditions are included.
- A missing prohibition is not a legal permission. A source is removed when its owner or publisher asks.
- Commercial use of the map or its data would need every source to be checked again.
