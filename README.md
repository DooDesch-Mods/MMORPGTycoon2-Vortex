# MMORPG Tycoon 2 Vortex Extension

> 🛟 **Need help or found a bug?** Get support at [support.doodesch.de/vortex](https://support.doodesch.de/vortex).

[![Discord](https://mods.doodesch.de/img/badge.svg)](https://mods.doodesch.de)

Install MMORPG Tycoon 2 mods with Vortex.

Needs MMORPG Tycoon 2 game build 26719430 on Steam (Windows x64), Vortex 2.8.2 or later and the current MT2 Mod Framework Runtime. The Framework loads the mods, and this extension puts them in the right folder.

## Install

1. Install the **MMORPG Tycoon 2 Vortex Extension** (https://www.nexusmods.com/site/mods/2465) and restart Vortex.
2. Install the **Framework Runtime** `MT2Framework-<version>-windows-x64.zip` from https://www.nexusmods.com/mmorpgtycoon2/mods/25 (not the SDK ZIP).
3. Install the mod (for Multiplayer: the Multiplayer ZIP from https://www.nexusmods.com/mmorpgtycoon2/mods/28), enable it and deploy.
4. Start the game through Steam.

If mods show ['Symbolic links are not allowed'](#symbolic-links-are-not-allowed), move the Vortex Mod Staging Folder to the game's drive and set Deployment Method to Hardlink Deployment.

## Symbolic links are not allowed

Mods show as inactive with this error when Vortex deploys them as symbolic links, which the Framework refuses.

1. Close the game.
2. Update this extension to 0.2.2 or later and restart Vortex.
3. Open **Settings > Mods** in Vortex and move the **Mod Staging Folder** to the game's drive.
4. Set **Deployment Method** to **Hardlink Deployment**.
5. Deploy.

Hardlink Deployment needs the staging folder on the same drive as the game.

## Vortex guide

### First setup

Besides the requirements above, the Vortex Mod Staging Folder must be on the same drive as the game.

1. Close the game. If you installed the Framework by hand or with its old helper, remove it with that helper first.
2. Download `MMORPGTycoon2-Vortex-<version>.zip` from [Nexus Mods](https://www.nexusmods.com/site/mods/2465) or the [GitHub releases](https://github.com/DooDesch-Mods/MMORPGTycoon2-Vortex/releases).
3. In Vortex, open **Extensions**, install the ZIP with **Drop File(s)** and restart Vortex.
4. Manage **MMORPG Tycoon 2** and select your Steam installation.
5. Open **Settings > Mods**, put the **Mod Staging Folder** on the game's drive and set **Deployment Method** to **Hardlink Deployment**.
6. Install the Framework Runtime ZIP as a mod, enable it and deploy. While it is missing, Vortex shows a warning with a button to its Nexus page.
7. Install your mod ZIPs, enable them and deploy.
8. Start the game through Steam. **F10** opens the **Mods** menu.

Keep the game closed while you deploy. Current Vortex versions call this **Apply**.

**Open MT2 Profile Folder**, in the **Open...** menu of the Mods page, opens the folder with your worlds, cards and Framework logs.

### Your worlds and settings

With the Runtime deployed, the game stores worlds and settings in `<game>\mt2fw-profile\game-data`. Worlds you made without the Runtime are not imported. All Vortex profiles share this one folder.

### Classic mods

Classic mods are mods without a `mod.json`, such as scenery, buildings and icons. They load only while the Framework Runtime is enabled and deployed.

### Character cards

A ZIP of card PNGs installs into the game's Prefabs folder. In game, open **Design**, pick a class, open **Prefabs** and choose **Import**.

Keep Steam signed in when you install a classic mod or a card pack, so the extension finds your account folder. With Steam closed, the install works only if exactly one account folder exists.

Tools and patches that replace single files of another mod are not installed. Follow their own instructions.

### After a game update

The Runtime still loads on a new game build. Features whose game code changed stay disabled until a Runtime update.

### After moving the game folder

The Runtime stores the full path of the game folder in `mt2fw.json`. Set the new location in Vortex, right-click the Runtime mod, choose **Reinstall** and deploy.

### Update from 0.1.x

Close the game, update the extension and restart Vortex. The extension drops the deployment method of 0.1.x and installs the mods of 0.1.x again from their archives. The **Downloads** archive of each mod must still be there.

**Do not delete `<game>\.mt2fw-vortex`.** Worlds saved with 0.1.x are there, and the extension does not move them. To keep them:

1. Close the game.
2. If `<game>\mt2fw-profile\game-data` already exists, make a copy of it first. Files with the same name are replaced in the next step.
3. Copy the contents of `<game>\.mt2fw-vortex\profiles\vortex-<profile-id>\game-data` into `<game>\mt2fw-profile\game-data`.

### Remove

1. Close the game.
2. Disable the mods and purge in Vortex.
3. Remove the extension and restart Vortex.

Your worlds and settings stay in `<game>\mt2fw-profile\game-data`.

### Your own mods

While you work on a mod, keep its folder directly in `<game>\mt2fw-profile\mods`. To test it like a player, pack it into a ZIP and install that ZIP in Vortex. New to modding? Start with [Create your first mod](https://doodesch-mods.github.io/MMORPGTycoon2-ModFramework/quickstart.html).

## Where files go

| Archive contains | Installed to |
| --- | --- |
| `framework-package.json` (Framework Runtime) | the game folder, plus a generated `mt2fw.json` that points the Runtime at `<game>\mt2fw-profile` |
| `mod.json` (framework mod) | `<game>\mt2fw-profile\mods\<id>\` |
| only PNGs in one folder, or in a `characters` folder (character cards) | `<game>\mt2fw-profile\game-data\<SteamID64>\prefabs\characters\` |
| anything else (classic mod) | `<game>\mt2fw-profile\game-data\<SteamID64>\mod\<folder>\` |

A classic archive that starts with a game data folder, such as `buildings`, `icons` or `scenery`, goes into a folder named after the archive. Otherwise each top-level folder is a mod folder, and loose files such as readmes are skipped. A `mod` folder at the root of an archive is not repeated.

## Report a problem

Use [support.doodesch.de/vortex](https://support.doodesch.de/vortex) or open a [GitHub issue](https://github.com/DooDesch-Mods/MMORPGTycoon2-Vortex/issues). Add your Vortex version, extension version, deployment method and the error text.

The extension writes every install step and failure to the Vortex log (`%APPDATA%\Vortex\vortex.log`) with the prefix `MT2:`.

## More

- [Changelog](https://github.com/DooDesch-Mods/MMORPGTycoon2-Vortex/blob/main/CHANGELOG.md)
- [Build and release](https://github.com/DooDesch-Mods/MMORPGTycoon2-Vortex/blob/main/CONTRIBUTING.md)

## License

Original extension code is MIT. The real-game artwork `extension/gameart.png` keeps its own rights, recorded in `media.json`.
