# Changelog

Versions follow the extension version in `extension/info.json`. Releases before 0.2.0 were published from the [MT2 Mod Framework repository](https://github.com/DooDesch-Mods/MMORPGTycoon2-ModFramework) as `vortex-v*` tags.

## 0.3.1

### Fixed

- After an update from 0.1.x, Vortex could not remove or update a mod ("Installation canceled"). The extension drops the deployment method of 0.1.x.
- Mods installed with 0.1.x did not load. The extension installs them again from their archives.
- Classic mods keep their folder name with the new Nexus download names.

### Worlds from 0.1.x

Do not delete `.mt2fw-vortex` in the game folder. Worlds saved with 0.1.x are there and are not moved. To keep them, follow [Update from 0.1.x](https://github.com/DooDesch-Mods/MMORPGTycoon2-Vortex#update-from-01x).

## 0.3.0

### Added

- Character card packs install into the game's Prefabs folder.
- **Open MT2 Profile Folder** in the **Open...** menu of the Mods page.
- Managing the game without the MT2 Mod Framework shows a warning with a button to its Nexus page.

### Fixed

- Archives with a `mod` folder at the root no longer get a second `mod` folder, which the game does not read.
- Classic mods that start with a less common game folder, such as `tweak` or `abilityicons`, get their own mod folder.
- The Framework warning also appears when only framework mods are enabled.

### Changed

- The folder of a classic mod no longer carries the Nexus version number.

### Install

If you installed a character card pack or the icon megapack with an earlier version, right-click it in Vortex, choose **Reinstall** and apply (deploy).

## 0.2.2

### Fixed

- Vortex no longer offers symlink deployment for MMORPG Tycoon 2. The Framework refuses symlinked mod files, so every mod showed as inactive with "Symbolic links are not allowed".

### Install

If your mods show that error, open Vortex **Settings > Mods**, move the **Mod Staging Folder** to the game's drive, set **Deployment Method** to **Hardlink Deployment** and deploy.

## 0.2.1

- The extension now lives in its own repository, [MMORPGTycoon2-Vortex](https://github.com/DooDesch-Mods/MMORPGTycoon2-Vortex). README and links are updated; the extension itself is unchanged from 0.2.0.

## 0.2.0

### Changed

- Deploy with Vortex's own hardlink deployment. The staging folder must be on the same drive as the game.
- Install the runtime and framework mods into one framework profile, `<game>\mt2fw-profile`, shared by all Vortex profiles.
- Install classic mods without `mod.json`, not only scenery packs. They need the player runtime.
- Write every install step and failure to the Vortex log.

### Removed

- Protected copy deployment, the game build check, ownership records and per-profile saves.

### Install

Purge in Vortex before installing 0.2.0, then install the extension ZIP, restart Vortex and deploy. The [update steps](https://github.com/DooDesch-Mods/MMORPGTycoon2-Vortex#update-from-01x) list leftover files to delete and how to keep your worlds.

## Earlier versions

The 0.1 releases added MMORPG Tycoon 2 to Vortex and could install classic scenery packs. The last of them also worked with the staging folder on another drive by copying files. 0.2.0 replaced the copying with Vortex's hardlink deployment, so the staging folder belongs on the game's drive.
