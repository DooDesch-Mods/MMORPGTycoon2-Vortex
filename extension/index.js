// SPDX-License-Identifier: MIT
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const {log, util, selectors, actions} = require('vortex-api');

const GAME_ID = 'mmorpgtycoon2';
const STEAM_APP_ID = '486860';
// One framework profile inside the game folder keeps every deployment target on the game's drive,
// which Vortex's hardlink deployment needs.
const PROFILE = 'mt2fw-profile';
// The files tab serves free and premium accounts alike: its download button hands the file to Vortex.
const FRAMEWORK_PAGE = 'https://www.nexusmods.com/mmorpgtycoon2/mods/25?tab=files';
const NOTICE = 'mt2-runtime-missing';
// Top-level folders of the game's own data archives (Data\*.zip). A classic archive that starts with one
// of them has no mod folder of its own.
const DATA_DIRS = new Set(('abilityicons artpacks blocks bridge_themes brushes building_themes buildings canvas codex costumes '
  + 'default depots desktop docks dungeon dungeon_ui effect emoji gizmo goals gradients history hud i18n icons logo_elements '
  + 'logo_templates logo_textures logocreator_ui materials megatooltip name_filter particles portals prefab_assets '
  + 'region_pictures release scenarios scenery scenerybrush_defaults shaders skeletons slug_icons techs terrainstyle todo '
  + 'tweak vehicles wall_themes weapons widget zones').split(' '));
const DOCUMENT = /\.(txt|md|pdf|url|rtf|docx?)$/i;

function fail(message, details) {
  log('error', 'MT2: ' + message, details);
  throw new Error('MMORPG Tycoon 2: ' + message);
}

function gamePath(api) {
  const discovered = api.getState().settings.gameMode.discovered[GAME_ID]?.path;
  if (!discovered) fail('the game is not discovered yet');
  // The framework loader rejects a profile path whose letter case differs from the real folder.
  return fs.realpathSync.native(discovered);
}

// The game reads classic mods and character cards from <data>/<SteamID64>. With the framework runtime,
// <data> is the profile's game-data.
function steamId(api) {
  try {
    const user = require('winapi-bindings').RegGetValue('HKEY_CURRENT_USER', 'Software\\Valve\\Steam\\ActiveProcess', 'ActiveUser').value;
    if (user) return (76561197960265728n + BigInt(user)).toString();
    log('info', 'MT2: no Steam user is signed in; looking for one account folder');
  } catch (error) {
    log('warn', 'MT2: reading the Steam user from the registry failed; looking for one account folder', error.message);
  }
  const roots = [path.join(gamePath(api), PROFILE, 'game-data'), path.join(process.env.APPDATA || '', 'VectorStorm', 'MMORPG Tycoon 2')];
  const ids = new Set(roots.flatMap(root => {
    try { return fs.readdirSync(root).filter(name => /^7656\d{13}$/.test(name)); }
    catch (error) { log('info', 'MT2: no account folders in ' + root, error.code); return []; }
  }));
  if (ids.size !== 1) fail('sign in to Steam before installing a classic mod or character card (' + ids.size + ' account folders found)');
  return [...ids][0];
}

function open(target) {
  return util.opn(target).catch(error => log('warn', 'MT2: could not open ' + target, error.message));
}

// Every mod loads through the Framework Runtime; a deployed Runtime is recognised by its mt2fw.json.
function checkRuntime(api, root) {
  if (fs.existsSync(path.join(root, 'mt2fw.json'))) {
    log('debug', 'MT2: the Framework Runtime is deployed');
    api.dismissNotification(NOTICE);
    return;
  }
  log('warn', 'MT2: the Framework Runtime is not deployed, so no mod loads', root);
  api.sendNotification({
    id: NOTICE, type: 'warning', title: 'MT2 Mod Framework needed', allowSuppress: true,
    message: 'Install and enable the MT2 Mod Framework, then apply (deploy) your mods. Mods load only through it.',
    actions: [{title: 'Get it on Nexus', action: () => open(FRAMEWORK_PAGE)}],
  });
}

// Extension 0.1.x installed into a profile folder of its own, with mod types of its own. With the current
// deployment those installs land in the wrong place or nowhere.
const LEGACY_TYPES = ['mt2fw-runtime', 'mt2fw-classic-scenery'];
const isLegacy = mod => LEGACY_TYPES.includes(mod.type) || Boolean(mod.attributes?.mt2fwModId || mod.attributes?.mt2fwClassicId);
let repairing = false;

// Vortex events answer through a last callback argument (error, result).
const emit = (api, event, ...args) => new Promise((resolve, reject) =>
  api.events.emit(event, ...args, (error, result) => error ? reject(error) : resolve(result)));

// Extension 0.1.x also had a deployment method of its own, and Vortex keeps that choice. While it is set,
// Vortex can neither remove nor update a mod ("No deployment method active").
function replaceLegacyDeployment(api) {
  const current = api.getState().settings.mods?.activator?.[GAME_ID];
  if (current !== 'mt2fw-hardlink') return log('debug', 'MT2: deployment method', current);
  log('info', 'MT2: dropping the deployment method of an old extension version', current);
  // Without a choice Vortex takes the first method that works on this system, as for a newly added game.
  api.store.dispatch(actions.setActivator(GAME_ID, undefined));
}

// Undeploying a framework mod of 0.1.x leaves its folder in the game folder, holding only Vortex's marker file.
function removeLeftovers(api, ids) {
  for (const id of ids) {
    try {
      const folder = path.join(gamePath(api), id);
      if (fs.readdirSync(folder).some(name => name !== '__folder_managed_by_vortex')) {
        log('warn', 'MT2: keeping a folder of an old install that holds other files', folder);
        continue;
      }
      fs.rmSync(folder, {recursive: true});
      log('info', 'MT2: removed the empty folder of an old install', folder);
    } catch (error) {
      log(error.code === 'ENOENT' ? 'debug' : 'warn', 'MT2: could not remove the folder of an old install: ' + id, error.message);
    }
  }
}

// Installs every such mod again from its archive with the current installer and keeps it enabled where it was.
async function repairLegacyInstalls(api) {
  if (repairing) return log('debug', 'MT2: a repair of old installs is already running');
  replaceLegacyDeployment(api);
  const {persistent} = api.getState();
  const legacy = Object.entries(persistent.mods[GAME_ID] ?? {}).filter(([, mod]) => mod.state === 'installed' && isLegacy(mod))
    .sort(([, a], [, b]) => Number(b.type === 'mt2fw-runtime') - Number(a.type === 'mt2fw-runtime'));
  if (!legacy.length) return log('debug', 'MT2: no installs of an old extension version');
  repairing = true;
  log('info', 'MT2: installing again what an old extension version installed', legacy.map(([id]) => id));
  const failed = [];
  try {
    for (const [modId, mod] of legacy) {
      const name = mod.attributes?.customFileName || mod.attributes?.logicalFileName || mod.attributes?.name || modId;
      if (!persistent.downloads?.files[mod.archiveId]) {
        log('error', 'MT2: the archive is gone, so this mod cannot be installed again', modId);
        failed.push(name);
        continue;
      }
      const enabledIn = Object.entries(persistent.profiles)
        .filter(([, profile]) => profile.gameId === GAME_ID && profile.modState?.[modId]?.enabled).map(([id]) => id);
      try {
        await emit(api, 'remove-mod', GAME_ID, modId);
        const installed = await emit(api, 'start-install-download', mod.archiveId, {allowAutoEnable: false});
        for (const profileId of enabledIn) api.store.dispatch(actions.setModEnabled(profileId, installed, true));
        log('info', 'MT2: installed again', installed);
      } catch (error) {
        log('error', 'MT2: could not install ' + modId + ' again', error.message);
        failed.push(name);
      }
    }
    await emit(api, 'deploy-mods');
    removeLeftovers(api, legacy.map(([, mod]) => mod.attributes?.mt2fwModId).filter(id => /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/.test(id)));
  } catch (error) {
    log('error', 'MT2: deploying after the repair failed', error.message);
  } finally {
    repairing = false;
  }
  // 0.1.x kept worlds in its profile folder. The extension never moves or deletes that folder.
  const worlds = gamePath(api) && fs.existsSync(path.join(gamePath(api), '.mt2fw-vortex'))
    ? ' Worlds from 0.1.x are still in .mt2fw-vortex in the game folder. The README says how to keep them.' : '';
  api.sendNotification(failed.length
    ? {id: 'mt2-repair', type: 'warning', title: 'MT2 mods to install again',
      message: 'Remove these mods and install them again: ' + failed.join(', ') + '.' + worlds}
    : {id: 'mt2-repair', type: 'success', title: 'MT2 mods repaired',
      message: 'An older version of this extension had installed them. They are installed again.' + worlds});
}

// Character cards are PNG files the game imports from prefabs/characters. An archive is a card pack when
// everything but its documents is a PNG in one folder that the game does not read as mod data.
function cardEntries(entries) {
  const content = entries.filter(({parts}) => !DOCUMENT.test(parts.at(-1)));
  if (!content.length || content.some(({parts}) => !/\.png$/i.test(parts.at(-1)))) return [];
  if (new Set(content.map(({parts}) => parts.slice(0, -1).join('/'))).size !== 1) return [];
  const folder = content[0].parts.slice(0, -1);
  const isCards = folder.at(-1)?.toLowerCase() === 'characters' || folder.length === 0
    || (folder.length === 1 && !DATA_DIRS.has(folder[0].toLowerCase()));
  return isCards ? content : [];
}

// Nexus appends "-<mod id>-<version>-<upload time>" or " <mod id> <version> <upload date> <code>" to a download.
// Without it the folder keeps its name across updates.
const NEXUS_SUFFIX = /(-\d+(-[\dv]+)*-\d{10}| \d+ \S+ \d{4}-\d\d-\d\dT\d\d-\d\dZ \w+)$/;
const modName = archive => path.basename(archive, path.extname(archive)).replace(NEXUS_SUFFIX, '');

const copyTo = (row, destination) => ({type: 'copy', source: row.join(path.sep), destination});

function installClassic(api, rows, archive) {
  let entries = rows.map(row => ({row, parts: row}));
  // Some packs have the game's own "mod" folder as their root, to be unpacked next to it.
  const nested = rows.filter(row => row.length > 1);
  if (nested.length && nested.every(row => row.length > 2 && row[0].toLowerCase() === 'mod')) {
    entries = entries.filter(entry => entry.row.length > 1).map(({row}) => ({row, parts: row.slice(1)}));
  }
  const cards = cardEntries(entries);
  const account = () => path.join(PROFILE, 'game-data', steamId(api));

  if (cards.length) {
    const destination = path.join(account(), 'prefabs', 'characters');
    log('info', 'MT2: installing character cards into ' + destination, {files: cards.length});
    return cards.map(({row, parts}) => copyTo(row, path.join(destination, parts.at(-1))));
  }

  const wrap = entries.some(({parts}) => parts.length > 1 && DATA_DIRS.has(parts[0].toLowerCase()));
  // Without a wrapping folder, every top-level folder is a mod folder; loose top-level files are readmes.
  const kept = wrap ? entries : entries.filter(({parts}) => parts.length > 1);
  if (!kept.length) fail('the archive has no framework runtime, framework mod, classic mod folder or character cards');
  const destination = path.join(account(), 'mod', ...(wrap ? [modName(archive)] : []));
  log('info', 'MT2: installing a classic mod into ' + destination, {files: kept.length, skipped: entries.length - kept.length, wrapped: wrap});
  return kept.map(({row, parts}) => copyTo(row, path.join(destination, ...parts)));
}

function install(api, files, extraction, archivePath) {
  const rows = files.filter(file => !/[\\/]$/.test(file)).map(file => file.split(/[\\/]/));
  const named = name => rows.filter(row => row.at(-1).toLowerCase() === name).sort((a, b) => a.length - b.length);
  const copy = (root, destination) => rows
    .filter(row => row.length > root.length && root.every((part, index) => row[index] === part))
    .map(row => copyTo(row, path.join(destination, ...row.slice(root.length))));

  const [runtime] = named('framework-package.json');
  if (runtime) {
    const profile = path.join(gamePath(api), PROFILE);
    const instructions = copy(runtime.slice(0, -1), '');
    instructions.push({type: 'generatefile', destination: 'mt2fw.json', data: JSON.stringify({enabled: true, profile}, null, 2)});
    log('info', 'MT2: installing the framework runtime into the game folder', {files: instructions.length - 1, profile});
    return {instructions};
  }

  const manifests = named('mod.json');
  if (manifests.length) {
    if (manifests[1]?.length === manifests[0].length) fail('the archive holds more than one framework mod', manifests.map(row => row.join('/')));
    let id;
    try {
      id = JSON.parse(fs.readFileSync(path.join(extraction, ...manifests[0]), 'utf8').replace(/^\uFEFF/, '')).id;
    } catch (error) { fail('mod.json cannot be read', error.message); }
    if (typeof id !== 'string' || !/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/.test(id)) fail('mod.json has an invalid id', id);
    const instructions = copy(manifests[0].slice(0, -1), path.join(PROFILE, 'mods', id));
    log('info', 'MT2: installing framework mod ' + id, {files: instructions.length});
    return {instructions};
  }

  return {instructions: installClassic(api, rows, archivePath || extraction)};
}

function main(context) {
  context.registerGame({
    id: GAME_ID,
    name: 'MMORPG Tycoon 2',
    mergeMods: true,
    // The Framework refuses symlinked mod files, so Vortex must never pick symlink deployment.
    compatible: {symlinks: false},
    queryArgs: {steam: [{id: STEAM_APP_ID}]},
    queryModPath: () => '.',
    logo: 'gameart.png',
    executable: () => 'MT2.exe',
    requiredFiles: ['MT2.exe'],
    requiresLauncher: () => Promise.resolve({launcher: 'steam'}),
    environment: {SteamAppId: STEAM_APP_ID},
    details: {steamAppId: Number(STEAM_APP_ID), nexusPageId: GAME_ID},
    // Runs each time the game becomes the managed game.
    setup: discovery => Promise.resolve(checkRuntime(context.api, discovery.path)),
  });
  context.registerInstaller('mt2-mods', 25, (files, gameId) => Promise.resolve({supported: gameId === GAME_ID, requiredFiles: []}),
    async (files, extraction, gameId, progress, choices, unattended, archivePath) => install(context.api, files, extraction, archivePath));
  context.registerAction('mod-icons', 300, 'open-ext', {}, 'Open MT2 Profile Folder', () => {
    const game = gamePath(context.api);
    const profile = path.join(game, PROFILE);
    // The profile appears with the first install or game start.
    open(fs.existsSync(profile) ? profile : game);
  }, () => selectors.activeGameId(context.api.getState()) === GAME_ID);
  context.once(() => {
    context.api.events.on('gamemode-activated', gameId => {
      if (gameId !== GAME_ID) return log('debug', 'MT2: another game was activated', gameId);
      return repairLegacyInstalls(context.api).catch(error => log('error', 'MT2: the repair of old installs failed', error.message));
    });
    context.api.onAsync('did-deploy', async profileId => {
      const state = context.api.getState();
      const profile = state.persistent.profiles[profileId];
      if (profile?.gameId !== GAME_ID) return log('debug', 'MT2: deployment of another game', profileId);
      if (!Object.values(profile.modState ?? {}).some(mod => mod.enabled)) return log('debug', 'MT2: deployed without mods');
      checkRuntime(context.api, gamePath(context.api));
    });
  });
  log('info', 'MT2: game extension registered');
  return true;
}

module.exports = {default: main, install, repairLegacyInstalls};
