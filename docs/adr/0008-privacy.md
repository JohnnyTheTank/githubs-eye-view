# 0008: No private individuals on the map

- Status: Accepted
- Date: 2026-12-11

## Context

Some sources contain personal data: bird observers' names, GitHub user handles, reporters of incidents, street addresses
of homes. Putting those on a public, searchable world map would expose people who never agreed to it.

## Decision

Sources drop names and handles of private individuals and home addresses. Data about people is aggregated (counts per
city, country or district). Companies, public bodies, public venues and landmarks may be named. Police and incident logs
that pinpoint individual events at private addresses are left out. Reports that come from private social-media posts lose their headline, link and handle.

## Consequences

- Some layers are less detailed than their upstream repository.
- Reviewers of new sources check this rule (it is in [Adding a source](../topics/adding-a-source.md)).
