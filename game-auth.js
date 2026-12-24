(() => {
  const root = document.documentElement;
  const signInUrl = `/signin.html?next=${encodeURIComponent('/game.html')}`;
  const $ = selector => document.querySelector(selector);
  const gameplay = window.SIGNALBOUND_GAMEPLAY;
  const nodes = [
    { id: 'memory', title: 'Probe memory', module: 'Memory core', description: 'Store readings and remember what a probe finds.', lessons: ['py-vars', 'js-vars', 'gd-vars'], requires: [], x: 570, y: 20 },
    { id: 'repeat-scan', title: 'Repeat scan', module: 'Scan loop', description: 'Teach the probe to survey a field more than once.', lessons: ['py-loops', 'js-loops', 'gd-loops'], requires: ['memory'], x: 30, y: 230 },
    { id: 'anomaly-response', title: 'Anomaly response', module: 'Signal filter', description: 'React differently when a scan detects something unusual.', lessons: ['py-conditionals', 'js-conditionals', 'gd-conditionals'], requires: ['memory'], x: 300, y: 230 },
    { id: 'routines', title: 'Reusable routines', module: 'Routine library', description: 'Give the probe commands it can reuse on every expedition.', lessons: ['py-functions', 'js-functions', 'gd-functions'], requires: ['memory'], x: 570, y: 230 },
    { id: 'survey-sensors', title: 'Survey sensors', module: 'Spectral sensors', description: 'Read the color and composition of unfamiliar signals.', lessons: ['py-strings', 'js-strings', 'gd-types'], requires: ['memory'], x: 840, y: 230 },
    { id: 'data-uplink', title: 'Data uplink', module: 'Telemetry uplink', description: 'Package probe readings for reliable transmission home.', lessons: ['py-input-output', 'js-input-output', 'gd-scenes-signals'], requires: ['memory'], x: 1110, y: 230 },
    { id: 'data-archive', title: 'Reading archive', module: 'Data archive', description: 'Collect and organize readings from multiple scans.', lessons: ['py-lists', 'py-dicts', 'js-arrays', 'js-objects', 'gd-arrays'], requires: ['repeat-scan'], x: 30, y: 440 },
    { id: 'route-planning', title: 'Route planning', module: 'Trajectory planner', description: 'Combine repeated scans and reusable routines to plot safer routes.', lessons: ['py-input-output', 'js-input-output', 'gd-nodes'], requires: ['repeat-scan', 'routines'], x: 300, y: 440 },
    { id: 'hazard-response', title: 'Hazard response', module: 'Threat diagnostics', description: 'Detect faults and choose a response before a probe is damaged.', lessons: ['py-errors', 'js-errors', 'gd-errors'], requires: ['anomaly-response'], x: 570, y: 440 },
    { id: 'signal-analysis', title: 'Signal analysis', module: 'Pattern analyzer', description: 'Separate meaningful transmissions from background noise.', lessons: ['py-strings', 'js-strings', 'gd-types'], requires: ['anomaly-response', 'survey-sensors'], x: 840, y: 440 },
    { id: 'stellar-cartography', title: 'Stellar cartography', module: 'Star mapper', description: 'Turn telemetry into a navigable map of nearby systems.', lessons: ['gd-nodes', 'gd-scenes-signals', 'js-project'], requires: ['survey-sensors', 'data-uplink'], x: 1110, y: 440 },
    { id: 'deep-space-array', title: 'Deep-space array', module: 'Long-range sensors', description: 'Extend the probe’s range beyond the neighborhood survey routes.', lessons: ['gd-nodes', 'py-strings', 'js-strings'], requires: ['survey-sensors'], x: 30, y: 650 },
    { id: 'repair-protocols', title: 'Repair protocols', module: 'Field repair kit', description: 'Diagnose and recover from faults found during remote expeditions.', lessons: ['py-errors', 'js-errors', 'gd-errors'], requires: ['hazard-response'], x: 300, y: 650 },
    { id: 'autonomous-ops', title: 'Autonomous operations', module: 'Mission autopilot', description: 'Plan repeatable assignments that keep the probe working between visits.', lessons: ['py-project', 'js-project', 'gd-project'], requires: ['routines', 'route-planning'], x: 570, y: 650 },
    { id: 'decoder-suite', title: 'Decoder suite', module: 'Signal decoder', description: 'Interpret encoded patterns and recover the intent of old transmissions.', lessons: ['py-strings', 'js-strings', 'gd-types'], requires: ['signal-analysis'], x: 840, y: 650 },
    { id: 'long-range-comms', title: 'Long-range communications', module: 'Relay transmitter', description: 'Send stable reports across the mapped frontier.', lessons: ['py-input-output', 'js-input-output', 'gd-scenes-signals'], requires: ['data-uplink', 'stellar-cartography'], x: 1110, y: 650 },
    { id: 'field-science', title: 'Field science lab', module: 'Specimen lab', description: 'Compare archived readings to identify new forms of matter and life.', lessons: ['py-dicts', 'js-objects', 'gd-arrays'], requires: ['data-archive', 'hazard-response'], x: 30, y: 880 },
    { id: 'shield-matrix', title: 'Shield matrix', module: 'Adaptive shielding', description: 'Use diagnostic data to protect probes in unstable regions.', lessons: ['py-errors', 'js-errors', 'gd-errors'], requires: ['repair-protocols'], x: 300, y: 880 },
    { id: 'fleet-logistics', title: 'Fleet logistics', module: 'Dispatch network', description: 'Coordinate multiple probes and keep long-running assignments organized.', lessons: ['py-project', 'js-project', 'gd-project'], requires: ['autonomous-ops'], x: 840, y: 880 },
    { id: 'navigation-core', title: 'Navigation core', module: 'Frontier navigation', description: 'Chart reliable passages between distant systems.', lessons: ['gd-nodes', 'gd-scenes-signals', 'js-project'], requires: ['long-range-comms', 'stellar-cartography'], x: 1110, y: 880 },
    { id: 'relay-network', title: 'Restore the Far Relay', module: 'Relay beacon', description: 'Build and test a signal report to reconnect the probe network.', lessons: ['relay-project'], requires: ['repeat-scan', 'anomaly-response', 'routines', 'data-archive'], x: 570, y: 880, width: 300, height: 204 },
    { id: 'cryptography', title: 'Signal cryptography', module: 'Cipher archive', description: 'Preserve and verify messages recovered from the frontier.', lessons: ['py-strings', 'js-strings', 'gd-types'], requires: ['decoder-suite'], x: 30, y: 1110 },
    { id: 'xenobiology', title: 'Xenobiology survey', module: 'Life-sign catalog', description: 'Classify unfamiliar signatures without losing the original readings.', lessons: ['py-dicts', 'js-objects', 'gd-arrays'], requires: ['field-science'], x: 300, y: 1110 },
    { id: 'rescue-network', title: 'Rescue network', module: 'Emergency response', description: 'Prioritize recovery when a remote probe stops reporting.', lessons: ['py-errors', 'js-errors', 'gd-errors'], requires: ['shield-matrix', 'long-range-comms'], x: 570, y: 1110 },
    { id: 'supply-chain', title: 'Supply chain', module: 'Resource scheduler', description: 'Plan material use across a growing network of missions.', lessons: ['py-project', 'js-project', 'gd-project'], requires: ['fleet-logistics', 'field-science'], x: 840, y: 1110 },
    { id: 'wormhole-engineering', title: 'Wormhole engineering', module: 'Folded-space drive', description: 'Model safe shortcuts through the most distant mapped routes.', lessons: ['gd-nodes', 'gd-scenes-signals', 'js-project'], requires: ['navigation-core', 'cryptography'], x: 1110, y: 1110 },
    { id: 'relay-governance', title: 'Relay governance', module: 'Open network charter', description: 'Choose how future explorers share access to the restored network.', lessons: ['py-project', 'js-project', 'gd-project'], requires: ['relay-network', 'cryptography', 'rescue-network'], x: 30, y: 1340 },
    { id: 'archive-vault', title: 'Archive vault', module: 'Living archive', description: 'Protect discoveries and make them useful to the next generation of explorers.', lessons: ['py-dicts', 'js-objects', 'gd-arrays'], requires: ['relay-network', 'xenobiology'], x: 300, y: 1340 },
    { id: 'quantum-navigation', title: 'Quantum navigation', module: 'Quantum route solver', description: 'Reconcile uncertain readings into dependable routes across deep space.', lessons: ['gd-nodes', 'gd-scenes-signals', 'js-project'], requires: ['wormhole-engineering', 'decoder-suite'], x: 570, y: 1340 },
    { id: 'predictive-maintenance', title: 'Predictive maintenance', module: 'Fleet health system', description: 'Use accumulated diagnostics to prevent failures before launch.', lessons: ['py-errors', 'js-errors', 'gd-errors'], requires: ['repair-protocols', 'supply-chain'], x: 840, y: 1340 },
    { id: 'interstellar-coordination', title: 'Interstellar coordination', module: 'Network command', description: 'Bring the archive, routes, and relay crews together into one living network.', lessons: ['py-project', 'js-project', 'gd-project'], requires: ['relay-governance', 'archive-vault', 'quantum-navigation', 'predictive-maintenance'], x: 1110, y: 1340 },
    { id: 'route-beacon', title: 'Route beacon', module: 'Route preview', description: 'Preview hazards and rare finds before committing a probe.', lessons: ['py-lists', 'js-arrays', 'gd-arrays'], requires: ['navigation-core', 'stellar-cartography'], x: 30, y: 1570 },
    { id: 'mission-scheduler', title: 'Mission scheduler', module: 'Mission planner', description: 'Save expedition response plans and unattended stop conditions.', lessons: ['py-functions', 'js-functions', 'gd-project'], requires: ['autonomous-ops', 'fleet-logistics'], x: 300, y: 1570 },
    { id: 'pattern-library', title: 'Pattern library', module: 'Signal patterns', description: 'Decode common signal puzzles and automate known event responses.', lessons: ['py-strings', 'js-strings', 'gd-types'], requires: ['signal-analysis', 'cryptography'], x: 570, y: 1570 },
    { id: 'resource-ledger', title: 'Resource ledger', module: 'Supply ledger', description: 'Track expedition supplies and prevent missions from launching unprepared.', lessons: ['py-dicts', 'js-objects', 'gd-arrays'], requires: ['supply-chain', 'data-archive'], x: 840, y: 1570 },
    { id: 'comparative-analysis', title: 'Comparative analysis', module: 'Sample comparison', description: 'Compare archived specimens and uncover extra research value.', lessons: ['py-dicts', 'js-objects', 'gd-arrays'], requires: ['field-science', 'archive-vault'], x: 1110, y: 1570 },
    { id: 'queue-optimizer', title: 'Queue optimizer', module: 'Adaptive queue', description: 'Repeat assignments, prioritize routes, and pause when supplies run low.', lessons: ['py-loops', 'js-loops', 'gd-loops'], requires: ['mission-scheduler', 'resource-ledger'], x: 30, y: 1800 },
    { id: 'field-repair-kit', title: 'Field repair kit', module: 'Hull recovery', description: 'Restore probe condition after risky expeditions and prevent mission failures.', lessons: ['py-errors', 'js-errors', 'gd-errors'], requires: ['repair-protocols', 'shield-matrix'], x: 300, y: 1800 },
    { id: 'relay-depot', title: 'Relay depot', module: 'Frontier resupply', description: 'Establish supply caches that support longer routes and remote crews.', lessons: ['py-project', 'js-project', 'gd-project'], requires: ['resource-ledger', 'relay-network'], x: 570, y: 1800 },
    { id: 'first-contact', title: 'First-contact protocol', module: 'Contact protocol', description: 'Resolve unfamiliar transmissions while preserving their context.', lessons: ['py-conditionals', 'js-conditionals', 'gd-scenes-signals'], requires: ['pattern-library', 'relay-governance'], x: 840, y: 1800 },
    { id: 'shared-archive', title: 'Build the shared archive', module: 'Open archive project', description: 'Unite specimen records, decoded messages, and relay history for every explorer.', lessons: ['py-project', 'js-project', 'gd-project'], requires: ['comparative-analysis', 'first-contact', 'relay-governance'], x: 1110, y: 1800 },
    { id: 'frontier-chart', title: 'Chart the frontier', module: 'Frontier atlas', description: 'Connect route previews and quantum navigation into a safer deep-space atlas.', lessons: ['py-project', 'js-project', 'gd-project'], requires: ['route-beacon', 'quantum-navigation', 'wormhole-engineering'], x: 300, y: 2030 },
    { id: 'fleet-command', title: 'Fleet command', module: 'Autonomous fleet', description: 'Coordinate repeatable expeditions with safety rules across the probe network.', lessons: ['py-project', 'js-project', 'gd-project'], requires: ['queue-optimizer', 'field-repair-kit', 'interstellar-coordination'], x: 840, y: 2030 }
  ];
  function treeLinks(statuses) {
    const byId = Object.fromEntries(nodes.map(node => [node.id, node]));
    const width = Math.max(...nodes.map(node => node.x + (node.width || 220))) + 40;
    const height = Math.max(...nodes.map(node => node.y + (node.height || 164))) + 40;
    return `<svg class="signalbound-tree-links" viewBox="0 0 ${width} ${height}" style="width:${width}px;height:${height}px" aria-hidden="true">${nodes.flatMap(node => node.requires.map(id => {
      const parent = byId[id];
      if (!parent) return '';
      const sameRow = parent.y === node.y;
      const parentWidth = parent.width || 220;
      const nodeWidth = node.width || 220;
      const parentHeight = parent.height || 164;
      const startX = parent.x + parentWidth / 2;
      const startY = sameRow ? parent.y + parentHeight / 2 : parent.y + parentHeight;
      const endX = node.x + nodeWidth / 2;
      const endY = sameRow ? node.y + (node.height || 164) / 2 : node.y;
      const curve = sameRow ? Math.max(35, Math.abs(endX - startX) * .45) : Math.max(35, Math.abs(endY - startY) * .45);
      const path = sameRow
        ? `M ${startX} ${startY} C ${startX + curve} ${startY}, ${endX - curve} ${endY}, ${endX} ${endY}`
        : `M ${startX} ${startY} C ${startX} ${startY + curve}, ${endX} ${endY - curve}, ${endX} ${endY}`;
      const targetStatus = statuses[node.id].status;
      const linkStatus = targetStatus === 'complete' && statuses[parent.id].status === 'complete' ? 'complete' : targetStatus === 'available' ? 'available' : 'locked';
      return `<path class="signalbound-link ${linkStatus}" d="${path}"/>`;
    })).join('')}</svg>`;
  }
  const initializedTreeViewports = new WeakSet();
  function enableTreePan() {
    const viewport = $('#signalbound-tree-viewport');
    if (!viewport || initializedTreeViewports.has(viewport)) return;
    initializedTreeViewports.add(viewport);
    let pointerStart = null;
    let dragged = false;
    let suppressClick = false;
    viewport.addEventListener('pointerdown', event => {
      if (event.button !== 0 && event.pointerType !== 'touch') return;
      pointerStart = { x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop, id: event.pointerId };
      dragged = false;
      viewport.setPointerCapture(event.pointerId);
    });
    viewport.addEventListener('pointermove', event => {
      if (!pointerStart || event.pointerId !== pointerStart.id) return;
      const dx = event.clientX - pointerStart.x;
      const dy = event.clientY - pointerStart.y;
      if (!dragged && Math.hypot(dx, dy) > 6) {
        dragged = true;
        viewport.classList.add('is-dragging');
      }
      if (dragged) {
        viewport.scrollLeft = pointerStart.left - dx;
        viewport.scrollTop = pointerStart.top - dy;
        event.preventDefault();
      }
    });
    const finishPointer = event => {
      if (!pointerStart || event.pointerId !== pointerStart.id) return;
      if (dragged) {
        suppressClick = true;
        window.setTimeout(() => { suppressClick = false; }, 0);
      }
      pointerStart = null;
      dragged = false;
      viewport.classList.remove('is-dragging');
    };
    viewport.addEventListener('pointerup', finishPointer);
    viewport.addEventListener('pointercancel', finishPointer);
    viewport.addEventListener('click', event => {
      if (!suppressClick) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
    viewport.addEventListener('keydown', event => {
      const directions = { ArrowLeft: [-70, 0], ArrowRight: [70, 0], ArrowUp: [0, -70], ArrowDown: [0, 70] };
      const move = directions[event.key];
      if (!move) return;
      event.preventDefault();
      viewport.scrollBy({ left: move[0], top: move[1], behavior: 'smooth' });
    });
    requestAnimationFrame(() => {
      if (viewport.dataset.centered) return;
      viewport.scrollLeft = Math.max(0, (viewport.scrollWidth - viewport.clientWidth) / 2);
      viewport.dataset.centered = 'true';
    });
  }
  const routes = [
    { id: 'luna', name: 'Luna-3', discovery: 'luna-sample', title: 'Moonlet survey', requires: 'memory', seconds: 20, reward: 10, risk: 0.02, rareFind: 'A stable mineral seam yields an extra archive reading.', resource: { id: 'minerals', label: 'minerals', amount: 2 }, description: 'A quiet moonlet with a promising mineral reading.', story: 'A clean mineral scan arrives, followed by a fragment of an old survey log: “The relay lights are still visible from here.”' },
    { id: 'debris', name: 'Kestrel Belt', discovery: 'debris-map', title: 'Debris field map', requires: 'repeat-scan', seconds: 60, reward: 20, risk: 0.08, rareFind: 'A low-risk salvage pass can recover extra alloys.', resource: { id: 'alloys', label: 'alloy', amount: 2 }, description: 'A field of ice and metal drifting around a dim star.', story: 'The repeated scan reveals a safe route through the belt—and a probe transponder that should have been offline.' },
    { id: 'echo', name: 'Echo-9', discovery: 'echo-fragment', title: 'Follow the signal', requires: 'anomaly-response', seconds: 120, reward: 35, risk: 0.14, rareFind: 'A careful signal trace may uncover an additional fragment.', resource: { id: 'signal', label: 'signal fragment', amount: 2 }, description: 'A faint transmission repeats from beyond the mapped edge.', story: 'The signal is not a distress call. It is a navigation marker, patiently repeating the coordinates of the next relay.' },
    { id: 'beacon', name: 'The Far Relay', discovery: 'relay-beacon', title: 'Restore the beacon', requires: 'relay-network', seconds: 240, reward: 60, risk: 0.18, rareFind: 'A completed handshake can reveal a valuable signal cache.', resource: { id: 'signal', label: 'signal fragment', amount: 3 }, objective: 'Restore a relay handshake and deliver a complete signal report.', description: 'The first long-range relay, waiting for a network handshake.', story: 'The beacon answers. A final archived message appears: “If you can hear this, the network—and its explorers—are not lost.”' },
    { id: 'morrow', name: 'Morrow Reach', discovery: 'morrow-archive', title: 'Recover the lost archive', requires: 'data-archive', requiresDiscovery: 'echo-fragment', seconds: 150, reward: 42, risk: 0.11, rareFind: 'Careful archival work may reveal a second fragment.', resource: { id: 'minerals', label: 'minerals', amount: 3 }, objective: 'Recover and compare the archive fragments before the signal fades.', description: 'A second route opens beyond Echo-9, where an old survey archive still answers.', story: 'The archive contains a hand-drawn map and a note from the first relay crew: “We chose to leave the network open to whoever came next.”' },
    { id: 'glass', name: 'Glass Meridian', discovery: 'glass-meridian', title: 'Chart the anomaly', requires: 'anomaly-response', requiresDiscovery: 'luna-sample', seconds: 100, reward: 32, risk: 0.1, rareFind: 'The anomaly occasionally resolves into bonus signal fragments.', resource: { id: 'signal', label: 'signal fragment', amount: 2 }, objective: 'Compare the anomaly against Luna-3’s clean mineral reading.', description: 'A shimmering anomaly appears along the old Luna-3 survey line.', story: 'The anomaly resolves into a repeating pattern: someone used it to mark a safe passage through the dark.' },
    { id: 'outpost', name: 'Quiet Outpost', discovery: 'quiet-outpost', title: 'Rebuild the outpost', requires: 'relay-network', requiresDiscovery: 'morrow-archive', seconds: 300, reward: 75, risk: 0.22, rareFind: 'The long salvage run may uncover a large alloy cache.', resource: { id: 'alloys', label: 'alloy', amount: 4 }, objective: 'Deliver recovered materials and bring the abandoned relay outpost online.', description: 'A quiet outpost lies beyond the restored Far Relay, ready for a new crew.', story: 'The outpost wakes to a room full of recorded voices. The network has a future again—and this time, it belongs to its explorers.' }
         ];
  const specializations = [
    { id: 'pathfinder', title: 'Pathfinder', description: 'Trips are 20% faster, but return 15% less data.' },
    { id: 'archivist', title: 'Archivist', description: 'Earn 20% more data, but trips take 15% longer.' },
    { id: 'signalist', title: 'Signalist', description: 'Find events more often, but return 10% less base data.' }
  ];
  let session;
  let state;
  let cloudClient = null;
  let cloudReady = false;
  let cloudSaveTimer = null;
  let cloudSaveRunning = false;
  let cloudSaveQueued = false;
  let notice = '';
  const esc = value => window.LOOPWISE_DOM?.escapeHtml(value) ?? String(value ?? '');
  const key = () => session?.user?.id ? `loopwise.v1.user.${session.user.id}` : 'loopwise.v1';

  function redirectToSignIn() { location.replace(signInUrl); }
  function readState() {
    try { return JSON.parse(localStorage.getItem(key()) || '{}'); }
    catch { return {}; }
  }
  function setSaveStatus(message, isError = false) {
    const status = $('#signalbound-save-status');
    if (status) {
      status.textContent = message;
      status.classList.toggle('is-error', isError);
    }
  }
  async function syncCloudProgress() {
    if (!cloudReady || !cloudClient || !session) return;
    if (cloudSaveRunning) { cloudSaveQueued = true; return; }
    cloudSaveRunning = true;
    const userId = session.user.id;
    const snapshot = JSON.parse(JSON.stringify(state));
    try {
      const { error } = await cloudClient.from('signalbound_progress').upsert({ user_id: userId, state: snapshot, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      if (error) throw error;
      if (session?.user?.id === userId) setSaveStatus('Game progress synced to your account.');
    } catch (error) {
      console.warn('Could not sync Signalbound progress:', error);
      if (session?.user?.id === userId) setSaveStatus('Cloud save unavailable; progress is saved on this device and will retry after another change.', true);
    } finally {
      cloudSaveRunning = false;
      if (cloudSaveQueued) {
        cloudSaveQueued = false;
        syncCloudProgress();
      }
    }
  }
  function flushCloudSave() {
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
    syncCloudProgress();
  }
  async function loadCloudProgress(client, userId) {
    cloudClient = client;
    cloudReady = false;
    setSaveStatus('Loading your cloud save…');
    try {
      const { data, error } = await client.from('signalbound_progress').select('state').eq('user_id', userId).maybeSingle();
      if (error) throw error;
      if (session?.user?.id !== userId) return;
      if (data?.state && typeof data.state === 'object' && !Array.isArray(data.state)) {
        state = { ...state, ...data.state };
        localStorage.setItem(key(), JSON.stringify(state));
      } else {
        const { error: saveError } = await client.from('signalbound_progress').upsert({ user_id: userId, state, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
        if (saveError) throw saveError;
      }
      cloudReady = true;
      setSaveStatus('Game progress synced to your account.');
    } catch (error) {
      console.warn('Could not load Signalbound cloud progress:', error);
      if (session?.user?.id === userId) setSaveStatus('Cloud save unavailable; this device save is still available.', true);
    }
  }
  function saveState() {
    try { localStorage.setItem(key(), JSON.stringify(state)); }
    catch { notice = 'Browser storage is unavailable; game progress may not be saved.'; }
    if (cloudReady && session) {
      clearTimeout(cloudSaveTimer);
      cloudSaveTimer = window.setTimeout(syncCloudProgress, 400);
    }
  }
  function nodeStatus(node) {
    const prereqs = node.requires.every(id => nodeStatus(nodes.find(item => item.id === id)).status === 'complete');
    return { status: prereqs && node.lessons.some(id => state.completed?.includes(id)) ? 'complete' : prereqs ? 'available' : 'locked' };
  }
  function routeUnlocked(route) {
    return Boolean(route && nodeStatus(nodes.find(node => node.id === route.requires)).status === 'complete' && (!route.requiresDiscovery || state.game.discovered.includes(route.requiresDiscovery)));
  }
  function ensureDailyBounty() {
    const game = state.game;
    const day = gameplay.dayKey();
    const candidates = routes.filter(routeUnlocked);
    if (game.dailyBounty?.day === day && candidates.some(route => route.id === game.dailyBounty.routeId)) {
      game.dailyBounty.claimed = (game.bountyClaims || []).includes(day);
      return;
    }
    const bounty = gameplay.dailyBounty(candidates);
    game.dailyBounty = bounty ? { ...bounty, day, claimed: (game.bountyClaims || []).includes(day) } : null;
  }
  function activeUpgrade(id) {
    return Boolean(state.game.upgrades?.[id] && (state.game.activeLoadout || []).includes(id));
  }
  const loadoutLimit = 2;
  const idleResearchProjects = [
    { id: 'sensor-calibration', title: 'Sensor calibration', target: 120, reward: { minerals: 2 }, description: 'Study survey returns to improve mineral readings.' },
    { id: 'relay-efficiency', title: 'Relay efficiency', target: 180, reward: { alloys: 3 }, description: 'Analyze network traffic to strengthen the relay network.' },
    { id: 'deep-space-mapping', title: 'Deep-space mapping', target: 240, reward: { signal: 3 }, description: 'Combine expedition records into a frontier signal map.' }
  ];
  function stationLevel() {
    return Math.max(0, Math.min(3, Math.floor(Number(state.game.stationLevel) || 0)));
  }
  function fleetSlots() {
    const learnedSlots = activeUpgrade('dispatch') || nodeStatus(nodes.find(node => node.id === 'fleet-logistics')).status === 'complete' ? 2 : 1;
    return Math.min(4, learnedSlots + Math.min(2, stationLevel()));
  }
  function addResearchProgress(amount) {
    const game = state.game;
    const project = idleResearchProjects.find(item => item.id === game.activeResearchProject);
    if (stationLevel() < 1 || !project || game.completedResearchProjects?.includes(project.id)) return '';
    game.researchProgressByProject ||= {};
    const progress = Math.max(0, Number(game.researchProgressByProject[project.id]) || 0) + Math.max(0, Number(amount) || 0);
    game.researchProgressByProject[project.id] = Math.min(project.target, progress);
    game.researchProgress = game.researchProgressByProject[project.id];
    if (progress >= project.target) {
      game.completedResearchProjects ||= [];
      game.completedResearchProjects.push(project.id);
      Object.entries(project.reward).forEach(([resource, count]) => { game.resources[resource] = (game.resources[resource] || 0) + count; });
      game.activeResearchProject = '';
      return project.title;
    }
    return '';
  }
  function stopReason() {
    const game = state.game;
    if (game.queuePaused) return 'Queued assignments are paused.';
    if (game.condition <= 0) return 'Automation stopped: the probe needs repairs.';
    if (game.expeditionPlan?.stopLowHull && game.condition < 50) return 'Automation stopped: hull is below the 50% safety threshold.';
    const repairCost = nodeStatus(nodes.find(node => node.id === 'field-repair-kit')).status === 'complete' ? 5 : 15;
    if (game.expeditionPlan?.autoRepair && game.condition < 50 && game.data < repairCost) return 'Automation stopped: insufficient data for the planned hull repair.';
    if (game.supplies < 1 && !game.expeditionPlan?.autoResupply) return 'Automation stopped: no expedition supplies remain.';
    if (game.supplies < 1 && game.expeditionPlan?.autoResupply && game.data < 20) return 'Automation stopped: insufficient data for the planned resupply.';
    return '';
  }
  function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    return minutes ? `${minutes}m ${String(seconds % 60).padStart(2, '0')}s` : `${seconds}s`;
  }
  const upgrades = [
    { id: 'thrusters', title: 'Efficient thrusters', description: 'Trips take 20% less time.', cost: 30, requires: 'repeat-scan', effect: 'speed' },
    { id: 'crystalLens', title: 'Crystal lens', description: 'A calibrated mineral lens increases data yields by 10%.', cost: 20, materials: { minerals: 3 }, requires: 'data-archive', effect: 'lens' },
    { id: 'reinforcedHull', title: 'Reinforced hull', description: 'Alloy plating reduces expedition time by 10%.', cost: 25, materials: { alloys: 3 }, requires: 'repeat-scan', effect: 'hull' },
    { id: 'signalAmplifier', title: 'Signal amplifier', description: 'Signal fragments improve event odds and event rewards.', cost: 25, materials: { signal: 3 }, requires: 'anomaly-response', effect: 'signal' },
    { id: 'analyzer', title: 'Deep-scan analyzer', description: 'Earn 25% more research data.', cost: 45, requires: 'data-archive', effect: 'reward' },
    { id: 'dispatch', title: 'Relay dispatch', description: 'Run one additional expedition at a time.', cost: 60, requires: 'routines', effect: 'slot' },
    { id: 'autoNav', title: 'Autopilot return protocol', description: 'Automatically claim finished trips and start queued assignments.', cost: 90, requires: 'routines', effect: 'automation' },
    { id: 'beaconScanner', title: 'Anomaly scanner', description: 'Expedition events appear more often, with richer data choices.', cost: 75, requires: 'anomaly-response', effect: 'events' },
    { id: 'archiveCalibration', title: 'Archive calibration', description: 'Earn 10% more data from every expedition.', cost: 100, requires: 'relay-network', effect: 'archive' }
  ];
  const expeditionEvents = [
    { title: 'Uncharted signal', text: 'A faint signal is repeating from a nearby fragment. How should Wayfarer respond?', choices: [{ label: 'Recover the data (+12)', bonus: 12, story: 'The probe recovered a clean packet from the repeating signal.', stance: 'preserve' }, { label: 'Trace its source (+5)', bonus: 5, story: 'The probe traced the signal to a dormant navigation marker.', stance: 'explore' }] },
    { title: 'Unstable mineral seam', text: 'A useful reading sits beside a volatile seam. Choose a cautious or ambitious scan.', choices: [{ label: 'Run a careful scan (+8)', bonus: 8, story: 'A careful scan secured a modest but reliable mineral sample.', stance: 'preserve' }, { label: 'Risk a deep scan (+18)', bonus: 18, story: 'A risky deep scan uncovered a rich mineral pocket.', stance: 'explore' }] },
    { title: 'Lost probe cache', text: 'Wayfarer found a cache of old probe telemetry. Decide what to preserve.', choices: [{ label: 'Copy the archive (+10)', bonus: 10, story: 'Archived telemetry added new coordinates to the network map.', stance: 'preserve' }, { label: 'Extract raw data (+16)', bonus: 16, story: 'Raw telemetry was converted into a larger research-data yield.', stance: 'explore' }] },
    { title: 'The repeating code', type: 'puzzle', text: 'A relay fragment repeats a three-symbol sequence. Decode it to stabilize the signal before choosing what to do with the message.', puzzle: { prompt: 'Which symbol completes the pattern: △ · ○ · △ · ○ · ?', options: ['△', '○', '□'], answer: 0 }, choices: [{ label: 'Preserve the message (+15)', bonus: 15, story: 'The message was archived intact and its coordinates shared with every future explorer.', stance: 'preserve' }, { label: 'Use the coordinates (+20)', bonus: 20, story: 'The coordinates revealed a new route, though part of the original message was lost.', stance: 'explore' }] },
    { title: 'The drifting beacon', type: 'puzzle', text: 'A beacon blinks in a repeated rhythm. Decode the next pulse to keep the channel stable.', puzzle: { prompt: 'Which pulse comes next: short · short · long · short · short · ?', options: ['short', 'long', 'silent'], answer: 1 }, choices: [{ label: 'Archive the rhythm (+14)', bonus: 14, story: 'The beacon rhythm was added to the shared signal archive.', stance: 'preserve' }, { label: 'Follow the pulse (+19)', bonus: 19, story: 'Following the pulse revealed a faint path toward the frontier.', stance: 'explore' }] },
    { title: 'The mirrored coordinates', type: 'puzzle', text: 'A damaged relay sent a simple coordinate transform. Recover the missing value before the signal fades.', puzzle: { prompt: 'Each number doubles: 2 · 4 · 8 · ?', options: ['10', '12', '16'], answer: 2 }, choices: [{ label: 'Preserve the coordinates (+16)', bonus: 16, story: 'The original coordinate packet was preserved for later explorers.', stance: 'preserve' }, { label: 'Trace the destination (+21)', bonus: 21, story: 'The decoded coordinates pointed toward an uncharted system.', stance: 'explore' }] }
  ];
  const researchGoals = [
    { id: 'first-return', title: 'First return', description: 'Claim your first completed expedition.', target: 1, reward: 10, progress: game => game.expeditionsClaimed || 0 },
    { id: 'discover-three', title: 'Map the neighborhood', description: 'Log discoveries at three different systems.', target: 3, reward: 25, progress: game => game.discovered.length },
    { id: 'restore-relay', title: 'Reconnect the Far Relay', description: 'Complete the Relay Network coding project.', target: 1, reward: 50, progress: () => state.completed.includes('relay-project') ? 1 : 0 },
    { id: 'survey-five', title: 'Seasoned surveyor', description: 'Claim five expeditions and bring their findings home.', target: 5, reward: 30, progress: game => game.expeditionsClaimed || 0 },
    { id: 'survey-ten', title: 'Persistent explorer', description: 'Claim ten expeditions and help rebuild the archive.', target: 10, reward: 40, progress: game => game.expeditionsClaimed || 0 },
    { id: 'event-three', title: 'Read between the signals', description: 'Resolve three expedition events.', target: 3, reward: 25, progress: game => game.eventChoicesMade || 0 }
  ];
  const weeklyChallenges = [
    { id: 'weekly-surveyor', title: 'Frontier survey', description: 'Claim 3 expeditions this week.', target: 3, reward: 35, progress: stats => stats.claims || 0 },
    { id: 'weekly-discoveries', title: 'Fresh coordinates', description: 'Log 2 new system discoveries this week.', target: 2, reward: 40, progress: stats => stats.discoveries || 0 },
    { id: 'weekly-signals', title: 'Signal response', description: 'Resolve 2 expedition events this week.', target: 2, reward: 35, progress: stats => stats.events || 0 }
  ];
  function isoWeekKey(date = new Date()) {
    const thursday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));
    const week = Math.ceil((((thursday - yearStart) / 86400000) + 1) / 7);
    return `${thursday.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
  }
  function ensureWeeklyChallenge() {
    const game = state.game;
    const key = isoWeekKey();
    if (game.weeklyChallenge?.key === key && game.weeklyChallenge.stats && typeof game.weeklyChallenge.stats === 'object') {
      game.weeklyChallenge.stats = { claims: Number(game.weeklyChallenge.stats.claims) || 0, discoveries: Number(game.weeklyChallenge.stats.discoveries) || 0, events: Number(game.weeklyChallenge.stats.events) || 0 };
      game.weeklyChallenge.claimed = Boolean(game.weeklyChallenge.claimed);
      return;
    }
    const weekNumber = Number(key.slice(-2)) || 1;
    const challenge = weeklyChallenges[(weekNumber - 1) % weeklyChallenges.length];
    game.weeklyChallenge = { key, id: challenge.id, stats: { claims: 0, discoveries: 0, events: 0 }, claimed: false };
  }
  function renderResearchGoals() {
    const game = state.game;
    ensureWeeklyChallenge();
    const tracked = researchGoals.find(goal => goal.id === game.trackedGoal) || researchGoals.find(goal => !(game.claimedGoals || []).includes(goal.id)) || researchGoals[0];
    game.trackedGoal = tracked.id;
    const trackedProgress = Math.min(tracked.target, tracked.progress(game));
    $('#signalbound-goal-focus').innerHTML = `<strong>Your focus · ${esc(tracked.title)}</strong><p>${esc(tracked.description)} <span>${trackedProgress}/${tracked.target}</span></p><div class="signalbound-goal-progress" role="progressbar" aria-label="Tracked ${esc(tracked.title)} progress" aria-valuemin="0" aria-valuemax="${tracked.target}" aria-valuenow="${trackedProgress}"><span style="width:${Math.floor(trackedProgress / tracked.target * 100)}%"></span></div>`;
    const weekly = weeklyChallenges.find(item => item.id === game.weeklyChallenge.id) || weeklyChallenges[0];
    const weeklyProgress = Math.min(weekly.target, weekly.progress(game.weeklyChallenge.stats));
    $('#signalbound-weekly').innerHTML = `<article class="signalbound-weekly-card"><div><strong>Optional weekly challenge · ${esc(game.weeklyChallenge.key)}</strong><p>${esc(weekly.title)} — ${esc(weekly.description)} Progress is saved for this week; no streaks or missed-week penalties.</p><div class="signalbound-goal-progress" role="progressbar" aria-label="${esc(weekly.title)} progress" aria-valuemin="0" aria-valuemax="${weekly.target}" aria-valuenow="${weeklyProgress}"><span style="width:${Math.floor(weeklyProgress / weekly.target * 100)}%"></span></div><small>${weeklyProgress}/${weekly.target} · reward ${weekly.reward} data</small></div><button class="button secondary-button" type="button" data-claim-weekly ${weeklyProgress < weekly.target || game.weeklyChallenge.claimed ? 'disabled' : ''}>${game.weeklyChallenge.claimed ? 'Claimed' : weeklyProgress >= weekly.target ? 'Claim reward' : 'In progress'}</button></article>`;
    $('#signalbound-weekly').querySelector('[data-claim-weekly]').addEventListener('click', claimWeeklyChallenge);
    $('#signalbound-goals').innerHTML = researchGoals.map(goal => {
      const progress = Math.min(goal.target, goal.progress(game));
      const claimed = (game.claimedGoals || []).includes(goal.id);
      const ready = progress >= goal.target;
      return `<article class="signalbound-goal ${game.trackedGoal === goal.id ? 'is-tracked' : ''}"><strong>${esc(goal.title)}</strong><p>${esc(goal.description)}</p><div class="signalbound-goal-progress" role="progressbar" aria-label="${esc(goal.title)} progress" aria-valuemin="0" aria-valuemax="${goal.target}" aria-valuenow="${progress}"><span style="width:${Math.floor(progress / goal.target * 100)}%"></span></div><small>${progress}/${goal.target} · reward ${goal.reward} data</small><div class="signalbound-goal-actions"><button class="button secondary-button" type="button" data-track-goal="${goal.id}" ${game.trackedGoal === goal.id ? 'disabled' : ''}>${game.trackedGoal === goal.id ? 'Tracking' : 'Track goal'}</button><button class="button secondary-button" type="button" data-goal="${goal.id}" ${!ready || claimed ? 'disabled' : ''}>${claimed ? 'Reward claimed' : ready ? 'Claim milestone' : 'In progress'}</button></div></article>`;
    }).join('');
    $('#signalbound-goals').querySelectorAll('[data-goal]').forEach(button => button.addEventListener('click', () => claimGoal(button.dataset.goal)));
    $('#signalbound-goals').querySelectorAll('[data-track-goal]').forEach(button => button.addEventListener('click', () => { game.trackedGoal = button.dataset.trackGoal; saveState(); renderResearchGoals(); }));
  }
  function claimWeeklyChallenge() {
    ensureWeeklyChallenge();
    const record = state.game.weeklyChallenge;
    const challenge = weeklyChallenges.find(item => item.id === record.id);
    if (!challenge || record.claimed || challenge.progress(record.stats) < challenge.target) return;
    record.claimed = true;
    state.game.data = Math.min(1_000_000_000, state.game.data + challenge.reward);
    notice = `${challenge.title} complete. ${challenge.reward} research data added.`;
    saveState();
    render();
  }
  function renderStory() {
    const game = state.game;
    const discoveredCount = game.discovered.length;
    const choices = game.storyChoices || [];
    const endingReady = game.discovered.includes('relay-beacon') && discoveredCount >= 4;
    const ending = !endingReady ? `<p>Follow the signal, recover discoveries, and restore the Far Relay to uncover the network’s final message. ${discoveredCount}/4 discoveries logged.</p>` : game.storyEnding ? `<article class="signalbound-ending"><strong>${esc(game.storyEnding.title)}</strong><p>${esc(game.storyEnding.text)}</p><small>${esc(game.storyEnding.date)}</small></article>` : `<p>The relay is restored. Your expedition choices now shape what happens to the network.</p><div class="signalbound-story-choices"><button class="button secondary-button" type="button" data-ending="preserve">Preserve the archive</button><button class="button secondary-button" type="button" data-ending="open">Open the routes</button></div>`;
    const history = choices.length ? `<p class="signalbound-story-history">Your choices: ${choices.map(choice => esc(choice)).join(' · ')}</p>` : '<p class="signalbound-story-history">No transmission choices recorded yet.</p>';
    $('#signalbound-story').innerHTML = `${ending}${history}`;
    $('#signalbound-story').querySelectorAll('[data-ending]').forEach(button => button.addEventListener('click', () => {
      if (!endingReady || game.storyEnding) return;
      const preserve = button.dataset.ending === 'preserve';
      const tendency = game.storyTendency || { preserve: 0, explore: 0 };
      const aligned = preserve ? tendency.preserve >= tendency.explore : tendency.explore > tendency.preserve;
      game.storyEnding = {
        title: preserve ? 'A living archive' : 'A network without borders',
        text: preserve
          ? `Wayfarer keeps the old messages intact and opens a shared archive for every new explorer. ${aligned ? 'Your careful choices kept the original voices together.' : 'Even your boldest detours now have a place in the record.'}`
          : `Wayfarer broadcasts the coordinates to every reachable system and invites others to chart their own way. ${aligned ? 'Your appetite for discovery gave the network room to grow.' : 'The preserved messages travel with every new route.'}`,
        date: new Date().toLocaleDateString()
      };
      game.storyChoices ||= [];
      game.storyChoices.push(preserve ? 'Finale: preserve the archive' : 'Finale: open the routes');
      notice = 'The network’s future is recorded in your discovery log.';
      game.discoveryLog.push({ title: game.storyEnding.title, story: game.storyEnding.text, date: game.storyEnding.date });
      saveState(); render();
    }));
  }
  function claimGoal(id) {
    const goal = researchGoals.find(item => item.id === id);
    if (!goal || (state.game.claimedGoals || []).includes(id) || goal.progress(state.game) < goal.target) return;
    state.game.claimedGoals ||= [];
    state.game.claimedGoals.push(id);
    state.game.data = Math.min(1_000_000_000, (state.game.data || 0) + goal.reward);
    notice = `${goal.title} complete. ${goal.reward} research data added.`;
    saveState();
    render();
  }
  function expeditions() { return Array.isArray(state.game.activeExpeditions) ? state.game.activeExpeditions : []; }
  function tripDuration(route, modifier = gameplay.modifierFor(route.id)) {
    const specialization = state.game.specialization;
    const conditionPenalty = state.game.condition < 50 ? 1 + (50 - state.game.condition) / 100 : 1;
    const multiplier = (activeUpgrade('thrusters') ? .8 : 1) * (activeUpgrade('reinforcedHull') ? .9 : 1) * (specialization === 'pathfinder' ? .8 : specialization === 'archivist' ? 1.15 : 1) * conditionPenalty * modifier.durationMultiplier;
    return gameplay.durationSeconds(route.seconds * multiplier, modifier);
  }
  function tripModifier(trip, route) {
    return gameplay.getModifier(trip?.modifierId) || gameplay.modifierFor(route.id);
  }
  function tripDurationFor(route, trip) {
    return Number.isFinite(trip?.durationSeconds) && trip.durationSeconds > 0
      ? trip.durationSeconds
      : tripDuration(route, tripModifier(trip, route));
  }
  function tripRisk(route, modifier = gameplay.modifierFor(route.id)) {
    const reduction = (nodeStatus(nodes.find(node => node.id === 'shield-matrix')).status === 'complete' ? .06 : 0) + (nodeStatus(nodes.find(node => node.id === 'field-repair-kit')).status === 'complete' ? .08 : 0);
    return gameplay.hullRisk(route.risk || 0, modifier, reduction);
  }
  function tripReward(route, modifier = gameplay.modifierFor(route.id)) {
    const specialization = state.game.specialization;
    const multiplier = (activeUpgrade('analyzer') ? 1.25 : 1) * (activeUpgrade('crystalLens') ? 1.1 : 1) * (specialization === 'archivist' ? 1.2 : specialization === 'pathfinder' ? .85 : specialization === 'signalist' ? .9 : 1);
    const comparativeBonus = nodeStatus(nodes.find(node => node.id === 'comparative-analysis')).status === 'complete' ? 1.1 : 1;
    return gameplay.researchReward(route.reward * multiplier * comparativeBonus, modifier);
  }
  function renderTutorial() {
    const game = state.game;
    if (game.tutorialDismissed) { $('#signalbound-tutorial').innerHTML = ''; return; }
    const lessonDone = nodes[0].lessons.some(id => state.completed.includes(id));
    const launched = (game.expeditionsLaunched || 0) > 0;
    const claimed = (game.expeditionsClaimed || 0) > 0;
    const steps = [
      { done: lessonDone, title: 'Teach Wayfarer to remember', detail: 'Complete a Variables and types lesson to install probe memory.', action: '<a class="button secondary-button" href="/#learn">Open the learning hub →</a>' },
      { done: launched, title: 'Choose your first survey', detail: 'Pick a specialization in Your probe, then launch the Luna-3 route.', action: '' },
      { done: claimed, title: 'Bring home the findings', detail: 'Claim the completed expedition to collect data and minerals.', action: '' }
    ];
    $('#signalbound-tutorial').innerHTML = `<div class="signalbound-tutorial-heading"><div><strong>First transmission · getting started</strong><p>Each lesson installs a probe system; expeditions turn those skills into discoveries and upgrade materials.</p></div><button class="button secondary-button" type="button" data-dismiss-tutorial>Hide guide</button></div><ol>${steps.map((step, index) => `<li class="${step.done ? 'done' : ''}"><span aria-hidden="true">${step.done ? '✓' : index + 1}</span><div><strong>${esc(step.title)}</strong><p>${esc(step.detail)}</p>${!step.done ? step.action : ''}</div></li>`).join('')}</ol>`;
    $('#signalbound-tutorial').querySelector('[data-dismiss-tutorial]').addEventListener('click', () => { game.tutorialDismissed = true; saveState(); renderTutorial(); });
  }
  function renderSpecializations() {
    const game = state.game;
    const locked = expeditions().length > 0;
    $('#signalbound-specializations').innerHTML = `<strong>Probe specialization</strong><p>${locked ? 'Specialization is fixed while expeditions are underway.' : 'Choose a role. You can switch freely before launching a trip.'}</p><div>${specializations.map(item => `<button class="button secondary-button ${game.specialization === item.id ? 'selected' : ''}" type="button" data-specialization="${item.id}" aria-pressed="${game.specialization === item.id}" ${locked ? 'disabled' : ''}><b>${esc(item.title)}</b><small>${esc(item.description)}</small></button>`).join('')}</div>`;
    $('#signalbound-specializations').querySelectorAll('[data-specialization]').forEach(button => button.addEventListener('click', () => {
      if (expeditions().length) return;
      game.specialization = button.dataset.specialization;
      notice = `${specializations.find(item => item.id === game.specialization).title} specialization selected.`;
      saveState();
      render();
    }));
  }
  function renderIdleStation() {
    const game = state.game;
    const level = stationLevel();
    const nextCosts = [
      { data: 50, alloys: 4 },
      { data: 120, alloys: 8 },
      { data: 250, alloys: 12 }
    ];
    const nextCost = nextCosts[level];
    const affordable = nextCost && game.data >= nextCost.data && (game.resources.alloys || 0) >= nextCost.alloys;
    const activeProject = idleResearchProjects.find(project => project.id === game.activeResearchProject);
    const completed = new Set(game.completedResearchProjects || []);
    game.researchProgressByProject = game.researchProgressByProject && typeof game.researchProgressByProject === 'object' ? game.researchProgressByProject : {};
    const activeProgress = activeProject ? Math.min(activeProject.target, Number(game.researchProgressByProject[activeProject.id]) || 0) : 0;
    const capHours = [0, 2, 8, 24].includes(Number(game.offlineCapHours)) ? Number(game.offlineCapHours) : 8;
    const projectControls = level
      ? `<label>Active research<select data-research-project><option value="">No project selected</option>${idleResearchProjects.filter(project => !completed.has(project.id)).map(project => `<option value="${project.id}" ${game.activeResearchProject === project.id ? 'selected' : ''}>${esc(project.title)} · ${Math.min(project.target, Number(game.researchProgressByProject[project.id]) || 0)}/${project.target}</option>`).join('')}</select></label>${activeProject ? `<small>${esc(activeProject.description)} Progress comes from expeditions and station work while away.</small><div class="signalbound-goal-progress" role="progressbar" aria-label="${esc(activeProject.title)} progress" aria-valuemin="0" aria-valuemax="${activeProject.target}" aria-valuenow="${activeProgress}"><span style="width:${Math.floor(activeProgress / activeProject.target * 100)}%"></span></div>` : `<small>${completed.size === idleResearchProjects.length ? 'All station research projects are complete.' : 'Choose a project to turn research data and offline station time into materials.'}</small>`}`
      : '<small>Build a relay station to dispatch additional probes and run passive research while away.</small>';
    $('#signalbound-idle-station').innerHTML = `<section class="signalbound-station"><strong>Relay station · level ${level}/3</strong><p>${level ? `${level * 2} data/hour and ${level * 10} research/hour while away, within your chosen offline cap.` : 'No passive production yet. Station upgrades cost research data and alloys.'}</p>${nextCost ? `<button class="button secondary-button" type="button" data-station-upgrade ${affordable ? '' : 'disabled'}>Upgrade station · ${nextCost.data} data + ${nextCost.alloys} alloys</button>` : '<small>Station fully upgraded · maximum fleet and passive research capacity.</small>'}<label>Offline progress cap<select data-offline-cap aria-label="Offline progress cap"><option value="0" ${capHours === 0 ? 'selected' : ''}>Pause while away</option><option value="2" ${capHours === 2 ? 'selected' : ''}>2 hours</option><option value="8" ${capHours === 8 ? 'selected' : ''}>8 hours</option><option value="24" ${capHours === 24 ? 'selected' : ''}>24 hours</option></select></label>${projectControls}<small>${completed.size ? `${completed.size}/${idleResearchProjects.length} research projects completed.` : 'Research projects reward expedition materials when completed.'}</small></section>`;
    $('#signalbound-idle-station').querySelector('[data-station-upgrade]')?.addEventListener('click', () => {
      if (!nextCost || game.data < nextCost.data || (game.resources.alloys || 0) < nextCost.alloys) return;
      game.data -= nextCost.data;
      game.resources.alloys -= nextCost.alloys;
      game.stationLevel = level + 1;
      notice = `Relay station upgraded to level ${game.stationLevel}. Fleet capacity and idle research increased.`;
      saveState();
      render();
    });
    $('#signalbound-idle-station').querySelector('[data-offline-cap]')?.addEventListener('change', event => {
      game.offlineCapHours = Number(event.target.value);
      saveState();
      renderIdleStation();
    });
    $('#signalbound-idle-station').querySelector('[data-research-project]')?.addEventListener('change', event => {
      game.activeResearchProject = event.target.value;
      const active = idleResearchProjects.find(project => project.id === game.activeResearchProject);
      game.researchProgress = active ? Number(game.researchProgressByProject?.[active.id]) || 0 : 0;
      saveState();
      renderIdleStation();
    });
  }
  function render() {
    state.game ||= { data: 0, discovered: [], activeExpedition: null };
    const game = state.game;
    game.bountyClaims = Array.isArray(game.bountyClaims) ? game.bountyClaims.filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day)).slice(-30) : [];
    game.upgrades = game.upgrades && typeof game.upgrades === 'object' ? game.upgrades : {};
    if (!Array.isArray(game.activeExpeditions)) {
      game.activeExpeditions = game.activeExpedition ? [game.activeExpedition] : [];
      delete game.activeExpedition;
    }
    game.discoveryLog = Array.isArray(game.discoveryLog) ? game.discoveryLog : [];
    game.expeditionQueue = Array.isArray(game.expeditionQueue) ? game.expeditionQueue : [];
    game.claimedGoals = Array.isArray(game.claimedGoals) ? game.claimedGoals : [];
    game.expeditionsClaimed = Number.isFinite(Number(game.expeditionsClaimed)) ? Math.max(0, Number(game.expeditionsClaimed)) : 0;
    game.supplies = Number.isFinite(Number(game.supplies)) ? Math.max(0, Math.min(50, Number(game.supplies))) : 8;
    game.condition = Number.isFinite(Number(game.condition)) ? Math.max(0, Math.min(100, Number(game.condition))) : 100;
    ensureDailyBounty();
    game.expeditionReports = Array.isArray(game.expeditionReports) ? game.expeditionReports.slice(-30) : [];
    game.expeditionPlan = game.expeditionPlan && typeof game.expeditionPlan === 'object' ? game.expeditionPlan : {};
    game.expeditionPlan.response = ['ask', 'preserve', 'explore'].includes(game.expeditionPlan.response) ? game.expeditionPlan.response : 'ask';
    game.expeditionPlan.stop = ['never', 'discovery', 'low-supplies'].includes(game.expeditionPlan.stop) ? game.expeditionPlan.stop : 'never';
    game.expeditionPlan.stopLowHull = Boolean(game.expeditionPlan.stopLowHull);
    game.expeditionPlan.autoRepair = Boolean(game.expeditionPlan.autoRepair);
    game.expeditionPlan.autoResupply = Boolean(game.expeditionPlan.autoResupply);
         game.expeditionPlan.repeatRoute = routes.some(route => route.id === game.expeditionPlan.repeatRoute) ? game.expeditionPlan.repeatRoute : '';
     game.savedPlans = Array.isArray(game.savedPlans) ? game.savedPlans.filter(plan => plan && typeof plan === 'object').slice(0, 5).map(plan => ({ name: String(plan.name || 'Expedition plan').slice(0, 32), response: ['ask', 'preserve', 'explore'].includes(plan.response) ? plan.response : 'ask', repeatRoute: routes.some(route => route.id === plan.repeatRoute) ? plan.repeatRoute : '', stop: ['never', 'discovery', 'low-supplies'].includes(plan.stop) ? plan.stop : 'never', stopLowHull: Boolean(plan.stopLowHull), autoRepair: Boolean(plan.autoRepair), autoResupply: Boolean(plan.autoResupply) })) : [];
     game.highlightReadyNodes = Boolean(game.highlightReadyNodes);
     game.trackedGoal = typeof game.trackedGoal === 'string' ? game.trackedGoal : 'first-return';
     game.eventChoicesMade = Number.isFinite(Number(game.eventChoicesMade)) ? Math.max(0, Number(game.eventChoicesMade)) : 0;
     game.queuePaused = Boolean(game.queuePaused);
    const status = Object.fromEntries(nodes.map(node => [node.id, nodeStatus(node)]));
    const modules = nodes.filter(node => status[node.id].status === 'complete');
    const installedIds = modules.map(node => node.id);
    if (Array.isArray(game.seenModules)) {
      const newlyInstalled = modules.filter(node => !game.seenModules.includes(node.id));
      if (newlyInstalled.length) notice = `New probe system installed: ${newlyInstalled.map(node => node.module).join(', ')}. New capabilities and routes are now available.`;
    }
    game.seenModules = installedIds;
    renderTutorial();
    renderResearchGoals();
    $('#signalbound-data').textContent = `${game.data || 0} data`;
    const materialNames = { minerals: 'Minerals', alloys: 'Alloys', signal: 'Signal fragments' };
    $('#signalbound-materials').textContent = `${Object.entries(materialNames).map(([id, label]) => `${label}: ${game.resources[id] || 0}`).join(' · ')} · Supplies: ${game.supplies} · Hull: ${game.condition}%`;
    $('#signalbound-probe-status').textContent = game.condition < 35 ? `Hull critical at ${game.condition}%. Repair before the next hazardous route.` : modules.length ? `${modules.length} system${modules.length === 1 ? '' : 's'} installed. ${game.supplies} expedition supplies ready.` : 'Awaiting its first upgrade.';
    renderSpecializations();
    $('#signalbound-modules').innerHTML = modules.length ? modules.map(node => `<span class="signalbound-module">${esc(node.module)}</span>`).join('') : '<span class="signalbound-module empty">No modules installed yet</span>';
    game.activeLoadout = Array.isArray(game.activeLoadout) ? game.activeLoadout.filter(id => game.upgrades[id]).slice(0, loadoutLimit) : [];
    const ownedUpgrades = upgrades.filter(item => game.upgrades[item.id]);
    $('#signalbound-loadout').innerHTML = `<strong>Expedition loadout · ${game.activeLoadout.length}/${loadoutLimit}</strong><p>Choose up to ${loadoutLimit} installed modules. Effects only apply when equipped.</p>${ownedUpgrades.length ? ownedUpgrades.map(item => `<label class="signalbound-loadout-item"><input type="checkbox" data-loadout="${item.id}" ${game.activeLoadout.includes(item.id) ? 'checked' : ''} ${!game.activeLoadout.includes(item.id) && game.activeLoadout.length >= loadoutLimit ? 'disabled' : ''}><span><b>${esc(item.title)}</b><small>${esc(item.description)}</small></span></label>`).join('') : '<small>Install research upgrades to build your first loadout.</small>'}`;
    $('#signalbound-loadout').querySelectorAll('[data-loadout]').forEach(input => input.addEventListener('change', () => {
      const id = input.dataset.loadout;
      if (input.checked && state.game.activeLoadout.length < loadoutLimit) state.game.activeLoadout.push(id);
      else state.game.activeLoadout = state.game.activeLoadout.filter(item => item !== id);
      saveState(); render();
    }));
    $('#signalbound-upgrades').innerHTML = `<h3>Research upgrades</h3>${upgrades.map(upgrade => {
      const unlocked = status[upgrade.requires].status === 'complete';
      const owned = Boolean(game.upgrades[upgrade.id]);
      const affordable = (game.data || 0) >= upgrade.cost && Object.entries(upgrade.materials || {}).every(([id, amount]) => (game.resources[id] || 0) >= amount);
      const materialCost = Object.entries(upgrade.materials || {}).map(([id, amount]) => `${amount} ${id}`).join(' + ');
      return `<div class="signalbound-upgrade"><div><strong>${esc(upgrade.title)}</strong><small>${esc(upgrade.description)} ${unlocked ? '' : `Learn ${esc(nodes.find(node => node.id === upgrade.requires).module)} first.`}</small></div><button class="button secondary-button" type="button" data-upgrade="${upgrade.id}" ${owned || !unlocked || !affordable ? 'disabled' : ''}>${owned ? 'Installed' : `${upgrade.cost} data${materialCost ? ` + ${materialCost}` : ''}`}</button></div>`;
    }).join('')}`;
    $('#signalbound-upgrades').querySelectorAll('[data-upgrade]').forEach(button => button.addEventListener('click', () => buyUpgrade(button.dataset.upgrade)));
    renderIdleStation();
         $('#signalbound-map').innerHTML = `<div class="signalbound-route" aria-hidden="true"></div>${routes.map(route => {
       const unlocked = routeUnlocked(route);
       const discovered = game.discovered.includes(route.discovery);
       const gate = route.requiresDiscovery ? routes.find(item => item.discovery === route.requiresDiscovery)?.name : '';
       return `<div class="signalbound-system ${unlocked ? '' : 'locked'} ${discovered ? 'discovered' : ''}"><span class="signalbound-planet" aria-hidden="true">${discovered ? '✓' : unlocked ? '✦' : '·'}</span><strong>${esc(route.name)}</strong><small>${unlocked ? `${discovered ? 'Survey recorded · network map updated' : 'Route online'} · ${esc(route.objective || route.description)}` : gate ? `Chart after ${esc(gate)}` : 'Signal not reached'}</small></div>`;

    }).join('')}`;
    const treeWidth = Math.max(...nodes.map(node => node.x + (node.width || 220))) + 40;
    const treeHeight = Math.max(...nodes.map(node => node.y + (node.height || 164))) + 40;
    $('#signalbound-nodes').style.width = `${treeWidth}px`;
    $('#signalbound-nodes').style.height = `${treeHeight}px`;
         $('#signalbound-nodes').classList.toggle('highlight-ready', Boolean(game.highlightReadyNodes));
     const focusButton = $('#signalbound-tree-focus');
     focusButton.setAttribute('aria-pressed', String(Boolean(game.highlightReadyNodes)));
     focusButton.textContent = game.highlightReadyNodes ? 'Turn off available-node highlight' : 'Highlight available nodes';
     focusButton.onclick = () => { game.highlightReadyNodes = !game.highlightReadyNodes; saveState(); render(); };
     const nextNodes = nodes.filter(node => status[node.id].status !== 'complete').sort((a, b) => {
       const aReady = status[a.id].status === 'available' ? 0 : 1;
       const bReady = status[b.id].status === 'available' ? 0 : 1;
       return aReady - bReady || a.y - b.y;
     }).slice(0, 3);
     $('#signalbound-next-unlocks').innerHTML = `<strong>Upcoming unlocks</strong><div>${nextNodes.map(node => `<article><b>${esc(node.title)}</b><small>${status[node.id].status === 'available' ? 'Ready to learn' : `After ${esc(node.requires.map(id => nodes.find(parent => parent.id === id)?.title || id).join(' + '))}`}</small><p>${esc(node.description)}</p></article>`).join('')}</div>`;
     $('#signalbound-nodes').innerHTML = treeLinks(status) + nodes.map(node => {
       const current = status[node.id].status;
      const isProject = node.id === 'relay-network';
      const prerequisiteNames = node.requires.map(id => nodes.find(item => item.id === id)?.title).filter(Boolean);
      const requires = prerequisiteNames.length ? prerequisiteNames.join(' + ') : 'Core system';
      const label = isProject
        ? current === 'complete' ? 'Project complete ✓ · reopen project' : current === 'available' ? 'Open the coding project →' : `Locked · install ${requires}`
        : current === 'complete' ? 'Module installed ✓' : current === 'available' ? 'Review matching lesson →' : `Locked · install ${requires}`;
      const icon = node.module.split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase();
      const tag = isProject ? 'button' : 'a';
      const action = isProject
        ? `type="button" data-signalbound-project ${current === 'locked' ? 'disabled' : ''}`
        : current === 'locked' ? 'aria-disabled="true" tabindex="-1"' : 'href="/#learn"';
      const accessibleStatus = current === 'locked' ? `Locked; requires ${requires}.` : isProject ? current === 'complete' ? 'Project complete. Reopen the coding project.' : 'Available; open the Relay Network coding project.' : current === 'complete' ? 'Module installed.' : 'Available; review a matching lesson.';
      return `<${tag} class="signalbound-node ${current}${isProject ? ' signalbound-node-project' : ''}" style="--node-x:${node.x}px;--node-y:${node.y}px" ${action} aria-label="${esc(`${node.title}. ${accessibleStatus}`)}"><span class="signalbound-node-topline"><span class="signalbound-node-icon" aria-hidden="true">${esc(icon)}</span><span class="signalbound-node-state">${current === 'complete' ? 'ONLINE' : current === 'available' ? isProject ? 'CAPSTONE' : 'READY' : 'LOCKED'}</span></span><strong>${esc(node.title)}</strong><span class="signalbound-node-description">${esc(node.description)}</span><span class="signalbound-node-requires">${node.requires.length ? 'REQ · ' : ''}${esc(requires)}</span><span class="signalbound-node-status">${esc(label)}</span></${tag}>`;
    }).join('');
    $('#signalbound-nodes').querySelectorAll('[data-signalbound-project]').forEach(button => button.addEventListener('click', openRelayProject));
    enableTreePan();
    const activeTrips = expeditions();
    const content = $('#signalbound-expedition-content');
    const slots = fleetSlots();

    const summary = game.returnSummary;
    const offline = game.offlineSummary;
    const reports = [...(game.expeditionReports || [])].reverse().slice(0, 5);
         const queueLimit = nodeStatus(nodes.find(node => node.id === 'queue-optimizer')).status === 'complete' ? 5 : 3;
     const reportMarkup = reports.length ? `<details class="signalbound-reports"><summary>Recent expedition reports · ${game.expeditionReports.length}</summary>${reports.map(report => { const route = routes.find(item => item.id === report.routeId) || routes.find(item => item.title === report.route); const canRequeue = route && routeUnlocked(route) && !game.expeditionQueue.includes(route.id) && !expeditions().some(trip => trip.id === route.id) && game.expeditionQueue.length < queueLimit; return `<article><details><summary>${esc(report.route)} · ${esc(report.date)}</summary><small>+${esc(report.reward)} data · ${esc(report.resource)}${report.offline ? ' · offline return' : ''}</small><p>${esc(report.event)}${report.damage ? ` Hull damage: ${report.damage}%.` : ' No hull damage.'}</p><button class="button secondary-button" type="button" data-requeue-report="${route?.id || ''}" ${canRequeue ? '' : 'disabled'}>${canRequeue ? 'Requeue this route' : 'Route unavailable or already queued'}</button></details></article>`; }).join('')}</details>` : '';
    const summaryMarkup = `${summary ? `<aside class="signalbound-return-summary"><strong>Welcome back, operator</strong><p>You were away for ${formatTime(summary.awaySeconds)}. ${summary.readyCount ? `${summary.readyCount} probe${summary.readyCount === 1 ? '' : 's'} returned with at least ${summary.pendingData} data waiting to claim.` : 'Your expeditions are still underway.'}${summary.stationData ? ` Relay station generated ${summary.stationData} data.` : ''}${summary.researchPoints ? ` Research advanced by ${summary.researchPoints} points.` : ''}</p>${summary.tripReports?.length ? `<ul>${summary.tripReports.map(item => `<li>${esc(item.probe)}: ${esc(item.route)} · ${esc(item.status)} · approx. ${item.reward} data · +${esc(item.resource)}${item.discovery ? ' · new discovery waiting' : ''}</li>`).join('')}</ul>` : ''}${summary.automationStopped ? `<p>${esc(summary.automationStopped)}</p>` : ''}<button class="button secondary-button" type="button" data-dismiss-return>Dismiss summary</button></aside>` : ''}${offline ? `<aside class="signalbound-return-summary"><strong>Offline report · ${formatTime(offline.seconds)}${offline.capped ? ` (${offline.capHours}-hour progress cap)` : ''}</strong><p>Your active assignments continued while you were away. Offline earnings and research follow the cap you selected.</p><button class="button secondary-button" type="button" data-dismiss-offline>Dismiss report</button></aside>` : ''}${reportMarkup}`;
     if (!routes.some(routeUnlocked)) {

      content.innerHTML = `${summaryMarkup}<p>Complete a <strong>Variables and types</strong> lesson in the learning hub to install probe memory and open your first route.</p><p class="signalbound-story">A weak signal is waiting nearby: “Relay… offline… signal repeating.”</p>`;
    } else {
      const tripCards = activeTrips.map((trip, index) => {
        const route = routes.find(item => item.id === trip.id);
        if (!route) return '';
        const modifier = tripModifier(trip, route);
        const duration = tripDurationFor(route, trip);
        const elapsed = Math.max(0, (Date.now() - Date.parse(trip.startedAt)) / 1000);
        const remaining = Math.max(0, Math.ceil(duration - elapsed));
        const progress = Math.min(100, Math.floor(elapsed / duration * 100));
        const stage = gameplay.missionStage(elapsed, duration);
        const puzzleMarkup = trip.event?.type === 'puzzle' && !trip.event.puzzleSolved ? `<fieldset class="signalbound-puzzle"><legend>${esc(trip.event.puzzle.prompt)}</legend>${trip.event.puzzle.options.map((option, optionIndex) => `<label><input type="radio" name="signal-puzzle-${index}" value="${optionIndex}"> ${esc(option)}</label>`).join('')}<button class="button secondary-button" type="button" data-solve-puzzle="${index}">Decode signal</button><span data-puzzle-feedback="${index}" role="status"></span></fieldset>` : '';
        const eventChoices = trip.event?.type !== 'puzzle' || trip.event.puzzleSolved ? trip.event.choices.map((choice, choiceIndex) => `<button class="button secondary-button" type="button" data-event-claim="${index}" data-choice="${choiceIndex}" ${trip.plan?.response !== 'ask' && Number.isInteger(trip.event.autoChoice) ? 'disabled' : ''}>${esc(choice.label)}</button>`).join('') : '';
        const eventMarkup = !remaining && trip.event ? `<div class="signalbound-event"><strong>${esc(trip.event.title)}</strong><p>${esc(trip.event.text)}</p>${trip.plan?.response && trip.plan.response !== 'ask' && Number.isInteger(trip.event.autoChoice) ? `<small>Plan will ${trip.plan.response === 'preserve' ? 'preserve' : 'explore'} this finding automatically.</small>` : ''}${puzzleMarkup}${eventChoices}</div>` : '';
                 const projectedReward = tripReward(route, modifier);
                 const probeName = `Wayfarer-${String(trip.probeNumber || index + 1).padStart(2, '0')}`;
                 const stages = ['Launch', 'Survey', 'Return'];
                 const salvage = gameplay.missionSalvage(projectedReward, route.resource.amount, stage);
                 return `<article class="signalbound-trip"><p><strong>${esc(probeName)} · ${esc(route.title)}</strong> · ${esc(route.name)}</p><p>${remaining ? `Estimated return in <span data-countdown="${index}">${formatTime(remaining)}</span>` : trip.event ? trip.plan?.response !== 'ask' && Number.isInteger(trip.event.autoChoice) ? 'Trip complete · planned response is ready' : 'Trip complete · choose how to handle the finding' : 'Ready to claim · trip complete'}</p><small class="signalbound-route-preview" data-mission-stage="${index}">Mission stage ${Math.min(3, stage + 1)} of 3 · ${stages.map((item, stageIndex) => `${stageIndex < stage ? '✓ ' : ''}${item}`).join(' → ')}</small><small class="signalbound-route-preview">${esc(modifier.title)} · projected ${projectedReward} data${trip.bountyReward ? ` + ${trip.bountyReward} bounty` : ''} · ${Math.round(tripRisk(route, modifier) * 100)}% hull risk</small><div class="signalbound-progress" role="progressbar" aria-label="${esc(route.title)} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><span data-progress="${index}" style="width:${progress}%"></span></div>${eventMarkup}${stage > 0 && remaining && !trip.event ? `<small>Early salvage: ${salvage.data} data and ${salvage.resources} ${esc(route.resource.label)}; no discovery or event reward.</small><button class="button secondary-button" type="button" data-early-return="${index}">Return early with partial scan</button>` : ''}<button class="button" type="button" data-claim="${index}" ${remaining || trip.event ? 'disabled' : ''}>${remaining ? 'Expedition underway…' : `Claim ${projectedReward + (trip.bountyReward || 0)} data`}</button><button class="button secondary-button" type="button" data-requeue-active="${route.id}" ${game.expeditionQueue.length >= queueLimit || game.expeditionQueue.includes(route.id) ? 'disabled' : ''}>Queue again</button></article>`;
      }).join('');
             const readyCount = activeTrips.filter(trip => { const route = routes.find(item => item.id === trip.id); return route && !(trip.event?.type === 'puzzle' && !trip.event.puzzleSolved) && (Date.now() - Date.parse(trip.startedAt)) / 1000 >= tripDurationFor(route, trip); }).length;

             const queuedRoutes = game.expeditionQueue.map(id => routes.find(route => route.id === id)).filter(Boolean);
             const repairCost = nodeStatus(nodes.find(node => node.id === 'field-repair-kit')).status === 'complete' ? 5 : 15;
      const repairGain = nodeStatus(nodes.find(node => node.id === 'field-repair-kit')).status === 'complete' ? 35 : 20;
      const maintenanceMarkup = `<div class="signalbound-maintenance"><strong>Probe maintenance</strong><p>${game.supplies} supplies · hull ${game.condition}%</p><button class="button secondary-button" type="button" data-resupply ${game.data < 20 || game.supplies >= 50 ? 'disabled' : ''}>Resupply +3 · 20 data</button><button class="button secondary-button" type="button" data-repair ${game.data < repairCost || game.condition >= 100 ? 'disabled' : ''}>Repair +${repairGain}% · ${repairCost} data</button></div>`;
             const savedPlans = Array.isArray(game.savedPlans) ? game.savedPlans : [];
       const planMarkup = `<div class="signalbound-plan"><strong>Expedition plan</strong><label>Event response<select data-plan-response><option value="ask" ${game.expeditionPlan.response === 'ask' ? 'selected' : ''}>Ask me when it returns</option><option value="preserve" ${game.expeditionPlan.response === 'preserve' ? 'selected' : ''}>Preserve messages automatically</option><option value="explore" ${game.expeditionPlan.response === 'explore' ? 'selected' : ''}>Follow signals automatically</option></select></label><label>Repeat route<select data-plan-repeat><option value="">Do not repeat</option>${routes.filter(routeUnlocked).map(route => `<option value="${route.id}" ${game.expeditionPlan.repeatRoute === route.id ? 'selected' : ''}>${esc(route.name)}</option>`).join('')}</select></label><label>Stop repeating<select data-plan-stop><option value="never" ${game.expeditionPlan.stop === 'never' ? 'selected' : ''}>Never (while supplies last)</option><option value="discovery" ${game.expeditionPlan.stop === 'discovery' ? 'selected' : ''}>After route discovery</option><option value="low-supplies" ${game.expeditionPlan.stop === 'low-supplies' ? 'selected' : ''}>When supplies are low</option></select></label><label>Saved plans<select data-load-plan><option value="">Load a saved plan…</option>${savedPlans.map((plan, index) => `<option value="${index}">${esc(plan.name)}</option>`).join('')}</select></label><label>Save current plan as<input type="text" maxlength="32" data-plan-name placeholder="e.g. Safe mineral sweep"></label><button class="button secondary-button" type="button" data-save-plan ${savedPlans.length >= 5 ? 'disabled' : ''}>Save plan${savedPlans.length >= 5 ? ' · limit reached' : ''}</button><label class="signalbound-queue-pause"><input type="checkbox" data-queue-pause ${game.queuePaused ? 'checked' : ''}> Pause queued work</label><small>${nodeStatus(nodes.find(node => node.id === 'mission-scheduler')).status === 'complete' ? 'Mission scheduler online · saved plans apply to new assignments.' : 'Complete the Mission scheduler node to enable repeat-route autopilot.'}</small></div>`;
      const queueMarkup = queuedRoutes.length ? `<div class="signalbound-queue"><strong>Expedition queue · ${queuedRoutes.length}/${queueLimit}${game.queuePaused ? ' · paused' : ''}</strong>${queuedRoutes.map((route, index) => `<div class="signalbound-queue-row"><small>${index + 1}. ${esc(route.title)}</small><span><button class="button secondary-button" type="button" data-queue-up="${index}" ${index === 0 ? 'disabled' : ''} aria-label="Move ${esc(route.title)} earlier">↑</button><button class="button secondary-button" type="button" data-queue-down="${index}" ${index === queuedRoutes.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(route.title)} later">↓</button><button class="button secondary-button" type="button" data-queue-remove="${index}" aria-label="Remove ${esc(route.title)} from queue">×</button></span></div>`).join('')}</div>` : '';
      const available = routes.filter(routeUnlocked);

      const full = activeTrips.length >= slots;
      const bounty = game.dailyBounty;
      const bountyRoute = routes.find(route => route.id === bounty?.routeId);
      const bountyActive = bounty && activeTrips.some(trip => trip.bountyDay === bounty.day);
      const bountyMarkup = bountyRoute ? `<aside class="signalbound-bounty"><strong>Daily bounty · ${esc(bountyRoute.name)}</strong><p>Bring back a survey from this route for an extra ${bounty.reward} research data. ${bounty.claimed ? 'Bounty claimed for today.' : bountyActive ? 'Bounty expedition underway.' : 'Optional · choose this route to accept it.'}</p></aside>` : '';
      const automationMarkup = `<section class="signalbound-automation"><strong>Optional automation guardrails</strong><label><input type="checkbox" data-stop-low-hull ${game.expeditionPlan.stopLowHull ? 'checked' : ''}> Pause automatic launches below 50% hull</label><label><input type="checkbox" data-auto-repair ${game.expeditionPlan.autoRepair ? 'checked' : ''}> Spend data to repair low hull before launch</label><label><input type="checkbox" data-auto-resupply ${game.expeditionPlan.autoResupply ? 'checked' : ''}> Spend 20 data to replenish 3 supplies when empty</label><small>${esc(game.automationStatus || 'Automation is optional; turn on individual safeguards before using repeat routes or queues.')}</small></section>`;
             content.innerHTML = `${summaryMarkup}${bountyMarkup}${maintenanceMarkup}${automationMarkup}${planMarkup}${tripCards}${queueMarkup}${readyCount > 0 ? `<button class="button secondary-button" type="button" data-claim-all>Claim ready trips without event choices (${readyCount} ready)</button>` : ''}<div class="signalbound-route-choices"><h3>Choose an assignment</h3><p>${full ? `All ${slots} probe slots are occupied.` : `Choose a route · ${activeTrips.length}/${slots} probes in use`}</p>${available.map(route => {
        const alreadyActive = activeTrips.some(trip => trip.id === route.id);
        const alreadyQueued = game.expeditionQueue.includes(route.id);
        const duration = tripDuration(route);
        const modifier = gameplay.modifierFor(route.id);
        const reward = tripReward(route, modifier);
        const tripLength = duration < 60 ? 'Short' : duration < 180 ? 'Medium' : 'Long';
        const risk = tripRisk(route, modifier);
        const riskLabel = risk < .07 ? 'Low risk' : risk < .15 ? 'Moderate risk' : 'High risk';
        const eventChance = gameplay.eventChance((activeUpgrade('beaconScanner') ? .8 : .4) + (game.specialization === 'signalist' ? .3 : 0) + (activeUpgrade('signalAmplifier') ? .2 : 0), modifier);
        const bountyBonus = bounty?.routeId === route.id && !bounty.claimed ? bounty.reward : 0;
        const discovered = game.discovered.includes(route.discovery);
        const followups = routes.filter(next => next.requiresDiscovery === route.discovery);
        const missionChain = followups.length ? `<small class="signalbound-route-preview">Next signal in this mission chain: ${followups.map(next => esc(next.name)).join(', ')}.</small>` : '';
        return `<article class="signalbound-route-choice ${discovered ? 'is-surveyed' : ''}"><strong>${esc(route.title)}${discovered ? ' · surveyed ✓' : ''}</strong><small>${tripLength} · ${formatTime(duration)} · ${reward} data · +${route.resource.amount} ${esc(route.resource.label)} · ${riskLabel}</small><p>${esc(route.objective || route.description)}</p><small class="signalbound-route-preview">${esc(modifier.title)}: ${esc(modifier.description)} Estimated event chance ${Math.round(eventChance * 100)}%${bountyBonus ? ` · daily bounty +${bountyBonus} data` : ''}.</small>${missionChain}${nodeStatus(nodes.find(node => node.id === 'route-beacon')).status === 'complete' ? `<small class="signalbound-route-preview">Route preview: ${riskLabel}; ${esc(route.rareFind || 'standard survey returns')}.</small>` : ''}<button class="button" type="button" data-launch="${route.id}" ${full || alreadyActive || alreadyQueued || game.supplies < 1 || game.condition <= 0 ? 'disabled' : ''}>${alreadyActive ? 'Already underway' : alreadyQueued ? 'In queue' : game.supplies < 1 ? 'Need supplies' : game.condition <= 0 ? 'Repair probe first' : `Launch ${esc(route.name)} →`}</button><button class="button secondary-button" type="button" data-queue="${route.id}" ${alreadyActive || alreadyQueued || game.expeditionQueue.length >= queueLimit ? 'disabled' : ''}>${alreadyQueued ? 'Queued' : 'Add to queue'}</button></article>`;

      }).join('')}</div>`;
      content.querySelectorAll('[data-launch]').forEach(button => button.addEventListener('click', () => launch(button.dataset.launch)));
      content.querySelectorAll('[data-queue]').forEach(button => button.addEventListener('click', () => queueExpedition(button.dataset.queue)));
      content.querySelector('[data-resupply]')?.addEventListener('click', () => { if (game.data < 20 || game.supplies >= 50) return; game.data -= 20; game.supplies = Math.min(50, game.supplies + 3); notice = 'Three expedition supplies added to the reserve.'; startQueuedExpeditions(); saveState(); render(); });
      content.querySelector('[data-repair]')?.addEventListener('click', () => { const cost = nodeStatus(nodes.find(node => node.id === 'field-repair-kit')).status === 'complete' ? 5 : 15; const gain = nodeStatus(nodes.find(node => node.id === 'field-repair-kit')).status === 'complete' ? 35 : 20; if (game.data < cost || game.condition >= 100) return; game.data -= cost; game.condition = Math.min(100, game.condition + gain); notice = `Probe hull repaired to ${game.condition}%.`; startQueuedExpeditions(); saveState(); render(); });
      content.querySelector('[data-plan-response]')?.addEventListener('change', event => { game.expeditionPlan.response = event.target.value; saveState(); render(); });
      content.querySelector('[data-stop-low-hull]')?.addEventListener('change', event => { game.expeditionPlan.stopLowHull = event.target.checked; saveState(); render(); });
      content.querySelector('[data-auto-repair]')?.addEventListener('change', event => { game.expeditionPlan.autoRepair = event.target.checked; saveState(); render(); });
      content.querySelector('[data-auto-resupply]')?.addEventListener('change', event => { game.expeditionPlan.autoResupply = event.target.checked; saveState(); render(); });
      content.querySelector('[data-plan-repeat]')?.addEventListener('change', event => { game.expeditionPlan.repeatRoute = event.target.value; saveState(); render(); });
             content.querySelector('[data-plan-stop]')?.addEventListener('change', event => { game.expeditionPlan.stop = event.target.value; saveState(); render(); });
       content.querySelector('[data-load-plan]')?.addEventListener('change', event => { const plan = game.savedPlans?.[Number(event.target.value)]; if (!plan) return; game.expeditionPlan = { response: plan.response, repeatRoute: plan.repeatRoute, stop: plan.stop, stopLowHull: Boolean(plan.stopLowHull), autoRepair: Boolean(plan.autoRepair), autoResupply: Boolean(plan.autoResupply) }; notice = `${plan.name} loaded.`; saveState(); render(); });
       content.querySelector('[data-save-plan]')?.addEventListener('click', () => { const name = content.querySelector('[data-plan-name]').value.trim() || `Expedition plan ${game.savedPlans.length + 1}`; if (game.savedPlans.length >= 5) return; game.savedPlans.push({ name, ...game.expeditionPlan }); notice = `Saved expedition plan: ${name}.`; saveState(); render(); });
       content.querySelector('[data-queue-pause]')?.addEventListener('change', event => { game.queuePaused = event.target.checked; if (!game.queuePaused) startQueuedExpeditions(); saveState(); render(); });
      content.querySelectorAll('[data-queue-up]').forEach(button => button.addEventListener('click', () => moveQueued(Number(button.dataset.queueUp), -1)));
      content.querySelectorAll('[data-queue-down]').forEach(button => button.addEventListener('click', () => moveQueued(Number(button.dataset.queueDown), 1)));
             content.querySelectorAll('[data-queue-remove]').forEach(button => button.addEventListener('click', () => { game.expeditionQueue.splice(Number(button.dataset.queueRemove), 1); saveState(); render(); }));
       content.querySelectorAll('[data-requeue-report]').forEach(button => button.addEventListener('click', () => queueExpedition(button.dataset.requeueReport)));
       content.querySelectorAll('[data-requeue-active]').forEach(button => button.addEventListener('click', () => queueExpedition(button.dataset.requeueActive, true)));
       content.querySelectorAll('[data-claim]').forEach(button => button.addEventListener('click', () => claim(Number(button.dataset.claim))));
       content.querySelectorAll('[data-early-return]').forEach(button => button.addEventListener('click', () => returnEarly(Number(button.dataset.earlyReturn))));
             content.querySelectorAll('[data-event-claim]').forEach(button => button.addEventListener('click', () => claim(Number(button.dataset.eventClaim), Number(button.dataset.choice))));
       content.querySelectorAll('[data-solve-puzzle]').forEach(button => button.addEventListener('click', () => solveExpeditionPuzzle(Number(button.dataset.solvePuzzle))));

      content.querySelector('[data-claim-all]')?.addEventListener('click', claimAll);
    }
    content.querySelector('[data-dismiss-return]')?.addEventListener('click', () => { game.returnSummary = null; saveState(); render(); });
    content.querySelector('[data-dismiss-offline]')?.addEventListener('click', () => { game.offlineSummary = null; saveState(); render(); });
    const reminder = $('#signalbound-reminder');
    reminder.setAttribute('aria-pressed', String(Boolean(game.returnReminder)));
    reminder.textContent = game.returnReminder ? 'Turn off return reminder' : 'Enable return reminder';
    $('#signalbound-reminder-status').textContent = game.returnReminder ? `Reminders are on${'Notification' in window && Notification.permission === 'granted' ? ' for this browser' : ' while this page is open'}.` : 'Reminders are off. You can always check progress here.';
         $('#signalbound-discovery-log').innerHTML = game.discoveryLog.length ? [...game.discoveryLog].reverse().map(entry => `<article class="signalbound-log-entry"><strong>${esc(entry.title)}</strong><small>${esc(entry.date || 'Discovery')}</small><p>${esc(entry.story)}</p></article>`).join('') : '<p class="signalbound-empty-log">No discoveries yet. Launch an expedition to collect your first transmission.</p>';
     renderStory();
     $('#signalbound-feedback').textContent = notice;
  }
  const relayHints = [
    'Start by creating one report object with the three required properties. Count the readings, then count only the ones whose anomaly flag is true.',
    'To find the strongest source, walk through the readings while keeping track of the strongest reading seen so far. Start with no source so an empty list can return null.',
    'When a reading has greater strength than the current strongest, update your saved reading. Return its source, or null if the list was empty.'
  ];
  let relayRunId = '';

  function renderRelayHints() {
    const used = Math.min(relayHints.length, state.game.relayHints || 0);
    $('#relay-project-hint-count').textContent = `${used} of ${relayHints.length} hints revealed`;
    $('#relay-project-hint').textContent = used ? relayHints[used - 1] : 'Three small hints are available if you get stuck. No full solution is provided.';
    $('#relay-project-hint-button').disabled = used >= relayHints.length;
    $('#relay-project-hint-button').textContent = used >= relayHints.length ? 'All hints revealed' : 'Reveal next hint';
  }

  function openRelayProject() {
    const node = nodes.find(item => item.id === 'relay-network');
    if (nodeStatus(node).status === 'locked') return;
    const editor = $('#relay-project-code');
    editor.value = typeof state.game.relayDraft === 'string' ? state.game.relayDraft : 'function buildRelayReport(readings) {\n  // Return count, anomalyCount, and strongestSource.\n  \n}\n';
    $('#relay-project-feedback').textContent = '';
    $('#relay-project-results').innerHTML = '';
    renderRelayHints();
    $('#relay-project-dialog').showModal();
    editor.focus();
  }

  function runRelayProjectTests() {
    const frame = $('#relay-project-runner');
    const code = $('#relay-project-code').value;
    state.game.relayDraft = code;
    saveState();
    relayRunId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    $('#relay-project-feedback').textContent = 'Running the project checks in an isolated browser preview…';
    $('#relay-project-results').innerHTML = '';
    const userCode = JSON.stringify(code).replace(/</g, '\\u003c');
    const runId = JSON.stringify(relayRunId);
    frame.srcdoc = `<!doctype html><meta charset="utf-8"><script>
      const userCode = ${userCode};
      const runId = ${runId};
      const readings = [
        { source: 'Luna-3', strength: 0.52, anomaly: false },
        { source: 'Echo-9', strength: 0.91, anomaly: true },
        { source: 'Kestrel Belt', strength: 0.73, anomaly: false }
      ];
      let results = [];
      try {
        const buildRelayReport = new Function(userCode + '\\nreturn typeof buildRelayReport === "function" ? buildRelayReport : null;')();
        if (typeof buildRelayReport !== 'function') throw new Error('Define a function named buildRelayReport.');
        const checks = [
          ['Summarizes the sample readings', () => { const report = buildRelayReport(readings); return report && report.count === 3 && report.anomalyCount === 1 && report.strongestSource === 'Echo-9'; }],
          ['Handles an empty archive', () => { const report = buildRelayReport([]); return report && report.count === 0 && report.anomalyCount === 0 && report.strongestSource === null; }],
          ['Keeps the first source when strengths tie', () => { const report = buildRelayReport([{ source: 'First', strength: 0.8, anomaly: false }, { source: 'Second', strength: 0.8, anomaly: true }]); return report && report.strongestSource === 'First' && report.anomalyCount === 1; }],
          ['Leaves archived readings unchanged', () => { const input = [{ source: 'Archive', strength: 0.4, anomaly: true }]; const before = JSON.stringify(input); buildRelayReport(input); return JSON.stringify(input) === before; }]
        ];
        results = checks.map(([name, check]) => { try { return { name, passed: check() === true }; } catch { return { name, passed: false }; } });
      } catch (error) {
        results = [{ name: error && error.message ? error.message : 'Could not load buildRelayReport.', passed: false }];
      }
      parent.postMessage({ type: 'relay-project-results', runId, results }, '*');
    <\\/script>`;
  }

  function initRelayProject() {
    $('#relay-project-code').addEventListener('input', () => {
      state.game.relayDraft = $('#relay-project-code').value;
      saveState();
    });
    $('#relay-project-hint-button').addEventListener('click', () => {
      const used = Math.min(relayHints.length, state.game.relayHints || 0);
      if (used >= relayHints.length) return;
      state.game.relayHints = used + 1;
      saveState();
      renderRelayHints();
    });
    $('#relay-project-test').addEventListener('click', runRelayProjectTests);
    window.addEventListener('message', event => {
      if (event.source !== $('#relay-project-runner').contentWindow || event.data?.type !== 'relay-project-results' || event.data.runId !== relayRunId) return;
      const results = Array.isArray(event.data.results) ? event.data.results : [];
      $('#relay-project-results').innerHTML = results.map(result => `<li class="${result.passed ? 'passed' : 'failed'}"><span aria-hidden="true">${result.passed ? '✓' : '·'}</span> ${esc(result.name)}</li>`).join('');
      const passed = results.length === 4 && results.every(result => result.passed);
      if (passed) {
        if (!state.completed.includes('relay-project')) state.completed.push('relay-project');
        saveState();
        notice = 'All Relay Network checks passed. The Far Relay is back online.';
        $('#relay-project-feedback').textContent = 'All checks passed. The Far Relay is back online, and its beacon is now available on the star map.';
        render();
      } else {
        $('#relay-project-feedback').textContent = 'Not all checks pass yet. Use the results to decide what to inspect, then test again.';
      }
    });
  }

  function startTrip(route) {
    if (!route || state.game.supplies < 1 || state.game.condition <= 0) return false;
    ensureDailyBounty();
    const modifier = gameplay.modifierFor(route.id);
    state.game.supplies -= 1;
    const eventChance = gameplay.eventChance((activeUpgrade('beaconScanner') ? .8 : .4) + (state.game.specialization === 'signalist' ? .3 : 0) + (activeUpgrade('signalAmplifier') ? .2 : 0), modifier);

    const event = Math.random() < eventChance ? JSON.parse(JSON.stringify(expeditionEvents[Math.floor(Math.random() * expeditionEvents.length)])) : null;
    const schedulerOnline = nodeStatus(nodes.find(node => node.id === 'mission-scheduler')).status === 'complete';
    const plan = { ...state.game.expeditionPlan, response: schedulerOnline ? state.game.expeditionPlan.response : 'ask' };
    if (plan.response !== 'ask' && event?.choices) event.autoChoice = event.choices.findIndex(choice => choice.stance === plan.response);
    if (event?.type === 'puzzle' && nodeStatus(nodes.find(node => node.id === 'pattern-library')).status === 'complete') {
      event.puzzleSolved = true;
      event.puzzle.solved = true;
    }
    const hasBounty = state.game.dailyBounty?.routeId === route.id && !state.game.dailyBounty.claimed && !(state.game.bountyClaims || []).includes(state.game.dailyBounty.day);
    state.game.activeExpeditions.push({
      id: route.id,
      probeNumber: (state.game.probesLaunched || 0) + 1,
      startedAt: new Date().toISOString(),
      durationSeconds: tripDuration(route, modifier),
      modifierId: modifier.id,
      bountyDay: hasBounty ? state.game.dailyBounty.day : '',
      bountyReward: hasBounty ? state.game.dailyBounty.reward : 0,
      notified: false,
      event,
      plan
    });
    state.game.expeditionsLaunched = (state.game.expeditionsLaunched || 0) + 1;
    state.game.probesLaunched = (state.game.probesLaunched || 0) + 1;
    return true;
  }
  function solveExpeditionPuzzle(index) {
    const trip = expeditions()[index];
    const puzzle = trip?.event?.type === 'puzzle' ? trip.event.puzzle : null;
    if (!puzzle || puzzle.solved) return;
    const selected = document.querySelector(`input[name="signal-puzzle-${index}"]:checked`);
    const feedback = document.querySelector(`[data-puzzle-feedback="${index}"]`);
    if (!selected) { if (feedback) feedback.textContent = 'Choose a symbol first.'; return; }
    if (Number(selected.value) !== puzzle.answer) { if (feedback) feedback.textContent = 'Not quite. Look for the alternating pattern and try again.'; return; }
    puzzle.solved = true;
    trip.event.puzzleSolved = true;
    notice = 'Signal decoded. The message is stable; choose what Wayfarer should do with it.';
    saveState(); render();
  }
  function launch(routeId) {
    const game = state.game;
    const route = routes.find(item => item.id === routeId);
    const slots = fleetSlots();
    if (!route || !routeUnlocked(route) || expeditions().length >= slots || expeditions().some(trip => trip.id === route.id) || game.supplies < 1 || game.condition <= 0) return;

    startTrip(route);
    notice = `Wayfarer is en route to ${route.name}.`;
    saveState();
    render();
  }
  function moveQueued(index, offset) {
    const destination = index + offset;
    if (index < 0 || destination < 0 || index >= state.game.expeditionQueue.length || destination >= state.game.expeditionQueue.length) return;
    const [route] = state.game.expeditionQueue.splice(index, 1);
    state.game.expeditionQueue.splice(destination, 0, route);
    saveState();
    render();
  }
  function queueExpedition(routeId, allowActive = false) {
    const route = routes.find(item => item.id === routeId);
    const game = state.game;
    const unlocked = routeUnlocked(route);
    const queueLimit = nodeStatus(nodes.find(node => node.id === 'queue-optimizer')).status === 'complete' ? 5 : 3;
    if (!route || !unlocked || game.expeditionQueue.length >= queueLimit || game.expeditionQueue.includes(routeId) || (!allowActive && expeditions().some(trip => trip.id === routeId))) return;
    game.expeditionQueue.push(routeId);
    notice = `${route.title} added to the expedition queue.`;
    startQueuedExpeditions();
    saveState();
    render();
  }
  function prepareAutomationSupplies() {
    const game = state.game;
    const plan = game.expeditionPlan || {};
    if (plan.autoRepair) {
      const repairCost = nodeStatus(nodes.find(node => node.id === 'field-repair-kit')).status === 'complete' ? 5 : 15;
      const repairGain = nodeStatus(nodes.find(node => node.id === 'field-repair-kit')).status === 'complete' ? 35 : 20;
      while (game.condition < 50 && game.data >= repairCost) {
        game.data -= repairCost;
        game.condition = Math.min(100, game.condition + repairGain);
      }
    }
    if (plan.autoResupply && game.supplies < 1 && game.data >= 20) {
      game.data -= 20;
      game.supplies = Math.min(50, game.supplies + 3);
    }
  }
  function startQueuedExpeditions() {
    const game = state.game;
             const slots = fleetSlots();

    if (game.queuePaused || game.expeditionPlan?.stopLowHull && game.condition < 50) {
      game.automationStatus = stopReason();
      return;
    }
    const schedulerOnline = nodeStatus(nodes.find(node => node.id === 'mission-scheduler')).status === 'complete' && nodeStatus(nodes.find(node => node.id === 'queue-optimizer')).status === 'complete';
    const repeatRoute = game.expeditionPlan?.repeatRoute;
    const stop = game.expeditionPlan?.stop;
    const shouldStop = stop === 'low-supplies' && game.supplies < 2 || stop === 'discovery' && repeatRoute && state.game.discovered.includes(routes.find(route => route.id === repeatRoute)?.discovery);
    const repairCost = nodeStatus(nodes.find(node => node.id === 'field-repair-kit')).status === 'complete' ? 5 : 15;
    const repeatResourcesReady = (game.supplies > 0 || game.expeditionPlan?.autoResupply && game.data >= 20) && (game.condition > 0 || game.expeditionPlan?.autoRepair && game.data >= repairCost);
    const queuedAssignmentReady = game.expeditionQueue.length && expeditions().length < slots && !expeditions().some(trip => trip.id === game.expeditionQueue[0]);
    const repeatAssignmentReady = schedulerOnline && repeatRoute && !shouldStop && !game.expeditionQueue.length && repeatResourcesReady && expeditions().length < slots && !expeditions().some(trip => trip.id === repeatRoute);
    if (!queuedAssignmentReady && !repeatAssignmentReady) {
      game.automationStatus = '';
      return;
    }
    prepareAutomationSupplies();
    const blockedReason = stopReason();
    game.automationStatus = blockedReason;
    if (blockedReason || game.condition <= 0 || game.supplies < 1) return;
    while (game.expeditionQueue.length && expeditions().length < slots && game.supplies > 0 && game.condition > 0) {
      const routeId = game.expeditionQueue[0];
      if (expeditions().some(trip => trip.id === routeId)) break;
      game.expeditionQueue.shift();
      const route = routes.find(item => item.id === routeId);
      if (route && routeUnlocked(route)) startTrip(route);
    }
    if (schedulerOnline && repeatRoute && !shouldStop && !game.queuePaused && game.supplies > 0 && game.condition > 0 && expeditions().length < slots && !expeditions().some(trip => trip.id === repeatRoute) && !game.expeditionQueue.length) {
      const route = routes.find(item => item.id === repeatRoute);
      if (route && routeUnlocked(route)) startTrip(route);
    }
    game.automationStatus = '';
  }
  function buyUpgrade(id) {
    const upgrade = upgrades.find(item => item.id === id);
    if (!upgrade || state.game.upgrades[id] || nodeStatus(nodes.find(node => node.id === upgrade.requires)).status !== 'complete' || state.game.data < upgrade.cost || !Object.entries(upgrade.materials || {}).every(([resource, amount]) => (state.game.resources[resource] || 0) >= amount)) return;
    state.game.data -= upgrade.cost;
    Object.entries(upgrade.materials || {}).forEach(([resource, amount]) => { state.game.resources[resource] -= amount; });
    state.game.upgrades[id] = true;
    notice = `${upgrade.title} installed.`;
    saveState();
    render();
  }
  function claim(index, choiceIndex = 0, shouldRender = true) {
    const trips = expeditions();
    const active = trips[index];
    const route = active && routes.find(item => item.id === active.id);
    if (!active || !route || (Date.now() - Date.parse(active.startedAt)) / 1000 < tripDurationFor(route, active)) return false;
    const plannedChoiceIndex = active.event?.autoChoice;
    const selectedChoiceIndex = active.plan?.response && active.plan.response !== 'ask' && Number.isInteger(plannedChoiceIndex) && plannedChoiceIndex >= 0 ? plannedChoiceIndex : choiceIndex;
    const eventChoice = active.event?.choices?.[selectedChoiceIndex];
    if (active.event && active.plan?.response !== 'ask' && eventChoice) choiceIndex = selectedChoiceIndex;
    const modifier = tripModifier(active, route);
    const baseReward = tripReward(route, modifier);
    if (active.event?.type === 'puzzle' && !active.event.puzzleSolved) return false;
    const archiveBonus = activeUpgrade('archiveCalibration') ? Math.floor(baseReward * .1) : 0;
    const eventBonus = eventChoice ? Math.floor(eventChoice.bonus * (activeUpgrade('signalAmplifier') ? 1.25 : 1)) : 0;
    const bountyReward = active.bountyDay && !(state.game.bountyClaims || []).includes(active.bountyDay) ? active.bountyReward : 0;
    const reward = baseReward + archiveBonus + eventBonus + bountyReward;
    state.game.data = Math.min(1_000_000_000, (state.game.data || 0) + reward);
    const resource = route.resource;
    const rare = nodeStatus(nodes.find(node => node.id === 'route-beacon')).status === 'complete' && Math.random() < .2;
    state.game.resources[resource.id] = (state.game.resources[resource.id] || 0) + resource.amount + (rare ? 1 : 0);
    const risk = tripRisk(route, modifier);
    const damage = Math.random() < risk ? Math.max(1, Math.round(5 + risk * 25)) : 0;
    state.game.condition = Math.max(0, state.game.condition - damage);
    state.game.supplies = Math.min(50, state.game.supplies + (nodeStatus(nodes.find(node => node.id === 'relay-depot')).status === 'complete' ? 2 : 1));
    state.game.expeditionsClaimed = (state.game.expeditionsClaimed || 0) + 1;
    const firstVisit = !state.game.discovered.includes(route.discovery);
    if (firstVisit) {
      state.game.discovered.push(route.discovery);
      state.game.discoveryLog.push({ title: route.title, story: route.story, date: new Date().toLocaleDateString() });
    }
    if (eventChoice) {
      state.game.discoveryLog.push({ title: active.event.title, story: eventChoice.story, date: new Date().toLocaleDateString() });
      if (eventChoice.stance) {
        state.game.storyTendency ||= { preserve: 0, explore: 0 };
        state.game.storyTendency[eventChoice.stance] = (state.game.storyTendency[eventChoice.stance] || 0) + 1;
        state.game.storyChoices ||= [];
        state.game.storyChoices.push(`${active.event.title}: ${eventChoice.stance === 'preserve' ? 'preserved the message' : 'followed the signal'}`);
      }
    }
    if (bountyReward) {
      state.game.bountyClaims ||= [];
      state.game.bountyClaims.push(active.bountyDay);
      state.game.bountyClaims = state.game.bountyClaims.slice(-30);
    }
    const completedProject = addResearchProgress(Math.floor(reward / 2));
    trips.splice(index, 1);
         const report = { route: route.title, routeId: route.id, date: new Date().toLocaleString(), reward, resource: `${resource.amount + (rare ? 1 : 0)} ${resource.label}`, event: eventChoice ? eventChoice.story : active.event?.title || 'No event', damage, condition: state.game.condition, bounty: bountyReward, modifier: modifier.title, offline: Boolean(active.offline) };
         

     state.game.expeditionReports.push(report);
     state.game.expeditionReports = state.game.expeditionReports.slice(-30);
     ensureWeeklyChallenge();
     state.game.weeklyChallenge.stats.claims += 1;
     if (firstVisit) state.game.weeklyChallenge.stats.discoveries += 1;
     if (eventChoice) {
       state.game.eventChoicesMade = (state.game.eventChoicesMade || 0) + 1;
       state.game.weeklyChallenge.stats.events += 1;
     }
     startQueuedExpeditions();
    notice = `${firstVisit ? route.story : `Survey complete. ${reward} research data added to your archive.`} +${resource.amount + (rare ? 1 : 0)} ${resource.label} recovered.${bountyReward ? ` Daily bounty +${bountyReward} data.` : ''}${completedProject ? ` ${completedProject} complete.` : ''}${damage ? ` Hull integrity -${damage}%.` : ''}${eventChoice ? ` Event choice: ${eventChoice.story}` : ''}`;
    saveState();
    if (shouldRender) render();
    return true;
  }
  function returnEarly(index) {
    const trips = expeditions();
    const trip = trips[index];
    const route = trip && routes.find(item => item.id === trip.id);
    if (!trip || !route || trip.event) return false;
    const duration = tripDurationFor(route, trip);
    const elapsed = Math.max(0, (Date.now() - Date.parse(trip.startedAt)) / 1000);
    const stage = gameplay.missionStage(elapsed, duration);
    if (stage < 1 || stage >= 3) return false;
    const salvage = gameplay.missionSalvage(tripReward(route, tripModifier(trip, route)), route.resource.amount, stage);
    if (!salvage.data && !salvage.resources) return false;
    state.game.data = Math.min(1_000_000_000, state.game.data + salvage.data);
    state.game.resources[route.resource.id] = (state.game.resources[route.resource.id] || 0) + salvage.resources;
    const completedProject = addResearchProgress(Math.floor(salvage.data / 2));
    trips.splice(index, 1);
    state.game.expeditionsClaimed = (state.game.expeditionsClaimed || 0) + 1;
    state.game.expeditionReports.push({ route: route.title, routeId: route.id, date: new Date().toLocaleString(), reward: salvage.data, resource: `${salvage.resources} ${route.resource.label}`, event: 'Early return at survey checkpoint', damage: 0, condition: state.game.condition, earlyReturn: true });
    state.game.expeditionReports = state.game.expeditionReports.slice(-30);
    ensureWeeklyChallenge();
    state.game.weeklyChallenge.stats.claims += 1;
    startQueuedExpeditions();
    notice = `Early scan recovered ${salvage.data} data and ${salvage.resources} ${route.resource.label}. The discovery and signal event remain unclaimed.${completedProject ? ` ${completedProject} complete.` : ''}`;
    saveState();
    render();
    return true;
  }
  function claimAll() {
    const trips = expeditions();
         const ready = trips.map((trip, index) => ({ trip, index, route: routes.find(item => item.id === trip.id) })).filter(item => item.route && !item.trip.event && (Date.now() - Date.parse(item.trip.startedAt)) / 1000 >= tripDurationFor(item.route, item.trip)).map(item => item.index).reverse();
     if (!ready.length) { notice = 'There are no ready expeditions without events to claim. Resolve event choices individually.'; render(); return; }
     ready.forEach(index => claim(index, 0, false));
     notice = `${ready.length} completed expedition${ready.length === 1 ? '' : 's'} without events claimed. Resolve event choices individually.`;

    saveState();
    render();
  }
  function tick() {
    if (!state?.game) return;
    const trips = expeditions();
    let shouldRender = false;
    const autoClaim = [];
    trips.forEach((trip, index) => {
      const route = routes.find(item => item.id === trip.id);
      if (!route) return;
      const duration = tripDurationFor(route, trip);
      const elapsed = Math.max(0, (Date.now() - Date.parse(trip.startedAt)) / 1000);
      const remaining = Math.max(0, Math.ceil(duration - elapsed));
      const countdown = document.querySelector(`[data-countdown="${index}"]`);
      const progress = document.querySelector(`[data-progress="${index}"]`);
      const stageLabel = document.querySelector(`[data-mission-stage="${index}"]`);
      if (countdown) countdown.textContent = formatTime(remaining);
      if (progress) {
        const percent = Math.min(100, Math.floor(elapsed / duration * 100));
        progress.style.width = `${percent}%`;
        progress.parentElement.setAttribute('aria-valuenow', String(percent));
      }
      if (stageLabel) stageLabel.textContent = `Mission stage ${Math.min(3, gameplay.missionStage(elapsed, duration) + 1)} of 3 · ${gameplay.missionStageTitle(gameplay.missionStage(elapsed, duration))}`;
      if (!remaining && trip.notified === false) {
        trip.notified = true;
        shouldRender = true;
        if (state.game.returnReminder && 'Notification' in window && Notification.permission === 'granted') new Notification('Expedition ready', { body: `${route.title} is complete. Return to claim your findings.` });
      }
             if (!remaining && ((activeUpgrade('autoNav') && !trip.event) || (trip.event && trip.plan?.response !== 'ask' && Number.isInteger(trip.event.autoChoice) && (trip.event.type !== 'puzzle' || trip.event.puzzleSolved)))) autoClaim.push(index);

    });
    if (autoClaim.length) {
      autoClaim.reverse().forEach(index => claim(index, 0, false));
      notice = `Autopilot returned ${autoClaim.length} completed expedition${autoClaim.length === 1 ? '' : 's'} and launched queued work.`;
      shouldRender = true;
    }
    if (shouldRender) { saveState(); render(); }
  }
  function resetGameProgress() {
    state.completed = state.completed.filter(id => id !== 'relay-project');
    state.game = {
             data: 0, resources: { minerals: 0, alloys: 0, signal: 0 }, discovered: [],
       activeExpeditions: [], expeditionQueue: [], discoveryLog: [], upgrades: {}, activeLoadout: [], storyChoices: [], storyTendency: { preserve: 0, explore: 0 }, storyEnding: null,

             claimedGoals: [], trackedGoal: 'first-return', expeditionsLaunched: 0, expeditionsClaimed: 0, eventChoicesMade: 0,
       supplies: 8, condition: 100, expeditionReports: [], expeditionPlan: { response: 'ask', stop: 'never', repeatRoute: '' }, savedPlans: [], weeklyChallenge: null, highlightReadyNodes: false, queuePaused: false,
       stationLevel: 0, offlineCapHours: 8, activeResearchProject: '', researchProgress: 0, researchProgressByProject: {}, completedResearchProjects: [],
       probesLaunched: 0,
      specialization: '', relayHints: 0, tutorialDismissed: false, returnReminder: false,
      returnSummary: null, offlineSummary: null, relayDraft: '', lastSeenAt: new Date().toISOString()
    };
    notice = 'Signalbound progress reset. Your completed learning lessons are unchanged.';
    saveState();
    render();
  }
  function initGameSettings() {
    const dialog = $('#signalbound-reset-dialog');
    $('#signalbound-reset-open').addEventListener('click', () => { $('#signalbound-reset-status').textContent = ''; dialog.showModal(); });
    $('#signalbound-reset-cancel').addEventListener('click', () => dialog.close());
    $('#signalbound-reset-confirm').addEventListener('click', async () => {
      const button = $('#signalbound-reset-confirm');
      button.disabled = true;
      $('#signalbound-reset-status').textContent = 'Resetting your game save…';
      clearTimeout(cloudSaveTimer);
      cloudSaveTimer = null;
      while (cloudSaveRunning) await new Promise(resolve => window.setTimeout(resolve, 25));
      resetGameProgress();
      $('#signalbound-reset-status').textContent = 'Your game progress has been reset.';
      button.disabled = false;
      dialog.close();
    });
  }
  function initReturnReminder() {
    $('#signalbound-reminder').addEventListener('click', async () => {
      if (state.game.returnReminder) {
        state.game.returnReminder = false;
      } else {
        if ('Notification' in window && Notification.permission === 'default') {
          try { await Notification.requestPermission(); } catch { /* Browser may block permission requests. */ }
        }
        state.game.returnReminder = true;
        if (!('Notification' in window) || Notification.permission !== 'granted') notice = 'In-page reminders are enabled; browser notifications are unavailable or not permitted.';
        else notice = 'Browser return reminders enabled.';
      }
      saveState();
      render();
    });
  }
  function normalizeState() {
    state.completed = Array.isArray(state.completed) ? state.completed : [];
    state.game = state.game && typeof state.game === 'object' ? state.game : { data: 0, discovered: [], activeExpedition: null };
    state.game.data = Number.isFinite(Number(state.game.data)) ? Math.max(0, Number(state.game.data)) : 0;
    state.game.resources = state.game.resources && typeof state.game.resources === 'object' ? state.game.resources : {};
    ['minerals', 'alloys', 'signal'].forEach(id => { state.game.resources[id] = Number.isFinite(Number(state.game.resources[id])) ? Math.max(0, Number(state.game.resources[id])) : 0; });
    state.game.expeditionsLaunched = Number.isFinite(Number(state.game.expeditionsLaunched)) ? Math.max(0, Number(state.game.expeditionsLaunched)) : 0;
    state.game.supplies = Number.isFinite(Number(state.game.supplies)) ? Math.max(0, Math.min(50, Number(state.game.supplies))) : 8;
    state.game.condition = Number.isFinite(Number(state.game.condition)) ? Math.max(0, Math.min(100, Number(state.game.condition))) : 100;
    state.game.expeditionReports = Array.isArray(state.game.expeditionReports) ? state.game.expeditionReports.slice(-30) : [];
    state.game.expeditionPlan = state.game.expeditionPlan && typeof state.game.expeditionPlan === 'object' ? state.game.expeditionPlan : {};
    state.game.expeditionPlan.response = ['ask', 'preserve', 'explore'].includes(state.game.expeditionPlan.response) ? state.game.expeditionPlan.response : 'ask';
    state.game.expeditionPlan.stop = ['never', 'discovery', 'low-supplies'].includes(state.game.expeditionPlan.stop) ? state.game.expeditionPlan.stop : 'never';
    state.game.expeditionPlan.stopLowHull = Boolean(state.game.expeditionPlan.stopLowHull);
    state.game.expeditionPlan.autoRepair = Boolean(state.game.expeditionPlan.autoRepair);
    state.game.expeditionPlan.autoResupply = Boolean(state.game.expeditionPlan.autoResupply);
    state.game.expeditionPlan.repeatRoute = routes.some(route => route.id === state.game.expeditionPlan.repeatRoute) ? state.game.expeditionPlan.repeatRoute : '';
    state.game.stationLevel = Math.max(0, Math.min(3, Math.floor(Number(state.game.stationLevel) || 0)));
    state.game.offlineCapHours = [0, 2, 8, 24].includes(Number(state.game.offlineCapHours)) ? Number(state.game.offlineCapHours) : 8;
    state.game.completedResearchProjects = Array.isArray(state.game.completedResearchProjects) ? [...new Set(state.game.completedResearchProjects.filter(id => idleResearchProjects.some(project => project.id === id)))] : [];
    state.game.researchProgressByProject = state.game.researchProgressByProject && typeof state.game.researchProgressByProject === 'object' && !Array.isArray(state.game.researchProgressByProject) ? state.game.researchProgressByProject : {};
    for (const project of idleResearchProjects) {
      state.game.researchProgressByProject[project.id] = Math.max(0, Math.min(project.target, Number(state.game.researchProgressByProject[project.id]) || 0));
    }
    state.game.activeResearchProject = idleResearchProjects.some(project => project.id === state.game.activeResearchProject && !state.game.completedResearchProjects.includes(project.id)) ? state.game.activeResearchProject : '';
    state.game.researchProgress = state.game.activeResearchProject ? state.game.researchProgressByProject[state.game.activeResearchProject] : 0;
    state.game.queuePaused = Boolean(state.game.queuePaused);
    state.game.specialization = specializations.some(item => item.id === state.game.specialization) ? state.game.specialization : '';
    state.game.discovered = Array.isArray(state.game.discovered) ? state.game.discovered : [];
    state.game.upgrades = state.game.upgrades && typeof state.game.upgrades === 'object' ? state.game.upgrades : {};
    state.game.activeExpeditions = Array.isArray(state.game.activeExpeditions) ? state.game.activeExpeditions : state.game.activeExpedition ? [state.game.activeExpedition] : [];
    delete state.game.activeExpedition;
    state.game.activeExpeditions.forEach((trip, index) => {
      if (!Number.isInteger(trip.probeNumber) || trip.probeNumber < 1) trip.probeNumber = index + 1;
    });
    state.game.probesLaunched = Math.max(Number(state.game.probesLaunched) || 0, ...state.game.activeExpeditions.map(trip => Number(trip.probeNumber) || 0));
         state.game.discoveryLog = Array.isArray(state.game.discoveryLog) ? state.game.discoveryLog : [];
     state.game.activeLoadout = Array.isArray(state.game.activeLoadout) ? state.game.activeLoadout.filter(id => upgrades.some(item => item.id === id) && state.game.upgrades[id]).slice(0, loadoutLimit) : [];
     state.game.storyChoices = Array.isArray(state.game.storyChoices) ? state.game.storyChoices.slice(-30) : [];
     state.game.storyTendency = state.game.storyTendency && typeof state.game.storyTendency === 'object' ? { preserve: Math.max(0, Number(state.game.storyTendency.preserve) || 0), explore: Math.max(0, Number(state.game.storyTendency.explore) || 0) } : { preserve: 0, explore: 0 };
     state.game.storyEnding = state.game.storyEnding && typeof state.game.storyEnding === 'object' ? state.game.storyEnding : null;

    state.game.relayHints = Number.isFinite(Number(state.game.relayHints)) ? Math.min(relayHints.length, Math.max(0, Number(state.game.relayHints))) : 0;
         state.game.expeditionQueue = Array.isArray(state.game.expeditionQueue) ? state.game.expeditionQueue.filter(id => routeUnlocked(routes.find(route => route.id === id))).slice(0, nodeStatus(nodes.find(node => node.id === 'queue-optimizer')).status === 'complete' ? 5 : 3) : [];

  }
  async function enter(client, initialSession) {
    session = initialSession;
    if (!session) { redirectToSignIn(); return; }
    cloudClient = client;
    state = readState();
    await loadCloudProgress(client, session.user.id);
    normalizeState();
    const priorSeenAt = Date.parse(state.game.lastSeenAt || '');
    const now = Date.now();
    const awaySeconds = Number.isFinite(priorSeenAt) ? Math.max(0, Math.floor((now - priorSeenAt) / 1000)) : 0;
    const capHours = state.game.offlineCapHours;
    const capSeconds = capHours * 60 * 60;
    const cappedAwaySeconds = Math.min(awaySeconds, capSeconds);
    const stationData = gameplay.stationProduction(awaySeconds, capHours, stationLevel());
    const researchPoints = gameplay.researchProduction(awaySeconds, capHours, stationLevel());
    state.game.data = Math.min(1_000_000_000, state.game.data + stationData);
    const completedIdleProject = addResearchProgress(researchPoints);
    expeditions().forEach(trip => {
      const route = routes.find(item => item.id === trip.id);
      if (!route) return;
      const startAt = Date.parse(trip.startedAt);
      if (!Number.isFinite(startAt)) return;
      const onlineElapsed = Number.isFinite(priorSeenAt) ? Math.max(0, (priorSeenAt - startAt) / 1000) : 0;
      const elapsed = gameplay.offlineElapsedSeconds(onlineElapsed, awaySeconds, capHours);
      const duration = tripDurationFor(route, trip);
      trip.startedAt = new Date(now - Math.min(duration, elapsed) * 1000).toISOString();
      trip.offline = awaySeconds >= 60;
    });

    const readyTrips = expeditions().filter(trip => {
      const route = routes.find(item => item.id === trip.id);
      return route && !(trip.event?.type === 'puzzle' && !trip.event.puzzleSolved) && (now - Date.parse(trip.startedAt)) / 1000 >= tripDurationFor(route, trip);
    });
    const pendingData = readyTrips.reduce((total, trip) => {
               const route = routes.find(item => item.id === trip.id);
               if (!route) return total;
               const base = tripReward(route, tripModifier(trip, route));
               const archive = activeUpgrade('archiveCalibration') ? Math.floor(base * .1) : 0;
               const bounty = trip.bountyDay && !(state.game.bountyClaims || []).includes(trip.bountyDay) ? trip.bountyReward || 0 : 0;
               return total + base + archive + bounty;
             }, 0);
    const tripReports = expeditions().map((trip, index) => {
      const route = routes.find(item => item.id === trip.id);
      if (!route) return null;
      const ready = readyTrips.includes(trip);
      return { probe: `Wayfarer-${String(trip.probeNumber || index + 1).padStart(2, '0')}`, route: route.name, status: ready ? 'ready to claim' : `${Math.min(3, gameplay.missionStage((now - Date.parse(trip.startedAt)) / 1000, tripDurationFor(route, trip)) + 1)}/3 mission stages`, reward: tripReward(route, tripModifier(trip, route)) + (trip.bountyDay && !(state.game.bountyClaims || []).includes(trip.bountyDay) ? trip.bountyReward || 0 : 0), resource: `${route.resource.amount} ${route.resource.label}`, discovery: !state.game.discovered.includes(route.discovery) };
    }).filter(Boolean);
    const automationStopped = state.game.expeditionQueue.length || state.game.expeditionPlan.repeatRoute ? stopReason() : '';
    if (awaySeconds >= 60 && (readyTrips.length || stationData || researchPoints || tripReports.length)) {
      state.game.returnSummary = { awaySeconds, readyCount: readyTrips.length, pendingData, stationData, researchPoints, tripReports, automationStopped };
    }
    state.game.offlineSummary = awaySeconds >= 60 ? { seconds: cappedAwaySeconds, capped: awaySeconds > capSeconds, capHours } : null;
    state.game.lastSeenAt = new Date(now).toISOString();
    window.addEventListener('pagehide', () => { if (state?.game) { state.game.lastSeenAt = new Date().toISOString(); saveState(); flushCloudSave(); } });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && state?.game) { state.game.lastSeenAt = new Date().toISOString(); saveState(); flushCloudSave(); } });
    if (completedIdleProject) notice = `${completedIdleProject} completed while you were away. Research materials added to the archive.`;
    if (awaySeconds >= 60) saveState();
    initRelayProject();
    initReturnReminder();
    initGameSettings();
    render();
    enableTreePan();
    root.classList.remove('game-auth-pending');
    client.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!nextSession) redirectToSignIn();
      else if (nextSession.user.id !== session.user.id) {
        clearTimeout(cloudSaveTimer);
        cloudSaveTimer = null;
        while (cloudSaveRunning) await new Promise(resolve => window.setTimeout(resolve, 25));
        session = nextSession;
        state = readState();
        cloudReady = false;
        await loadCloudProgress(client, session.user.id);
        normalizeState();
        render();
      }
    });
    window.setInterval(tick, 1000);
  }
  if (!window.LOOPWISE_CONFIG?.supabaseUrl || !window.LOOPWISE_CONFIG?.supabaseAnonKey) {
    location.replace(signInUrl);
    return;
  }
  window.addEventListener('loopwise:supabase-client', async event => {
    if (typeof event.detail !== 'function') { redirectToSignIn(); return; }
    try {
      const client = event.detail(window.LOOPWISE_CONFIG.supabaseUrl, window.LOOPWISE_CONFIG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      await enter(client, data.session);
    } catch { redirectToSignIn(); }
  }, { once: true });
})();
