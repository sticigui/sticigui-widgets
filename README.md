# SticiGui Widgets

This repository contains interactive statistics widgets ported from Philip Stark's [SticiGui](https://www.stat.berkeley.edu/~stark/SticiGui/) textbook. They are anywidget-compatible ESM bundles for 13 interactive statistics applets. The widgets are designed to work in MyST Markdown websites.

## Overview

- Interactive widgets for statistics education
- Built with D3.js and stdlib, bundled as ES modules
- Runs in the browser (no server required)
- Follows the MyST site's light/dark theme
- Uses seeded random number generation for reproducibility

## Building

### Install dependencies

```bash
npm install
```

### Build all widgets

```bash
npm run build
```

This produces optimized ESM bundles in `widgets/*/dist/widget.mjs`.

## Usage in MyST

Once built, widgets can be embedded in MyST Markdown using the `anywidget` directive:

```markdown
\```{anywidget} ./widgets/binhist/dist/widget.mjs
{"n": 10, "p": 0.5, "lo": 3, "hi": 7, "show_normal": false}
\```
```

## Releases

Each release on GitHub has a zip of the built bundles, `sticigui-widgets-vX.Y.Z.zip`, with one `<widget>/widget.mjs` per widget. The bundles include their CSS, so a MyST site can copy them in and point the `anywidget` directive at them.

To make a release, set `version` in `package.json`, merge, then tag `main` with `vX.Y.Z` and push the tag. The release workflow tests, builds and publishes the release; it stops if the tag doesn't match `package.json`.

## Documentation

The widget inventory can be browsed in this repository's [MyST documentation](https://sticigui.github.io/sticigui-widgets).
See [docs/design.md](docs/design.md) for how the repository works and the conventions it follows.


## References

- [Original SticiGui](https://www.stat.berkeley.edu/~stark/SticiGui/)
- [SticiGui source](https://github.com/pbstark/SticiGui): the reference for the original widgets' behavior
- [MyST Markdown](https://mystmd.org)
- [MyST anywidget example](https://github.com/jupyter-book/example-js-anywidget)
- [D3](https://d3js.org)
- [stdlib](https://stdlib.io)
