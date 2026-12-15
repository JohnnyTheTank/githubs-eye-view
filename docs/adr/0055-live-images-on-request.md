# 0055: Live images from camera operators, loaded on request

- Status: Accepted
- Date: 2026-12-13

## Context

Several repositories keep lists of public cameras: roads, rivers, dams, coasts, volcanoes, landscapes. A dot with a link
says little about a camera; its picture is the point. But the map is updated once a day, a picture is out of date after
minutes, and [ADR 0034](0034-place-search-through-photon.md) promises that nothing leaves the page apart from place
searches and map tiles. A picture in the popup tells its operator the visitor's IP address.

Checked on 2026-12-13, for every provider of the new layers: the pictures arrive with and without a `Referer`, no provider
blocks other sites with `Cross-Origin-Resource-Policy`, and some "live" addresses have shown the same picture for months or
years.

## Decision

- A [Feature](../GLOSSARY.md#feature) can carry `image`, the https address of a still picture that its operator keeps up
  to date ([Live image](../GLOSSARY.md#live-image)). Plain http is left out, because browsers block or rewrite it on an
  https page.
- The popup shows a button that names the operator's host. Only a click loads the picture, straight from the operator and
  without a referrer. If it fails, a sentence takes its place.
- We store, copy and proxy no pictures. A [past day](../features/time-slider.md) has no button: what the camera shows now
  is not what it showed then.
- A provider gets `image` only if most of its pictures are less than a day old. Frozen providers are left out, or keep
  their link only. Readers of camera lists say in the code which ones were dropped and when that was checked.
- Cameras that guard something, stand indoors, need a key, or answer under a bare IP address are not shown
  ([ADR 0008](0008-privacy.md)).

## Alternatives

- **Load the picture as soon as the popup opens:** one click less, but every popup would send the visitor's address to
  an operator they never chose.
- **A proxy of our own:** hides the visitor, but needs a server, which this site does not have
  ([ADR 0009](0009-github-pages-hosting.md)), and would republish other people's pictures.
- **Video streams:** need a player and, for YouTube, its scripts. Those cameras keep their link.

## Consequences

- Pictures can fail at any time; we notice only when somebody checks. `docs/topics/adding-a-source.md` says how.
- Cameras whose picture has a new address every time, such as those of Japan's weather service, are links only.
- The operators' terms apply to the pictures; the [source catalogue](../sources.md) names them.
