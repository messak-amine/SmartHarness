'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createState } = require('../lib/state');

async function component() {
  const { default: ui } = await import('../ui/dashboard.mjs');
  const vm = { ...ui.data(), msg: { payload: createState() } };
  for (const [key, method] of Object.entries(ui.methods)) vm[key] = method.bind(vm);
  for (const [key, computed] of Object.entries(ui.computed)) Object.defineProperty(vm, key, { get: () => computed.call(vm) });
  return vm;
}

test('Présentation : archives séparées de UNKNOWN, graphiques vides sans valeurs inventées', async () => {
  const vm = await component();
  vm.data.history = [{ event_id: 1, circuit: 1, ecu: 'A', fault_code: 0 }];
  assert.deepEqual(vm.summary, { fault: 0, recovered: 0, unknown: 4 });
  assert.equal(vm.typeCounts[1].count, 1);
  vm.data.history = [];
  assert.ok(vm.circuitCounts.every(c => c.count === 0 && c.percent === 0));
  assert.deepEqual(vm.donutStyle, { background: 'var(--border)' });
});

test('Présentation : filtres combinés, répétitions conservées et graphiques indépendants des filtres', async () => {
  const vm = await component();
  vm.data.history = [
    { event_id: 4, circuit: 1, ecu: 'A', fault_code: 1, seq: 0 },
    { event_id: 3, circuit: 1, ecu: 'A', fault_code: 1, seq: 0 },
    { event_id: 2, circuit: 1, ecu: 'A', fault_code: 0 },
    { event_id: 1, circuit: 4, ecu: 'B', fault_code: 2 }
  ];
  vm.selectCircuit(1); vm.ecuFilter = 'A'; vm.typeFilter = '1';
  assert.deepEqual(vm.rows.map(r => r.event_id), [4, 3]);
  assert.deepEqual(vm.typeCounts.map(t => t.count), [2, 1, 1]);
  assert.deepEqual(vm.circuitCounts.map(c => c.count), [3, 0, 0, 1]);
  vm.ecuFilter = 'B'; assert.equal(vm.rows.length, 0);
  vm.resetFilters(); assert.equal(vm.rows.length, 4);
});

test('Présentation : panne et intermittence actives, résolution sans affirmation de santé', async () => {
  const vm = await component();
  ['FAULT', 'INTERMITTENT', 'RECOVERED', 'UNKNOWN'].forEach((status, i) => { vm.data.circuits[i].status = status; });
  assert.deepEqual(vm.summary, { fault: 2, recovered: 1, unknown: 1 });
  assert.equal(vm.tone(vm.data.circuits[1]), 'fault');
  assert.equal(vm.label('RECOVERED'), 'RÉSOLUTION REÇUE');
  vm.data.gateway = 'offline'; assert.equal(vm.gatewayLabel, 'Hors ligne');
  assert.equal(vm.summary.recovered, 1);
});

test('Réception visuelle : archives silencieuses, doublons reconnus par leur ID SQLite', async () => {
  const vm = await component();
  const archive = [{ event_id: 10, circuit: 1, seq: 0 }];
  vm.markNewReceptions(archive, undefined);
  vm.markNewReceptions(archive, []);
  assert.deepEqual(vm.activity, {});
  vm.data.circuits[0].last = { seq: 0 };
  const repeated = [{ event_id: 11, circuit: 1, seq: 0 }, ...archive];
  vm.markNewReceptions(repeated, archive);
  assert.equal(vm.activity[1], 11);
  vm.markNewReceptions(repeated, repeated);
  assert.deepEqual(vm.activity, { 1: 11 });
});

test('Routage : liens directs validés et valeurs inconnues ramenées à la vue initiale', async () => {
  const vm = await component();
  assert.deepEqual(vm.routeValues({ shView:'history', shCircuit:'3', shEcu:'B', shType:'0' }),
    { section:'history', filter:'3', ecuFilter:'B', typeFilter:'0' });
  assert.deepEqual(vm.routeValues({ shView:'invalid', shCircuit:['1','2'], shEcu:'C', shType:'8' }),
    { section:'overview', filter:'all', ecuFilter:'all', typeFilter:'all' });
  vm.$route = { query: { unrelated:'kept', shCircuit:'4' } };
  assert.deepEqual(vm.routeQuery('analytics'), { unrelated:'kept', shView:'analytics' });
});


test('Préférences : défauts sûrs, persistance avant rendu et stockage indisponible', async t => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: undefined });
  t.after(() => { if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor); else delete globalThis.localStorage; });
  const saved = new Map();
  globalThis.localStorage = { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) };
  const vm = await component();
  assert.equal(vm.theme, 'dark'); assert.equal(vm.language, 'fr');
  vm.setTheme('light'); vm.setLanguage('en');
  const reloaded = await component();
  assert.equal(reloaded.theme, 'light'); assert.equal(reloaded.language, 'en');
  reloaded.setTheme('invalid'); reloaded.setLanguage('invalid');
  assert.equal(reloaded.theme, 'light'); assert.equal(reloaded.language, 'en');
  saved.set('smartharness.theme', 'invalid'); saved.set('smartharness.language', 'invalid');
  assert.equal((await component()).theme, 'dark'); assert.equal((await component()).language, 'fr');
  globalThis.localStorage = { getItem() { throw Error('denied'); }, setItem() { throw Error('denied'); } };
  const blocked = await component();
  blocked.setTheme('light'); blocked.setLanguage('en');
  assert.equal(blocked.theme, 'light'); assert.equal(blocked.language, 'en');
});

test('Traductions : états, circuits, erreurs et nombres sans mutation des diagnostics', async () => {
  const vm = await component();
  vm.data.history = [{event_id:1,circuit:3,ecu:'B',fault_code:1,seq:65535,voltage_mv:12000}];
  vm.section = 'history'; vm.filter = '3'; vm.ecuFilter = 'B'; vm.typeFilter = '1';
  const before = JSON.stringify(vm.data);
  const route = vm.routeValues({shView:'history',shCircuit:'3',shEcu:'B',shType:'1'});
  vm.setLanguage('en'); vm.setTheme('light');
  assert.equal(vm.currentView, 'History');
  assert.deepEqual([1,2,3,4].map(id=>vm.circuitName(id)), ['Headlights','Indicators','Brake Lights','Ventilation']);
  assert.deepEqual(['FAULT','RECOVERED','UNKNOWN'].map(s=>vm.label(s)), ['FAULT · disconnection','RECOVERY RECEIVED','UNKNOWN']);
  assert.equal(vm.errorLabel('JSON invalide'), 'Invalid JSON');
  assert.equal(vm.errorLabel('seq: entier uint16 requis'), 'seq: uint16 integer required');
  assert.equal(vm.number(12000), '12,000');
  assert.equal(vm.time(null), 'No reception');
  assert.equal(vm.rows.length, 1);
  assert.equal(JSON.stringify(vm.data), before);
  assert.equal(vm.section, route.section); assert.equal(vm.filter, route.filter);
  assert.equal(vm.ecuFilter, route.ecuFilter); assert.equal(vm.typeFilter, route.typeFilter);
  vm.setLanguage('fr');
  assert.equal(vm.circuitName(3), 'Feux stop');
  assert.equal(vm.number(12000), (12000).toLocaleString('fr-FR'));
});


test('Graphique animé : proportions issues des réceptions, doublons inclus', async () => {
  const vm = await component();
  vm.data.history = [{fault_code:1},{fault_code:1},{fault_code:0},{fault_code:2}];
  assert.deepEqual(vm.donutStyle, {'--sh-fault-end':'50%','--sh-recovery-end':'75%'});
  vm.setLanguage('en'); vm.setTheme('light');
  assert.deepEqual(vm.donutStyle, {'--sh-fault-end':'50%','--sh-recovery-end':'75%'});
});

test('Analyses claires : pourcentages de la fenêtre, répétitions incluses, vide sans pourcentage', async () => {
  const vm = await component();
  vm.data.total = 1200;
  assert.equal(vm.historyShare(0), null);
  assert.equal(vm.percentage(vm.historyShare(0)), '—');
  vm.data.history = [
    { ecu:'A', circuit:1, fault_code:1, seq:0 },
    { ecu:'A', circuit:1, fault_code:1, seq:0 },
    { ecu:'B', circuit:3, fault_code:0, seq:1 }
  ];
  const before = JSON.stringify(vm.data);
  assert.deepEqual(vm.ecuCounts.map(e=>e.count), [2,1]);
  assert.equal(vm.historyShare(vm.ecuCounts[0].count), 2/3);
  vm.setLanguage('en');
  assert.equal(vm.percentage(vm.historyShare(2)), '66.7%');
  vm.setLanguage('fr');
  assert.match(vm.percentage(vm.historyShare(2)), /^66,7\s%$/);
  vm.filter='3'; vm.typeFilter='0';
  assert.equal(vm.historyShare(vm.typeCounts[0].count), 2/3);
  assert.equal(vm.circuitCounts[0].percent, 100);
  assert.equal(JSON.stringify(vm.data), before);
});
