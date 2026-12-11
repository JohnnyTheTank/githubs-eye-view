# Idle spin

**What:** the globe turns slowly westward until the visitor touches, drags, zooms, moves it with the keyboard or opens a popup, which suits a demo
screen. It only runs below zoom 4, stays off for visitors who prefer reduced motion and in [Embed mode](embed.md), and the "Spin" chip turns it on again.

**Code:** `web/main.ts` (`spinStep`, `queueSpin`). The next step is always deferred with a timer: starting an ease from
inside another camera call recurses until the page hangs.
