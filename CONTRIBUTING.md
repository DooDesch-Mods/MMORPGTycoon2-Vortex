# Contributing

## Build and test

```powershell
node --test
```

```powershell
python tools/release.py package
```

`package` writes `dist/` with the ZIP, `SHA256SUMS.txt` and the release notes. The ZIP holds `index.js`, `info.json`, `gameart.png`, `package.json`, `README.md` and `LICENSE` at its root.

- The version lives in `extension/info.json` only.
- Steam app ID: 486860.
- Nexus game ID: 4452.

## Release

Maintainer only.

1. Set the version in `extension/info.json`.
2. Add a `## <version>` section with at least one bullet to `CHANGELOG.md`.
3. Update the version numbers in `README.md` and `listing/` if the game build, Vortex minimum or Framework Runtime changed.
4. Push the tag `v<version>`.

The Release workflow builds the ZIP, creates the GitHub release and uploads the file to Nexus. The Nexus page text in `listing/` goes online by hand.
