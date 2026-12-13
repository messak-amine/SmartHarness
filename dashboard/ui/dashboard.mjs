// Presentation only: no MQTT publication, database writes or event subscriptions.
export default {
  data() {
    // FlowFuse extracts each component method separately; keep dependencies inside it.
    const french = { 'AUTOMOTIVE DIAGNOSTIC SYSTEM': 'SYSTÈME DE DIAGNOSTIC AUTOMOBILE', 'Automotive Diagnostic': 'Diagnostic automobile', 'Command Center': 'Centre de supervision' };
    const english = {
      "Navigation SmartHarness": "SmartHarness navigation",
      "SmartHarness, vue d’ensemble": "SmartHarness overview",
      "AUTOMOTIVE DIAGNOSTIC SYSTEM": "AUTOMOTIVE DIAGNOSTIC SYSTEM",
      "Réduire le menu": "Collapse menu",
      "SUPERVISION": "MONITORING",
      "Sections": "Sections",
      "Chaîne de diagnostic": "Diagnostic chain",
      "Automotive Diagnostic": "Automotive Diagnostic",
      "Command Center": "Command Center",
      "Diagnostics du faisceau · Simulation des ECU A et B": "Wiring diagnostics · ECU A and B simulation",
      "RÉCEPTION UTC": "RECEIVED UTC",
      "Horodatage Node-RED · UTC": "Node-RED timestamp · UTC",
      "Connexions": "Connections",
      "Broker MQTT": "MQTT broker",
      "Présence ECU": "ECU presence",
      "Non déterminée": "Undetermined",
      "Les derniers diagnostics restent affichés. La présence des ECU n’est pas confirmée.": "The latest diagnostics remain displayed. ECU presence is unconfirmed.",
      "Dernière anomalie :": "Latest issue:",
      "· Rejets :": "· Rejected:",
      "· Écritures échouées :": "· Failed writes:",
      "réceptions en base · fenêtre de": "stored receptions · window of",
      "lignes": "rows",
      "Résumé des derniers diagnostics": "Latest diagnostic summary",
      "Défauts actifs reçus": "Active faults received",
      "Dernier diagnostic : panne active": "Latest diagnostic: active fault",
      "Résolutions reçues": "Recoveries received",
      "Santé actuelle non vérifiée": "Current health unverified",
      "États inconnus": "Unknown states",
      "Aucun diagnostic dans cette exécution": "No diagnostic in this run",
      "Réceptions stockées": "Stored receptions",
      "Total SQLite · répétitions incluses": "SQLite total · repeats included",
      "VUE DIAGNOSTIQUE": "DIAGNOSTIC VIEW",
      "Inspection du véhicule": "Vehicle inspection",
      "4 circuits / 2 ECU": "4 circuits / 2 ECUs",
      "Choisissez un circuit pour consulter les réceptions associées.": "Choose a circuit to view its receptions.",
      "Schéma illustratif d’un véhicule vu du dessus, avant à gauche": "Illustrative vehicle top view, front on the left",
      "AVANT": "FRONT",
      "réceptions dans le filtre": "receptions matching the filter",
      "Historique ↗": "History ↗",
      "Dernière écriture SQLite · #": "Latest SQLite write · #",
      "Journal vide": "Empty history",
      "En attente de la première réception enregistrée.": "Waiting for the first stored reception.",
      "Panne reçue": "Fault received",
      "Résolution reçue": "Recovery received",
      "Inconnu": "Unknown",
      "Véhicule illustratif · positions indicatives, sans représentation du câblage réel.": "Illustrative vehicle · indicative positions, actual wiring is not represented.",
      "DERNIERS DIAGNOSTICS": "LATEST DIAGNOSTICS",
      "État des circuits": "Circuit status",
      "Exécution actuelle": "Current run",
      "Circuit": "Circuit",
      "Code": "Code",
      "Tension reçue": "Received voltage",
      "Commande": "Command",
      "Séquence": "Sequence",
      "Réception UTC": "Received UTC",
      "Communication non confirmée": "Communication unconfirmed",
      "En attente d’un diagnostic": "Waiting for a diagnostic",
      "Aucun événement reçu dans cette exécution.": "No event received in this run.",
      "Archive :": "Archive:",
      "UTC. État actuel inconnu.": "UTC. Current state unknown.",
      "Voir l’historique ↗": "View history ↗",
      "Dernières réceptions": "Latest receptions",
      "Tout consulter ↗": "View all ↗",
      "Horaires de réception par Node-RED. Les répétitions restent enregistrées.": "Node-RED reception times. Repeated messages remain recorded.",
      "LECTURE DU JOURNAL": "HISTORY ANALYSIS",
      "Analyse des réceptions": "Reception analysis",
      "200 dernières réceptions au maximum · aucun signal de santé calculé": "Up to 200 latest receptions · no health indicator calculated",
      "VOLUME DE DIAGNOSTICS": "DIAGNOSTIC VOLUME",
      "Réceptions par circuit": "Receptions by circuit",
      "réceptions": "receptions",
      "Sélectionnez une barre pour filtrer le journal. Les répétitions sont incluses.": "Select a bar to filter history. Repeated messages are included.",
      "RÉPARTITION DU JOURNAL": "HISTORY BREAKDOWN",
      "Types de diagnostics": "Diagnostic types",
      "Choisissez un type pour consulter les événements correspondants.": "Choose a type to view matching events.",
      "Répartition par ECU": "Breakdown by ECU",
      "Fenêtre observée en UTC ·": "Observed window in UTC ·",
      ". Horaires de réception.": ". Reception times.",
      "Le journal est vide.": "History is empty.",
      "TRAÇABILITÉ & PERSISTANCE": "TRACEABILITY & PERSISTENCE",
      "Historique des diagnostics": "Diagnostic history",
      "affichées": "displayed",
      "Filtrer par circuit": "Filter by circuit",
      "Tous les circuits": "All circuits",
      "Filtrer par ECU": "Filter by ECU",
      "Tous les ECU": "All ECUs",
      "Diagnostic": "Diagnostic",
      "Filtrer par diagnostic": "Filter by diagnostic",
      "Tous les diagnostics": "All diagnostics",
      "Déconnexion": "Disconnection",
      "Intermittence (code 2)": "Intermittent fault (code 2)",
      "Réinitialiser": "Reset",
      "200 dernières réceptions · horodatage UTC par Node-RED, pas à l’apparition de la panne. Les répétitions sont conservées.": "Latest 200 receptions · UTC timestamp assigned by Node-RED at reception, not at fault onset. Repeated messages are preserved.",
      "Historique défilant": "Scrollable history",
      "N°": "No.",
      "ECU / circuit": "ECU / circuit",
      "Tension": "Voltage",
      "· code": "· code",
      "Une résolution reçue ne confirme pas la santé actuelle de l’ECU. OFF n’est pas une résolution. Aucune télémétrie continue.": "A received recovery does not confirm current ECU health. OFF is not a recovery. No continuous telemetry.",
      "Chargement du diagnostic…": "Loading diagnostics…",
      "Développer la navigation": "Expand navigation",
      "Réduire la navigation": "Collapse navigation",
      "Connecté": "Connected",
      "Déconnecté": "Disconnected",
      "Disponible": "Available",
      "Erreur": "Error",
      "Initialisation": "Initializing",
      "Gateway hors ligne": "Gateway offline",
      "Statut Gateway inconnu": "Gateway status unknown",
      "Sélectionner le circuit ": "Select circuit ",
      "Sélectionner la carte ": "Select card ",
      "Historique du circuit ": "History for circuit ",
      " réceptions": " receptions",
      " réceptions / ": " receptions / ",
      " dans la fenêtre historique": " in the history window",
      "Consulter les réceptions : ": "View receptions: ",
      "Aucun événement pour cette combinaison. Modifiez les filtres ou réinitialisez-les.": "No events match these filters. Change or reset them.",
      "Le journal est vide. Les diagnostics apparaîtront après leur enregistrement.": "History is empty. Diagnostics will appear after they are stored.",
      "Vue d’ensemble": "Overview",
      "Circuits": "Circuits",
      "Analyses": "Analytics",
      "Historique": "History",
      "En ligne": "Online",
      "Hors ligne": "Offline",
      "Déconnexions": "Disconnections",
      "Résolutions": "Recoveries",
      "Intermittences": "Intermittent faults",
      "Aucune réception": "No reception",
      "INCONNU": "UNKNOWN",
      "PANNE · déconnexion": "FAULT · disconnection",
      "PANNE · intermittence": "FAULT · intermittent",
      "RÉSOLUTION REÇUE": "RECOVERY RECEIVED",
      "Phares": "Headlights",
      "Clignotants": "Indicators",
      "Feux stop": "Brake Lights",
      "Ventilation": "Ventilation",
      "Thème clair": "Light theme",
      "Thème sombre": "Dark theme",
      "Langue": "Language",
      "Message trop volumineux": "Message too large",
      "JSON invalide": "Invalid JSON",
      "Objet JSON attendu": "JSON object expected",
      "Topic de diagnostic inconnu": "Unknown diagnostic topic",
      "Les sept champs du contrat sont requis, sans champ supplémentaire": "Exactly the seven contract fields are required",
      "ECU incompatible avec le topic": "ECU does not match the topic",
      "Circuit incompatible avec ECU": "Circuit does not match ECU",
      "Code de panne inconnu": "Unknown fault code",
      "Booléens requis": "Boolean values required",
      "Code de panne et état actif incohérents": "Fault code and active state are inconsistent",
      "Statut Gateway invalide": "Invalid Gateway status",
      "File SQLite pleine : réception non enregistrée": "SQLite queue full: reception not stored",
      "erreur inconnue": "unknown error",
      "entier uint16 requis": "uint16 integer required",
      "Nombre de réceptions enregistrées par circuit.": "Number of recorded receptions per circuit.",
      "Répartition des diagnostics dans la fenêtre historique.": "Diagnostic breakdown in the loaded history window.",
      "Nombre de réceptions enregistrées par ECU.": "Number of recorded receptions per ECU.",
      "Calculs sur les 200 dernières réceptions chargées au maximum, répétitions incluses.": "Calculated from up to 200 latest loaded receptions, including repeats."
    };
    function preference(key, allowed, fallback) {
      try { const value = globalThis.localStorage?.getItem('smartharness.' + key); return allowed.includes(value) ? value : fallback; }
      catch { return fallback; }
    }
    return { translations: { fr: french, en: english }, theme: preference('theme', ['dark', 'light'], 'dark'), language: preference('language', ['fr', 'en'], 'fr'), filter: 'all', ecuFilter: 'all', typeFilter: 'all', section: 'overview', routeReady: false, collapsed: false, hovered: null, tooltip: null, navTooltipStyle: {}, activity: {}, navigation: [
      { id: 'overview', icon: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z', label: 'Vue d’ensemble' },
      { id: 'circuits', icon: 'M5 3v18 M19 3v18 M2 8h6v8H2z M16 6h6v8h-6z M8 12h8', label: 'Circuits' },
      { id: 'analytics', icon: 'M3 3v18h18 M7 16v-5 M12 16V6 M17 16v-8', label: 'Analyses' },
      { id: 'history', icon: 'M5 4h14v17H5z M9 2h6v4H9z M8 10h8 M8 14h8 M8 18h4', label: 'Historique' }
    ] };
  },
  computed: {
    currentView() { return this.t(this.navigation.find(item => item.id === this.section).label); },
    ecuCounts() {
      return ['A', 'B'].map(ecu => ({ ecu, count: this.data.history.filter(row => row.ecu === ecu).length }));
    },
    data() { return this.msg.payload; },
    summary() {
      return this.data.circuits.reduce((counts, c) => {
        if (c.status === 'FAULT' || c.status === 'INTERMITTENT') counts.fault++;
        else if (c.status === 'RECOVERED') counts.recovered++;
        else counts.unknown++;
        return counts;
      }, { fault: 0, recovered: 0, unknown: 0 });
    },
    gatewayLabel() { return this.t({ online: 'En ligne', offline: 'Hors ligne', unknown: 'Inconnu' }[this.data.gateway] || 'Inconnu'); },
    lastReception() { return this.data.history[0]?.received_at || null; },
    recent() { return this.data.history.slice(0, 4); },
    hasFilters() {
      return [this.filter, this.ecuFilter, this.typeFilter].some(value => value !== 'all');
    },
    selectedCircuit() { return this.data.circuits.find(c => String(c.circuit) === this.filter) || null; },
    rows() {
      return this.data.history.filter(r => (this.filter === 'all' || String(r.circuit) === this.filter)
        && (this.ecuFilter === 'all' || r.ecu === this.ecuFilter)
        && (this.typeFilter === 'all' || String(r.fault_code) === this.typeFilter));
    },
    circuitCounts() {
      const counts = this.data.circuits.map(c => ({ circuit: c.circuit, name: this.circuitName(c.circuit),
        count: this.data.history.filter(r => r.circuit === c.circuit).length }));
      const max = Math.max(1, ...counts.map(c => c.count));
      return counts.map(c => ({ ...c, percent: c.count / max * 100 }));
    },
    typeCounts() {
      return [{ code: 1, label: 'Déconnexions', tone: 'bad' },
        { code: 0, label: 'Résolutions', tone: 'good' },
        { code: 2, label: 'Intermittences', tone: 'warning' }]
        .map(t => ({ ...t, label: this.t(t.label), count: this.data.history.filter(r => r.fault_code === t.code).length }));
    },
    donutStyle() {
      const total = this.data.history.length;
      if (!total) return { background: 'var(--border)' };
      const fault = this.typeCounts[0].count / total * 100;
      const recovery = fault + this.typeCounts[1].count / total * 100;
      return { '--sh-fault-end': fault + '%', '--sh-recovery-end': recovery + '%' };
    }
  },
  watch: {
    $route() { this.readRoute(); },
    filter() { this.saveFilters(); },
    ecuFilter() { this.saveFilters(); },
    typeFilter() { this.saveFilters(); },
    msg(next, previous) {
      this.markNewReceptions(next?.payload?.history, previous?.payload?.history);
    }
  },
  mounted() { this.readRoute(); },
  methods: {
    // Presentation ratios use the loaded history, never the lifetime SQLite total.
    historyShare(count) { return this.data.history.length ? count / this.data.history.length : null; },
    percentage(ratio) { return ratio === null ? '—' : ratio.toLocaleString(this.language === 'en' ? 'en-GB' : 'fr-FR', { style: 'percent', maximumFractionDigits: 1 }); },
    t(key) { return this.translations[this.language][key] ?? key; },
    savePreference(key, value) {
      try { globalThis.localStorage?.setItem('smartharness.' + key, value); }
      catch { /* Keep the in-memory choice if storage is unavailable. */ }
    },
    setTheme(value) {
      if (!['dark', 'light'].includes(value)) return;
      this.theme = value;
      this.savePreference('theme', value);
    },
    setLanguage(value) {
      if (!['fr', 'en'].includes(value)) return;
      this.language = value;
      this.savePreference('language', value);
    },
    errorLabel(value) {
      if (!value) return '';
      if (value.startsWith('SQLite : ')) return 'SQLite : ' + this.t(value.slice(9));
      return this.t(value).replace('entier uint16 requis', this.t('entier uint16 requis'));
    },
    showNavTooltip(event, id) {
      const rect = event.currentTarget.getBoundingClientRect();
      this.navTooltipStyle = { left: `${rect.right + 10}px`, top: `${rect.top + rect.height / 2}px` };
      this.tooltip = id;
    },
    // Reuse FlowFuse's Vue Router. Namespaced query parameters leave its page
    // path and socket subscription intact. Vue disposes these watchers itself.
    routeValues(query) {
      return {
        section: this.navigation.some(item => item.id === query.shView) ? query.shView : 'overview',
        filter: ['1', '2', '3', '4'].includes(query.shCircuit) ? query.shCircuit : 'all',
        ecuFilter: ['A', 'B'].includes(query.shEcu) ? query.shEcu : 'all',
        typeFilter: ['0', '1', '2'].includes(query.shType) ? query.shType : 'all'
      };
    },
    readRoute() {
      const values = this.routeValues(this.$route.query);
      const changed = this.section !== values.section;
      Object.assign(this, values);
      this.routeReady = true;
      this.tooltip = null;
      this.hovered = null;
      if (changed) this.resetViewPosition();
    },
    routeQuery(section) {
      const query = { ...this.$route.query, shView: section };
      for (const [key, value] of [['shCircuit', this.filter], ['shEcu', this.ecuFilter], ['shType', this.typeFilter]]) {
        if (value === 'all') delete query[key];
        else query[key] = value;
      }
      return query;
    },
    saveFilters() {
      if (!this.routeReady) return;
      const query = this.routeQuery(this.section);
      if (JSON.stringify(query) !== JSON.stringify(this.$route.query)) {
        this.$router.replace({ path: this.$route.path, query, hash: this.$route.hash });
      }
    },
    resetViewPosition() {
      this.$nextTick(() => {
        this.$refs.viewTitle?.focus({ preventScroll: true });
        this.$el.scrollIntoView({ behavior: 'instant', block: 'start' });
      });
    },
    // Use SQLite reception IDs, including repeated ECU sequences. Initial
    // archives and unchanged snapshots must never restart the visual feedback.
    markNewReceptions(next, previous) {
      if (!previous || !next) return;
      const lastId = previous[0]?.event_id || 0;
      for (const circuit of this.data.circuits) {
        const latest = next.find(row => row.circuit === circuit.circuit);
        if (circuit.last && latest && latest.event_id > lastId) {
          this.activity[circuit.circuit] = latest.event_id;
        }
      }
    },
    number(value) { return Number(value).toLocaleString(this.language === 'en' ? 'en-GB' : 'fr-FR'); },
    time(value) { return value ? value.replace('T', ' ').replace('Z', '') : this.t('Aucune réception'); },
    label(value) { return this.t({ UNKNOWN: 'INCONNU', FAULT: 'PANNE · déconnexion', INTERMITTENT: 'PANNE · intermittence', RECOVERED: 'RÉSOLUTION REÇUE' }[value]); },
    faultLabel(code) { return this.t({ 0: 'Résolution reçue', 1: 'Déconnexion', 2: 'Intermittence (code 2)' }[code]); },
    tone(c) { return c.status === 'RECOVERED' ? 'recovered' : ['FAULT', 'INTERMITTENT'].includes(c.status) ? 'fault' : 'unknown'; },
    circuitName(id) { return this.t({ 1: 'Phares', 2: 'Clignotants', 3: 'Feux stop', 4: 'Ventilation' }[id]) || `Circuit ${id}`; },
    markerStyle(id) {
      const positions = { 1: [22, 20], 2: [22, 80], 3: [80, 50], 4: [52, 40] };
      // Light view crops unused SVG margins; retain the same illustrative anchor.
      const y = positions[id][1];
      const top = this.theme === 'light' ? (y / 100 * 430 - 50) / 340 * 100 : y;
      return { left: positions[id][0] + '%', top: top + '%' };
    },
    selectCircuit(id) { this.filter = String(id); this.ecuFilter = 'all'; this.typeFilter = 'all'; },
    openCircuit(id) { this.selectCircuit(id); this.goTo('circuits'); },
    inspectCircuit(id) { this.selectCircuit(id); this.goTo('history'); },
    highlighted(c) { return this.filter === String(c.circuit); },
    inspectType(code) {
      this.typeFilter = String(code);
      this.goTo('history');
    },
    resetFilters() { this.filter = this.ecuFilter = this.typeFilter = 'all'; },
    goTo(section) {
      // Apply the destination before filter watchers run in the next Vue tick.
      this.section = section;
      this.routeReady = false;
      this.tooltip = null;
      this.hovered = null;
      this.$router.push({ path: this.$route.path, query: this.routeQuery(section), hash: this.$route.hash })
        .then(() => this.readRoute());
      this.resetViewPosition();
    }
  }
};
