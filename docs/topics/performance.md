# Performance

How the map stays fast with hundreds of layers, and what to watch when changing it.

## What is downloaded

| Moment       | Data (parsed / compressed) | What                                                 |
| ------------ | -------------------------- | ---------------------------------------------------- |
| First view   | 0.6 MB / about 0.15 MB     | [Manifest](../GLOSSARY.md#manifest) and start layers |
| "Everything" | 5.1 MB / 1.8 MB            | all [Map files](../GLOSSARY.md#map-file)             |
| Click        | a few KB                   | one [Detail chunk](../GLOSSARY.md#detail-chunk)      |

Measured on 2026-12-11 with 484 datasets in 275 layers and 230 000 features. Program code adds about 0.45 MB compressed (mostly MapLibre),
plus the basemap tiles.

## Rendering

Measured with Chrome on an Apple M1 Pro with everything on: loaded in 2.3 s, 60 frames per second. With the processor slowed
four times (measured with 293 datasets): 10 s, 48 frames per second.

## Rules

- Keep [Featured layers](../GLOSSARY.md#featured-layers) small: they are what every visitor downloads.
- Map files carry no text. Anything a popup needs belongs in the properties and reaches the browser through detail chunks.
- At most six downloads run at once. Glow halos are hidden above 60 layers.
- The panel updates once per frame and changes existing rows instead of rebuilding them.
