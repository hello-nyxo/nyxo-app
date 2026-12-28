# Nyxo

Plan your evening, review your sleep and follow a four-week sleep course, in English or Finnish.

| Folder | What it is | Licence |
| --- | --- | --- |
| [`mobile/`](mobile/README.md) | The iPhone app, built with Expo and React Native | [GPL-3.0](LICENSE.md) |
| [`website/`](website/README.md) | [nyxo.app](https://nyxo.app), built with Next.js | [MIT](website/LICENSE) |

## Get started

App, with Node 22:

```sh
cd mobile
npm ci
npm test
```

Website, with Bun:

```sh
cd website
bun install --frozen-lockfile
bun dev
```

Each folder has its own README with the full setup.

## Where things moved

The website was in `hello-nyxo/nyxo-website` until December 2026. Its full history is in this repository.

The first Nyxo app (2020 to 2021) is on the [`legacy/nyxo-1`](https://github.com/hello-nyxo/nyxo-app/tree/legacy/nyxo-1) branch and in the [v1.4.1 release](https://github.com/hello-nyxo/nyxo-app/releases/tag/v1.4.1).

## Contribute

Read the [contributing guide](mobile/CONTRIBUTING.md), then open an issue or a pull request. The course content is not part of this repository, so the app uses sample lessons.
