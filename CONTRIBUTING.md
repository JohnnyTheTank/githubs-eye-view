# Contributing

Thanks for helping the map see more of the world.

## Ways to help

- **Suggest a source:** open a [Suggest a source](https://github.com/JohnnyTheTank/githubs-eye-view/issues/new?template=suggest-source.yml)
  issue. A link to a repository is enough to start.
- **Report a problem:** [Broken or wrong layer](https://github.com/JohnnyTheTank/githubs-eye-view/issues/new?template=broken-layer.yml).
- **Ask to remove data:** [Removal request](https://github.com/JohnnyTheTank/githubs-eye-view/issues/new?template=remove-data.yml).
- **Send code:** a new source is one file; see [Adding a source](docs/topics/adding-a-source.md).

## Working on the code

[Running locally](docs/topics/running-locally.md) gets you a globe on your machine. Before opening a pull request:

```bash
npm run typecheck && npm run lint && npm test && npm run e2e && npm run build && npm run size
```

The last three are what CI adds: the [end-to-end tests](docs/topics/end-to-end-tests.md) must pass in a browser (run
`npx playwright install chromium` once), the build must succeed and the program code must stay within the
[Size budget](docs/GLOSSARY.md#size-budget).

## Rules

- Documentation is part of every change and is written in English. Terms are defined once, in the
  [Glossary](docs/GLOSSARY.md); decisions get an [ADR](docs/adr/README.md).
- No private individuals in the data ([ADR 0008](docs/adr/0008-privacy.md)).
- Data is used unless its repository or publisher forbids it in writing
  ([ADR 0018](docs/adr/0018-use-unless-forbidden-in-writing.md)).
- Don't edit `data/` or `docs/sources.md` by hand; the collector writes them.
- This is a non-commercial project. Code contributions are under the [MIT licence](LICENSE).
