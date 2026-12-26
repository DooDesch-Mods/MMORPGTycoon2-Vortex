// SPDX-License-Identifier: MIT
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const logs = [];
const opened = [];
const load = Module._load;
Module._load = function (request, ...rest) {
  if (request === 'vortex-api') {
    return {
      log: (...args) => logs.push(args),
      util: {opn: target => { opened.push(target); return Promise.resolve(); }},
      selectors: {activeGameId: state => state.activeGameId},
      actions: {
        setModEnabled: (profileId, modId, enabled) => ({profileId, modId, enabled}),
        setActivator: (gameId, activator) => ({gameId, activator}),
      },
    };
  }
  if (request === 'winapi-bindings') return {RegGetValue: () => ({value: 42})};
  return load.call(this, request, ...rest);
};
const extension = require('../extension/index.js');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mt2-vortex-'));
test.after(() => fs.rmSync(root, {recursive: true, force: true}));
const game = fs.realpathSync.native(fs.mkdtempSync(path.join(root, 'game-')));
let notices = [];
const state = {
  activeGameId: 'mmorpgtycoon2',
  settings: {gameMode: {discovered: {mmorpgtycoon2: {path: game}}}},
  persistent: {profiles: {p1: {gameId: 'mmorpgtycoon2', modState: {inn: {enabled: true}}}}, mods: {mmorpgtycoon2: {}}},
};
const api = {
  getState: () => state,
  sendNotification: notice => notices.push(notice),
  dismissNotification: id => { notices = notices.filter(notice => notice.id !== id); },
};
const account = path.join('mt2fw-profile', 'game-data', (76561197960265728n + 42n).toString());
const classic = path.join(account, 'mod');
const cards = path.join(account, 'prefabs', 'characters');
const destinations = result => result.instructions.map(row => row.destination);
const sources = result => result.instructions.map(row => row.source);
const install = (files, archive) => extension.install(api, files, root, archive && path.join(root, archive));
const extraction = files => {
  const folder = fs.mkdtempSync(path.join(root, 'archive-'));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(folder, name)), {recursive: true});
    fs.writeFileSync(path.join(folder, name), text);
  }
  return folder;
};
const register = () => {
  const registered = {};
  extension.default({
    api: {...api, events: {on: () => {}}, onAsync: (event, handler) => { registered.event = event; registered.deployed = handler; }},
    once: callback => callback(),
    registerGame: value => { registered.game = value; },
    registerInstaller: id => { registered.installer = id; },
    registerAction: (group, position, icon, options, title, action, visible) => { registered.action = {group, title, action, visible}; },
  });
  return registered;
};

test('mods installed by extension 0.1.x are installed again, the Runtime first', async () => {
  const calls = [];
  const enabled = [];
  const mod = (archiveId, type, attributes = {}) => ({state: 'installed', archiveId, type, attributes});
  const old = {
    settings: {mods: {activator: {mmorpgtycoon2: 'mt2fw-hardlink'}}, gameMode: {discovered: {mmorpgtycoon2: {path: game}}}},
    persistent: {
      profiles: {p1: {gameId: 'mmorpgtycoon2', modState: {mounts: {enabled: true}, runtime: {enabled: true}}}},
      mods: {mmorpgtycoon2: {mounts: mod('a', '', {mt2fwModId: 'x.mounts'}), current: mod('b', ''), runtime: mod('c', 'mt2fw-runtime'), gone: mod('z', '', {mt2fwModId: 'x.gone'})}},
      downloads: {files: {a: {}, b: {}, c: {}}},
    },
  };
  notices = [];
  const emptied = path.join(game, 'x.mounts');
  const kept = path.join(game, 'x.gone');
  for (const folder of [emptied, kept]) {
    fs.mkdirSync(folder);
    fs.writeFileSync(path.join(folder, '__folder_managed_by_vortex'), '');
  }
  fs.writeFileSync(path.join(kept, 'mine.txt'), '');
  const oldProfile = path.join(game, '.mt2fw-vortex');
  fs.mkdirSync(oldProfile);
  await extension.repairLegacyInstalls({
    getState: () => old,
    sendNotification: notice => notices.push(notice),
    store: {dispatch: action => 'activator' in action ? calls.push('activator ' + action.activator) : enabled.push(action.modId)},
    events: {emit: (event, ...args) => {
      const done = args.pop();
      calls.push([event, ...args.filter(value => typeof value === 'string')].join(' '));
      done(null, event === 'start-install-download' ? 'new-' + args[0] : undefined);
    }},
  });
  assert.deepEqual(calls, ['activator undefined','remove-mod mmorpgtycoon2 runtime', 'start-install-download c', 'remove-mod mmorpgtycoon2 mounts', 'start-install-download a', 'deploy-mods']);
  assert.deepEqual(enabled, ['new-c', 'new-a']);
  assert.match(notices[0].message, /gone/);
  assert.deepEqual([fs.existsSync(emptied), fs.existsSync(kept), fs.existsSync(oldProfile)], [false, true, true]);
  assert.match(notices[0].message, /Worlds from 0\.1\.x/);
});

test('warns while the Framework is missing and offers its Nexus page', async () => {
  const {game: registeredGame, installer, event, deployed} = register();
  assert.deepEqual([registeredGame.id, installer, event], ['mmorpgtycoon2', 'mt2-mods', 'did-deploy']);
  notices = [];
  await registeredGame.setup({path: game});
  assert.deepEqual(notices.map(notice => notice.id), ['mt2-runtime-missing']);
  notices[0].actions[0].action();
  assert.match(opened.pop(), /mmorpgtycoon2\/mods\/25/);
  notices = [];
  await deployed('p1');
  assert.equal(notices.length, 1);
  fs.writeFileSync(path.join(game, 'mt2fw.json'), '{}');
  await deployed('p1');
  fs.rmSync(path.join(game, 'mt2fw.json'));
  assert.equal(notices.length, 0, 'a deployed Runtime dismisses the warning');
});

test('turns off symlink deployment, which the Framework refuses', () => {
  assert.deepEqual(register().game.compatible, {symlinks: false});
});

test('the toolbar button opens the profile folder of this game only', () => {
  const {action} = register();
  assert.equal(action.group, 'mod-icons');
  assert.equal(action.visible(), true);
  action.action();
  assert.equal(opened.pop(), game);
  fs.mkdirSync(path.join(game, 'mt2fw-profile'));
  action.action();
  assert.equal(opened.pop(), path.join(game, 'mt2fw-profile'));
});

test('runtime goes to the game folder with an mt2fw.json for the profile', () => {
  const result = install(['Runtime/', 'Runtime/framework-package.json', 'Runtime/WSOCK32.dll', 'Runtime/mt2fw/core.lua']);
  assert.deepEqual(destinations(result), ['framework-package.json', 'WSOCK32.dll', path.join('mt2fw', 'core.lua'), 'mt2fw.json']);
  assert.deepEqual(JSON.parse(result.instructions.at(-1).data), {enabled: true, profile: path.join(game, 'mt2fw-profile')});
});

test('framework mod goes to mods/<id> from a nested folder, with or without a byte order mark', () => {
  const folder = extraction({'pack/hello/mod.json': '\uFEFF{"id":"hello.world"}'});
  const result = extension.install(api, ['pack/hello/mod.json', 'pack/hello/main.lua', 'pack/readme.txt'], folder);
  const mod = path.join('mt2fw-profile', 'mods', 'hello.world');
  assert.deepEqual(destinations(result), [path.join(mod, 'mod.json'), path.join(mod, 'main.lua')]);
});

test('broken framework mods fail with a log line', () => {
  logs.length = 0;
  assert.throws(() => extension.install(api, ['mod.json'], extraction({'mod.json': '{"id":"../x"}'})), /invalid id/);
  assert.throws(() => extension.install(api, ['mod.json'], extraction({'mod.json': '{'})), /cannot be read/);
  assert.throws(() => install(['a/mod.json', 'b/mod.json']), /more than one framework mod/);
  assert.deepEqual(logs.map(row => row[0]), ['error', 'error', 'error']);
});

test('data folders at the top get a folder named after the archive, without the Nexus suffix', () => {
  const result = install(['buildings/inn.json', 'icons/inn.png', 'readme.txt'], 'network_cheat-3-1-0-1652199594.zip');
  const mod = path.join(classic, 'network_cheat');
  assert.deepEqual(destinations(result), [path.join(mod, 'buildings', 'inn.json'), path.join(mod, 'icons', 'inn.png'), path.join(mod, 'readme.txt')]);
  const dated = install(['buildings/inn.json'], 'Network Cheat 36 0.1.6 2026-12-25T21-50Z sXVZSJNIC.zip');
  assert.deepEqual(destinations(dated), [path.join(classic, 'Network Cheat', 'buildings', 'inn.json')]);
});

test('every data folder of the game counts, not only the common ones', () => {
  assert.deepEqual(destinations(install(['tweak/tweak.vrt'], 'taller.zip')), [path.join(classic, 'taller', 'tweak', 'tweak.vrt')]);
});

test('mod folders at the top stay and loose files are dropped', () => {
  const result = install(['TavernsAsInns/buildings/inn.json', 'readme.txt'], 'taverns.zip');
  assert.deepEqual(destinations(result), [path.join(classic, 'TavernsAsInns', 'buildings', 'inn.json')]);
  assert.throws(() => install(['readme.txt']), /no framework runtime, framework mod/);
  assert.throws(() => install(['actionbars.win', 'CursorBehaviours.txt']), /no framework runtime, framework mod/);
});

test('a root "mod" folder is not doubled', () => {
  const result = install(['mod/wow/abilityicons/fire.png', 'mod/gw/abilityicons/ice.png', 'readme.txt'], 'icons.rar');
  assert.deepEqual(destinations(result), [path.join(classic, 'wow', 'abilityicons', 'fire.png'), path.join(classic, 'gw', 'abilityicons', 'ice.png')]);
  assert.deepEqual(sources(result), [path.join('mod', 'wow', 'abilityicons', 'fire.png'), path.join('mod', 'gw', 'abilityicons', 'ice.png')]);
});

test('character card packs go to the game prefabs, in every published layout', () => {
  for (const files of [
    ['Druid.png', 'Mage.png'],
    ['characters/Druid.png', 'characters/Mage.png'],
    ['Cards - F1/Druid.png', 'Cards - F1/Mage.png', 'Cards - F1/readme.txt'],
    ['prefabs/characters/Druid.png', 'prefabs/characters/Mage.png'],
  ]) {
    const result = install(files, 'cards.zip');
    assert.deepEqual(destinations(result), [path.join(cards, 'Druid.png'), path.join(cards, 'Mage.png')], files[0]);
  }
});

test('PNG files that belong to a mod are not taken for character cards', () => {
  assert.deepEqual(destinations(install(['icons/fire.png'], 'x.zip')), [path.join(classic, 'x', 'icons', 'fire.png')]);
  assert.deepEqual(destinations(install(['pack/abilityicons/fire.png'], 'x.zip')), [path.join(classic, 'pack', 'abilityicons', 'fire.png')]);
  assert.deepEqual(destinations(install(['icon.png', 'manifest.json', 'materials/badge.mat'], 'Shield.zip')),
    ['icon.png', 'manifest.json', path.join('materials', 'badge.mat')].map(name => path.join(classic, 'Shield', name)));
});
