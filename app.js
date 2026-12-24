(function initLoopwiseApp() {
console.info('[Loopwise] App started');
console.info('[Loopwise] Origin:', window.location.origin);
const SUPABASE_CLIENT_PROMISE = new Promise(resolve => {
  window.addEventListener('loopwise:supabase-client', event => resolve(event.detail), { once: true });
});
const { courses, reference, validateCourses } = window.LOOPWISE_CONTENT || {};
const core = window.LOOPWISE_CORE;
if (!courses || !reference || typeof validateCourses !== 'function' || !core) {
  throw new Error('Course content or app utilities did not load. Check the scripts included before app.js.');
}
let createClient = null;
let signalboundNotice = '';
let activeEditorCode = '';
let activeSignalboundReviewId = null;
let reviewSyncTimer = null;
let reviewSyncRunning = false;
let reviewSyncAgain = false;
let reviewsNeedSync = false;
const passedLessons = new Set();
const STORAGE = 'loopwise.v1';
const config = window.LOOPWISE_CONFIG || {};
let supabase = null,
  session = null,
  syncTimer = null,
  syncRunning = false,
  syncAgain = false,
  activeFilter = 'all',
  activeTopic = 'all',
  currentQuestion = null,
  authMode = 'signin',
  activeLesson = null,
  lessonTab = 0;
const state = loadState();

function loadState(key = STORAGE) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    const lessonIds = courses.flatMap(course => course.lessons.map(lesson => lesson.id));
    const bookmarkIds = [...courses.map(course => course.id), ...lessonIds];
    return core.sanitizeState(saved, lessonIds, bookmarkIds);
  } catch {
    return core.defaultState();
  }
}

function stateStorageKey(userId = session?.user?.id) {
  return userId ? `${STORAGE}.user.${userId}` : STORAGE;
}

 function persist() {
   try {
     localStorage.setItem(stateStorageKey(), JSON.stringify(state));

  } catch (error) {
    console.warn('Could not save progress in browser storage:', error);
    setSyncStatus('Browser storage is unavailable. Keep this page open to avoid losing progress.', true);
    return;
  }
     if (session) {
     queueProgressSync();
       if (reviewsNeedSync) queueReviewsSync();
     if (state.analyticsConsent && state.analyticsEvents.length) flushLearningEvents();
   }
 }
 
   const lessonTimers = new Map();
  const lessonSections = new Map();
  const pausedLessons = new Set();
  let lessonSectionObserver = null;
  let analyticsSyncRunning = false;
  let inactivityTimer = null;
  const LESSON_IDLE_MS = 60_000;
  function newEventId() {
   if (crypto.randomUUID) return crypto.randomUUID();
   return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
 }
   function recordLearningEvent(lessonId, eventType, metadata = {}) {
   if (!state.analyticsConsent) return;

   const result = findLesson(lessonId);
   if (!result) return;
       const safeMetadata = {
      language: result.course.language,
      level: result.course.level,
       topics: result.lesson.topics.slice(0, 8),
      device: matchMedia('(max-width: 600px)').matches ? 'mobile' : matchMedia('(max-width: 1024px)').matches ? 'tablet' : 'desktop'
    };
    if (['overview', 'practice', 'quiz', 'reflection'].includes(metadata.section)) safeMetadata.section = metadata.section;
    if (typeof metadata.correct === 'boolean') safeMetadata.correct = metadata.correct;
    if (Number.isInteger(metadata.attempt_no)) safeMetadata.attempt_no = Math.max(1, Math.min(50, metadata.attempt_no));
    if (['<1m', '1-2m', '3-5m', '6-10m', '10m+'].includes(metadata.duration_bucket)) safeMetadata.duration_bucket = metadata.duration_bucket;
    if (['close', 'next', 'hidden', 'idle'].includes(metadata.exit_reason)) safeMetadata.exit_reason = metadata.exit_reason;
    if (['clear', 'unclear'].includes(metadata.rating)) safeMetadata.rating = metadata.rating;
    if (Number.isInteger(metadata.rating) && metadata.rating >= 1 && metadata.rating <= 5) safeMetadata.rating = metadata.rating;
    state.analyticsEvents.push({
      event_id: newEventId(), lesson_id: lessonId, event_type: eventType,
      metadata: safeMetadata,
      occurred_at: new Date().toISOString()
    });
   state.analyticsEvents = state.analyticsEvents.slice(-500);
   persist();
 }
 function elapsedBucket(start) {
   const minutes = Math.max(0, Math.round((Date.now() - start) / 60000));
   return minutes < 1 ? '<1m' : minutes < 3 ? '1-2m' : minutes < 6 ? '3-5m' : minutes < 11 ? '6-10m' : '10m+';
 }
   function setLessonSection(id, section) {
    if (!id || !['overview', 'practice', 'quiz', 'reflection'].includes(section)) return;
    if (lessonSections.get(id) === section) return;
    lessonSections.set(id, section);
    recordLearningEvent(id, 'section_milestone', { section });
  }
  function trackLessonExit(id, reason = 'close') {
    const started = lessonTimers.get(id);
    if (!started) return;
    recordLearningEvent(id, 'lesson_exit', {
      duration_bucket: elapsedBucket(started),
      exit_reason: reason,
      section: lessonSections.get(id) || 'overview'
    });
    lessonTimers.delete(id);
  }
  function pauseLessonForIdle() {
    const id = activeLesson?.course.lessons[lessonTab]?.id;
    if (!id || document.hidden || pausedLessons.has(id) || !lessonTimers.has(id)) return;
    const started = lessonTimers.get(id);
    recordLearningEvent(id, 'lesson_pause', {
      duration_bucket: elapsedBucket(started),
      section: lessonSections.get(id) || 'overview'
    });
    lessonTimers.delete(id);
    pausedLessons.add(id);
  }
  function resumeLessonAfterActivity() {
    const id = activeLesson?.course.lessons[lessonTab]?.id;
    if (!id || document.hidden) return;
    if (pausedLessons.delete(id)) {
      recordLearningEvent(id, 'lesson_resume', { section: lessonSections.get(id) || 'overview' });
      lessonTimers.set(id, Date.now());
    }
    clearTimeout(inactivityTimer);
    if (lessonTimers.has(id)) inactivityTimer = setTimeout(pauseLessonForIdle, LESSON_IDLE_MS);
  }
  async function flushLearningEvents() {
   if (!session || !state.analyticsConsent || analyticsSyncRunning || !state.analyticsEvents.length) return;
   analyticsSyncRunning = true;
   try {
     const batch = state.analyticsEvents.slice(0, 20);
     await callFunction('loopwise', { action: 'record-learning-events', events: batch });
     const sent = new Set(batch.map(event => event.event_id));
     state.analyticsEvents = state.analyticsEvents.filter(event => !sent.has(event.event_id));
     try { localStorage.setItem(stateStorageKey(), JSON.stringify(state)); } catch {}
     const status = document.querySelector('#analytics-status');
     if (status) status.textContent = `Improvement data is on. ${state.analyticsEvents.length ? 'More signals will sync when available.' : 'Your lesson signals are synced.'}`;
   } catch (error) {
     console.warn('Learning signals remain saved on this device:', error.message);
   } finally {
     analyticsSyncRunning = false;
   }
 }
 async function setAnalyticsConsent(enabled) {
   if (!enabled) {
     state.analyticsConsent = false;
     state.analyticsEvents = [];
     state.analyticsAttemptCounts = {};
     persist();
     if (session && supabase) {
       try {
         while (analyticsSyncRunning) await new Promise(resolve => setTimeout(resolve, 30));
         await callFunction('loopwise', { action: 'delete-learning-data' });
         document.querySelector('#analytics-status').textContent = 'Collection is off; uploaded lesson signals were deleted.';
       } catch {
         document.querySelector('#analytics-status').textContent = 'Collection is off locally. Sign in and try again to delete signals already uploaded.';
       }
     } else document.querySelector('#analytics-status').textContent = 'Collection is off; lesson signals on this device were deleted.';
     return;
   }
   state.analyticsConsent = true;
   persist();
   document.querySelector('#analytics-status').textContent = session ? 'Collection is on. Signals sync securely to the team for aggregated analysis.' : 'Collection is on. Signals stay on this device until you sign in.';
   flushLearningEvents();
 }
 
 function switchStateForSession(nextSession) {
   const previousUserId = session?.user?.id || null;
  const previousKey = stateStorageKey(previousUserId);
  try { localStorage.setItem(previousKey, JSON.stringify(state)); }
  catch (error) { console.warn('Could not save account state before switching:', error); }

  const nextUserId = nextSession?.user?.id || null;
     session = nextSession;
   updateAuthAccess();
   window.dispatchEvent(new CustomEvent('loopwise:projects-auth', { detail: { client: supabase, session } }));
   if (previousUserId === nextUserId) return;
   reviewsNeedSync = false;

     const nextKey = stateStorageKey(nextUserId);
   let nextState;
   try {
     const hasSavedAccountState = Boolean(nextUserId && localStorage.getItem(nextKey) !== null);
     nextState = loadState(hasSavedAccountState ? nextKey : STORAGE);
     // Merge guest data on every guest-to-account transition; never mix two accounts.
     if (nextUserId && !previousUserId) {
       const guestState = loadState(STORAGE);
       nextState.completed = [...new Set([...nextState.completed, ...guestState.completed])];
       nextState.bookmarks = [...new Set([...nextState.bookmarks, ...guestState.bookmarks])];
       nextState.xpAwarded = [...new Set([...nextState.xpAwarded, ...guestState.xpAwarded])];
       nextState.xp = Math.max(nextState.xp, guestState.xp);
       nextState.notes = { ...guestState.notes, ...nextState.notes };
       nextState.ratings = { ...guestState.ratings, ...nextState.ratings };
       nextState.tutorRatings = { ...guestState.tutorRatings, ...nextState.tutorRatings };
       nextState.tutorHistory = { ...guestState.tutorHistory, ...nextState.tutorHistory };
       nextState.analyticsAttemptCounts = { ...guestState.analyticsAttemptCounts, ...nextState.analyticsAttemptCounts };
       nextState.reviews = { ...guestState.reviews, ...nextState.reviews };
     }
     localStorage.setItem(nextKey, JSON.stringify(nextState));
   } catch (error) {
    console.warn('Could not load account-specific browser state:', error);
    nextState = loadState();
  }
  Object.keys(state).forEach(key => delete state[key]);
  Object.assign(state, nextState);
  if (session && !state.onboardingDone) {
    setTimeout(() => {
   if (session && !state.onboardingDone) showDialog(document.querySelector('#onboarding-dialog'));
    }, 250);
  }
}

function updateAuthAccess() {
  const signedIn = Boolean(session);
  document.querySelectorAll('[data-auth-required]').forEach(section => section.classList.toggle('hidden', !signedIn));
  document.querySelector('#account-gate')?.classList.toggle('hidden', signedIn);
  if (signedIn) {
    const status = document.querySelector('#account-gate-status');
    if (status) status.textContent = '';
  }
}

function setSyncStatus(text, isError = false) {
  const status = document.querySelector('#sync-status');
  if (!status) return;
  status.textContent = text;
  status.classList.toggle('sync-error', isError);
}

function queueProgressSync() {
  clearTimeout(syncTimer);
  setSyncStatus('Syncing your lesson progress…');
  syncTimer = setTimeout(() => {
    syncProgress().catch(error => {
      console.warn('Progress sync unavailable:', error.message);
      setSyncStatus('Saved on this device. Sync will retry when you are connected.', true);
    });
  }, 300);
}

function queueReviewsSync() {
  clearTimeout(reviewSyncTimer);
  reviewSyncTimer = setTimeout(() => {
    syncSpacedReviews().catch(error => {
      console.warn('Review schedules remain saved on this device:', error.message);
    });
  }, 500);
}

function esc(value = '') {
  return core.escapeHtml(value);
}

function editorLanguage(language) {
  return language === 'Python' || language === 'JavaScript';
}

function findLesson(id) {
  for (const c of courses) {
    const lesson = c.lessons.find(x => x.id === id);
    if (lesson) return {
      course: c,
      lesson
    }
  }
  return null
}

function percent(course) {
  return core.coursePercent(course, state.completed);
}

function renderCourses() {
  const query = document.querySelector('#course-search').value.trim();
  const sortMode = document.querySelector('#course-sort')?.value || 'recommended';
  const matches = core.filterCourses(courses, {
    filter: activeFilter,
    query,
    topic: activeTopic,
    sort: sortMode,
    completed: state.completed
  });
  const grid = document.querySelector('#course-grid');
  if (!matches.length) {
    grid.innerHTML = '<div class="empty-state"><strong>No paths found yet.</strong><p>Try a different phrase or choose “All paths”.</p><button class="text-link" id="clear-search">Clear filters ↻</button></div>';
    document.querySelector('#clear-search').onclick = () => {
      document.querySelector('#course-search').value = '';
      document.querySelector('#topic-filter').value = 'all';
      activeFilter = 'all';
      activeTopic = 'all';
      document.querySelectorAll('.filter-chip').forEach(b => b.classList.toggle('selected', b.dataset.filter === 'all'));
      renderCourses()
    };
    return
  }
  grid.innerHTML = matches.map(c => {
    const p = percent(c);
    return `<article class="course-card"><div class="course-top"><span class="language-icon ${esc(c.icon)}">${esc(c.symbol)}</span><span class="badge ${esc(c.level.toLowerCase())}">${esc(c.level)}</span></div><h3>${esc(c.language)} foundations</h3><p class="course-description">${esc(c.description)}</p><div class="course-meta"><span>▣ ${c.lessons.length} lessons</span><span>◷ ${esc(c.duration)}</span><span>● ${c.lessons[0].minutes}–${c.lessons[c.lessons.length - 1].minutes} min</span></div><div class="topic-tags">${c.lessons.slice(0, 3).flatMap(l => l.topics.slice(0, 1)).map(t => `<span class="topic-tag">${esc(t)}</span>`).join('')}</div><div class="course-progress"><div class="progress-line" role="progressbar" aria-label="${esc(c.language)} course completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}" aria-valuetext="${p}% complete"><span style="width:${p}%"></span></div><div class="progress-meta"><span>${p ? `${p}% complete` : 'Ready when you are'}</span><span>${c.lessons.filter(l => state.completed.includes(l.id)).length}/${c.lessons.length}</span></div></div><div class="course-footer"><button class="button button-primary open-course" data-course="${esc(c.id)}">${p ? 'Continue path' : 'Start learning'} <span>→</span></button><button class="bookmark-button ${state.bookmarks.includes(c.id) ? 'saved' : ''}" data-bookmark="${esc(c.id)}" aria-label="${state.bookmarks.includes(c.id) ? 'Remove' : 'Save'} ${esc(c.language)} path">${state.bookmarks.includes(c.id) ? '★' : '☆'}</button></div></article>`
  }).join('');
  grid.querySelectorAll('.open-course').forEach(b => b.onclick = () => openLesson(getNextLesson(courses.find(c => c.id === b.dataset.course))));
  grid.querySelectorAll('.bookmark-button').forEach(b => b.onclick = () => {
    state.bookmarks = state.bookmarks.includes(b.dataset.bookmark) ? state.bookmarks.filter(x => x !== b.dataset.bookmark) : [...state.bookmarks, b.dataset.bookmark];
    persist();
    renderCourses();
    toast('Learning path saved')
  });
}

function getNextLesson(course) {
  return course.lessons.find(l => !state.completed.includes(l.id)) || course.lessons[0]
}

function getContinueCourse() {
  return courses.find(c => c.lessons.some(l => state.completed.includes(l.id)) && c.lessons.some(l => !state.completed.includes(l.id)))
    || courses.find(c => state.bookmarks.includes(c.id) && c.lessons.some(l => !state.completed.includes(l.id)))
    || courses.find(c => c.lessons.some(l => !state.completed.includes(l.id)))
    || courses[0];
}

const signalboundNodes = [
  { id: 'memory', title: 'Probe memory', module: 'Memory core', description: 'Store readings and remember what a probe finds.', lessons: ['py-vars', 'js-vars', 'gd-vars'], requires: [], x: 370, y: 20 },
  { id: 'repeat-scan', title: 'Repeat scan', module: 'Scan loop', description: 'Teach the probe to survey a field more than once.', lessons: ['py-loops', 'js-loops', 'gd-loops'], requires: ['memory'], x: 40, y: 250 },
  { id: 'anomaly-response', title: 'Anomaly response', module: 'Signal filter', description: 'React differently when a scan detects something unusual.', lessons: ['py-conditionals', 'js-conditionals', 'gd-conditionals'], requires: ['memory'], x: 370, y: 250 },
  { id: 'routines', title: 'Reusable routines', module: 'Routine library', description: 'Give the probe commands it can reuse on every expedition.', lessons: ['py-functions', 'js-functions', 'gd-functions'], requires: ['memory'], x: 700, y: 250 },
  { id: 'data-archive', title: 'Reading archive', module: 'Data archive', description: 'Collect and organize readings from multiple scans.', lessons: ['py-lists', 'py-dicts', 'js-arrays', 'js-objects', 'gd-arrays'], requires: ['repeat-scan'], x: 40, y: 484 },
  { id: 'relay-network', title: 'Relay network', module: 'Relay beacon', description: 'Connect the probe network and restore the long-range beacon.', lessons: ['py-project', 'js-project', 'gd-project'], requires: ['repeat-scan', 'anomaly-response', 'routines', 'data-archive'], x: 370, y: 484 }
];
const reviewIntelFragments = [
  { id: 'first-signal', text: 'ARCHIVE FRAGMENT 01: “The relay was never silent. It was waiting for someone to remember the route.”' },
  { id: 'relay-coordinate', text: 'ARCHIVE FRAGMENT 02: “Coordinates repeat at the interval of a careful mind. The signal rewards those who return.”' },
  { id: 'archive-message', text: 'ARCHIVE FRAGMENT 03: “If you can hear this, the network—and its explorers—are not lost.”' }
];

function isReviewDue(lessonId, now = Date.now()) {
  if (!state.completed.includes(lessonId)) return false;
  const review = state.reviews?.[lessonId];
  return !review || Date.parse(review.dueAt) <= now;
}

function dueReviewForNode(node) {
  return node.lessons.map(id => findLesson(id)).filter(result =>
    result && isReviewDue(result.lesson.id)
  ).sort((a, b) => {
    const aDue = Date.parse(state.reviews?.[a.lesson.id]?.dueAt || 0);
    const bDue = Date.parse(state.reviews?.[b.lesson.id]?.dueAt || 0);
    return aDue - bDue;
  })[0] || null;
}

function renderSignalboundReview(content, lesson) {
  content.innerHTML = `<p><strong>Signal fading · recalibrate ${esc(lesson.title)}</strong></p><p>Take a quick recall check to restore this probe memory. A successful scan returns <strong>5 research data</strong> and may reveal archived signal intel.</p><fieldset class="signalbound-review-options"><legend>${esc(lesson.question)}</legend>${lesson.options.map((option, index) => `<label><input type="radio" name="signalbound-review-answer" value="${index}"> ${esc(option)}</label>`).join('')}</fieldset><button class="button" type="button" id="signalbound-review-submit">Recalibrate signal</button><button class="button secondary-button" type="button" id="signalbound-review-cancel">Return to expedition</button><p class="signalbound-review-status" id="signalbound-review-status" role="status" aria-live="polite"></p>`;
  content.querySelector('#signalbound-review-cancel').onclick = () => {
    activeSignalboundReviewId = null;
    renderSignalbound();
  };
  content.querySelector('#signalbound-review-submit').onclick = () => {
    const choice = content.querySelector('input[name="signalbound-review-answer"]:checked');
    const status = content.querySelector('#signalbound-review-status');
    if (!choice) {
      status.textContent = 'Choose an answer to recalibrate the signal.';
      return;
    }
    const correct = Number(choice.value) === lesson.answer;
    const now = Date.now();
    const existing = state.reviews?.[lesson.id] || { interval: 1, repetitions: 0, ease: 2.5 };
    const review = window.LOOPWISE_REPETITION.scheduleReview(existing, correct ? 'good' : 'again', now);
    state.reviews ||= {};
    state.reviews[lesson.id] = review;
    reviewsNeedSync = true;
    let rewardMessage = 'The signal is still faint. A new scan window opens tomorrow—no progress lost.';
    if (correct) {
      state.game.data = Math.min(1_000_000_000, state.game.data + 5);
      const fragment = reviewIntelFragments.find(item => !state.game.reviewIntel.includes(item.id));
      if (fragment) {
        state.game.reviewIntel.push(fragment.id);
        rewardMessage = `${fragment.text} +5 research data.`;
      } else {
        rewardMessage = 'Signal restored. +5 research data added to your archive.';
      }
    }
    signalboundNotice = `${correct ? 'Probe memory restored.' : 'Calibration incomplete.'} ${rewardMessage}`;
    activeSignalboundReviewId = null;
    persist();
    renderSignalbound();
    renderDashboard();
  };
}

function signalboundTreeLinks(nodes, statuses) {
  const byId = Object.fromEntries(nodes.map(node => [node.id, node]));
  return `<svg class="signalbound-tree-links" viewBox="0 0 960 680" aria-hidden="true">${nodes.flatMap(node => node.requires.map(id => {
    const parent = byId[id];
    if (!parent) return '';
    const sameRow = parent.y === node.y;
    const startX = sameRow ? parent.x + 220 : parent.x + 110;
    const startY = sameRow ? parent.y + 82 : parent.y + 164;
    const endX = sameRow ? node.x : node.x + 110;
    const endY = sameRow ? node.y + 82 : node.y;
    const curve = sameRow ? Math.max(35, Math.abs(endX - startX) * .45) : Math.max(35, Math.abs(endY - startY) * .45);
    const path = sameRow
      ? `M ${startX} ${startY} C ${startX + curve} ${startY}, ${endX - curve} ${endY}, ${endX} ${endY}`
      : `M ${startX} ${startY} C ${startX} ${startY + curve}, ${endX} ${endY - curve}, ${endX} ${endY}`;
    const targetStatus = statuses[node.id].status;
    const linkStatus = targetStatus === 'complete' && statuses[parent.id].status === 'complete' ? 'complete' : targetStatus === 'available' ? 'available' : 'locked';
    return `<path class="signalbound-link ${linkStatus}" d="${path}"/>`;
  })).join('')}</svg>`;
}
const signalboundRoutes = [
  { id: 'luna', name: 'Luna-3', discovery: 'luna-sample', title: 'Moonlet survey', requires: 'memory', seconds: 20, reward: 10, description: 'A quiet moonlet with a promising mineral reading.', story: 'A clean mineral scan arrives, followed by a fragment of an old survey log: “The relay lights are still visible from here.”' },
  { id: 'debris', name: 'Kestrel Belt', discovery: 'debris-map', title: 'Debris field map', requires: 'repeat-scan', seconds: 60, reward: 20, description: 'A field of ice and metal drifting around a dim star.', story: 'The repeated scan reveals a safe route through the belt—and a probe transponder that should have been offline.' },
  { id: 'echo', name: 'Echo-9', discovery: 'echo-fragment', title: 'Follow the signal', requires: 'anomaly-response', seconds: 120, reward: 35, description: 'A faint transmission repeats from beyond the mapped edge.', story: 'The signal is not a distress call. It is a navigation marker, patiently repeating the coordinates of the next relay.' },
  { id: 'beacon', name: 'The Far Relay', discovery: 'relay-beacon', title: 'Restore the beacon', requires: 'relay-network', seconds: 240, reward: 60, description: 'The first long-range relay, waiting for a network handshake.', story: 'The beacon answers. A final archived message appears: “If you can hear this, the network—and its explorers—are not lost.”' }
];

function signalboundNodeStatus(node) {
  const prerequisitesMet = node.requires.every(id => signalboundNodeStatus(signalboundNodes.find(item => item.id === id)).status === 'complete');
  const complete = prerequisitesMet && node.lessons.some(id => state.completed.includes(id));
  return { status: complete ? 'complete' : prerequisitesMet ? 'available' : 'locked', prerequisitesMet };
}

function renderSignalbound() {
  const game = state.game;
  if (!game || !document.querySelector('#signalbound-map')) return;
  const nodeStates = Object.fromEntries(signalboundNodes.map(node => [node.id, signalboundNodeStatus(node)]));
  const moduleNames = signalboundNodes.filter(node => nodeStates[node.id].status === 'complete').map(node => node.module);
  document.querySelector('#signalbound-data').textContent = `${game.data} data`;
  document.querySelector('#signalbound-probe-status').textContent = moduleNames.length ? `${moduleNames.length} system${moduleNames.length === 1 ? '' : 's'} installed. Ready for another expedition.` : 'Awaiting its first upgrade.';
  document.querySelector('#signalbound-modules').innerHTML = moduleNames.length ? moduleNames.map(name => `<span class="signalbound-module">${esc(name)}</span>`).join('') : '<span class="signalbound-module empty">No modules installed yet</span>';

  document.querySelector('#signalbound-map').innerHTML = `<div class="signalbound-route" aria-hidden="true"></div>${signalboundRoutes.map(route => {
    const unlocked = nodeStates[route.requires].status === 'complete';
    return `<div class="signalbound-system ${unlocked ? '' : 'locked'}"><span class="signalbound-planet" aria-hidden="true">${unlocked ? '✦' : '·'}</span><strong>${esc(route.name)}</strong><small>${unlocked ? (game.discovered.includes(route.discovery) ? 'Discovery logged' : 'Route online') : 'Signal not reached'}</small></div>`;
  }).join('')}`;

  document.querySelector('#signalbound-nodes').innerHTML = signalboundTreeLinks(signalboundNodes, nodeStates) + signalboundNodes.map(node => {
    const status = nodeStates[node.id].status;
    const dueReview = dueReviewForNode(node);
    const matchingLesson = node.lessons.map(id => findLesson(id)).find(result => result && !state.completed.includes(result.lesson.id)) || node.lessons.map(id => findLesson(id)).find(Boolean);
    const prerequisiteNames = node.requires.map(id => signalboundNodes.find(item => item.id === id)?.title).filter(Boolean);
    const requires = prerequisiteNames.length ? prerequisiteNames.join(' + ') : 'Core system';
    const label = dueReview ? `Signal fading · review ${dueReview.lesson.title}` : status === 'complete' ? 'Module installed ✓' : status === 'available' ? 'Start a matching lesson →' : `Locked · install ${requires}`;
    const icon = node.module.split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase();
    return `<button type="button" class="signalbound-node ${status} ${dueReview ? 'review-due' : ''}" style="--node-x:${node.x}px;--node-y:${node.y}px" data-signalbound-node="${esc(node.id)}" aria-label="${esc(`${node.title}. ${dueReview ? `Review due for ${dueReview.lesson.title}.` : status === 'locked' ? `Locked; requires ${requires}.` : status === 'complete' ? 'Module installed.' : 'Available; start a matching lesson.'}`)}" ${status === 'locked' || (!matchingLesson && !dueReview) ? 'disabled' : ''}><span class="signalbound-node-topline"><span class="signalbound-node-icon" aria-hidden="true">${esc(icon)}</span><span class="signalbound-node-state">${dueReview ? 'SIGNAL FADE' : status === 'complete' ? 'ONLINE' : status === 'available' ? 'READY' : 'LOCKED'}</span></span><strong>${esc(node.title)}</strong><span class="signalbound-node-description">${esc(node.description)}</span><span class="signalbound-node-requires">${node.requires.length ? 'REQ · ' : ''}${esc(requires)}</span><span class="signalbound-node-status">${esc(label)}</span></button>`;
  }).join('');
  document.querySelectorAll('[data-signalbound-node]').forEach(button => button.addEventListener('click', () => {
    const node = signalboundNodes.find(item => item.id === button.dataset.signalboundNode);
    if (!node || nodeStates[node.id].status === 'locked') return;
    const preferred = state.profile?.preferredLanguage;
    const lessons = node.lessons.map(id => findLesson(id)).filter(Boolean);
    const dueReview = dueReviewForNode(node);
    if (dueReview) {
      activeSignalboundReviewId = dueReview.lesson.id;
      renderSignalbound();
      return;
    }
    const target = lessons.find(item => item.course.language === preferred && !state.completed.includes(item.lesson.id))
      || lessons.find(item => !state.completed.includes(item.lesson.id)) || lessons[0];
    if (target) openLesson(target.lesson);
  }));

  const content = document.querySelector('#signalbound-expedition-content');
  const activeReview = activeSignalboundReviewId && findLesson(activeSignalboundReviewId);
  if (activeSignalboundReviewId && (!activeReview || !isReviewDue(activeSignalboundReviewId))) {
    activeSignalboundReviewId = null;
  }
  const active = game.activeExpedition && signalboundRoutes.find(route => route.id === game.activeExpedition.id);
  if (activeReview && isReviewDue(activeReview.lesson.id)) {
    renderSignalboundReview(content, activeReview.lesson);
  } else if (active) {
    const elapsed = Math.min(3600, Math.max(0, (Date.now() - Date.parse(game.activeExpedition.startedAt)) / 1000));
    const remaining = Math.max(0, Math.ceil(active.seconds - elapsed));
    content.innerHTML = `<p><strong>${esc(active.title)} in progress</strong></p><p>${remaining ? `Probe returns in <span id="signalbound-countdown">${formatSignalboundTime(remaining)}</span>. You can keep learning while it travels.` : 'The probe is back with its findings.'}</p><button class="button" id="signalbound-claim" type="button" ${remaining ? 'disabled' : ''}>${remaining ? 'Expedition underway…' : `Claim ${active.reward} data`}</button>`;
    document.querySelector('#signalbound-claim').onclick = () => claimSignalboundExpedition();
  } else {
    const available = signalboundRoutes.filter(route => nodeStates[route.requires].status === 'complete');
    if (!available.length) {
      content.innerHTML = '<p>Complete the <strong>Variables and types</strong> lesson in any language to install probe memory and open your first route.</p><p class="signalbound-story">A weak signal is waiting nearby: “Relay… offline… signal repeating.”</p>';
    } else {
      const route = available.find(item => !game.discovered.includes(item.discovery)) || available[0];
      content.innerHTML = `<p><strong>${esc(route.title)}</strong> · ${Math.ceil(route.seconds / 60) || 1} min · ${route.reward} data</p><p>${esc(route.description)}</p><button class="button" id="signalbound-launch" type="button">Launch ${esc(route.name)} →</button>${game.discovered.includes(route.discovery) ? '<p class="signalbound-story">This location is logged. Revisit it for more research data.</p>' : ''}`;
      document.querySelector('#signalbound-launch').onclick = () => launchSignalboundExpedition(route.id);
    }
  }
  document.querySelector('#signalbound-feedback').textContent = signalboundNotice;
  updateSignalboundCountdown();
}

function formatSignalboundTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes ? `${minutes}m ${String(remainder).padStart(2, '0')}s` : `${remainder}s`;
}

function updateSignalboundCountdown() {
  const game = state.game;
  const route = game?.activeExpedition && signalboundRoutes.find(item => item.id === game.activeExpedition.id);
  if (!route) return;
  const elapsed = Math.min(3600, Math.max(0, (Date.now() - Date.parse(game.activeExpedition.startedAt)) / 1000));
  const remaining = Math.max(0, Math.ceil(route.seconds - elapsed));
  const countdown = document.querySelector('#signalbound-countdown');
  const claim = document.querySelector('#signalbound-claim');
  if (countdown) countdown.textContent = formatSignalboundTime(remaining);
  if (!remaining && claim?.disabled) renderSignalbound();
}

function launchSignalboundExpedition(id) {
  const route = signalboundRoutes.find(item => item.id === id);
  const node = route && signalboundNodes.find(item => item.id === route.requires);
  if (!route || !node || signalboundNodeStatus(node).status !== 'complete' || state.game.activeExpedition) return;
  state.game.activeExpedition = { id, startedAt: new Date().toISOString() };
  signalboundNotice = `Wayfarer is en route to ${route.name}. Your lessons are still ready whenever you are.`;
  persist();
  renderSignalbound();
}

function claimSignalboundExpedition() {
  const active = state.game.activeExpedition;
  const route = active && signalboundRoutes.find(item => item.id === active.id);
  if (!route || (Date.now() - Date.parse(active.startedAt)) / 1000 < route.seconds) return;
  state.game.data = Math.min(1_000_000_000, state.game.data + route.reward);
  const firstVisit = !state.game.discovered.includes(route.discovery);
  if (firstVisit) state.game.discovered.push(route.discovery);
  state.game.activeExpedition = null;
  signalboundNotice = firstVisit ? route.story : `Survey complete. ${route.reward} research data added to your archive.`;
  persist();
  renderSignalbound();
}

function recordActiveDay() {
  const day = new Date().toISOString().slice(0, 10);
  state.activeDates = [...new Set([...(state.activeDates || []), day])].sort().slice(-365);
  state.lastActiveDate = day;
}

function renderDashboard() {
   const knownLessons = new Set(courses.flatMap(course => course.lessons.map(lesson => lesson.id)));
  state.completed = [...new Set(state.completed)].filter(id => knownLessons.has(id));
  const count = state.completed.length;
  document.querySelector('#stat-lessons').textContent = count;
  document.querySelector('#stat-xp').textContent = `${state.xp||count*20} XP`;
     const today = new Date().toISOString().slice(0, 10);
   const activeDays = new Set([...(state.activeDates || []), state.lastActiveDate, state.questionDone ? state.questionDate : ''].filter(Boolean));
   let streakCursor = today;
   if (!activeDays.has(streakCursor)) streakCursor = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
   let streak = 0;
   while (activeDays.has(streakCursor)) {
     streak++;
     streakCursor = new Date(Date.parse(`${streakCursor}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
   }
   document.querySelector('#stat-streak').textContent = streak ? `${streak}-day streak` : 'Start today';
       const total = courses.reduce((n, c) => n + c.lessons.length, 0);
    const overall = Math.round(count / Math.max(total, 1) * 100);
    const overallText = (done, all) => `${Math.round(done / Math.max(all, 1) * 100)}%`;
    const nextLesson = courses.flatMap(course => course.lessons.map(lesson => ({ course, lesson }))).find(item => !state.completed.includes(item.lesson.id));
   const recommendation = document.querySelector('#learning-recommendation');
   recommendation.innerHTML = nextLesson
           ? `<p>Next up: <strong>${esc(nextLesson.lesson.title)}</strong> in ${esc(nextLesson.course.language)} · ${nextLesson.lesson.minutes} min</p><button class="text-link" type="button" id="recommendation-start">Start recommended lesson →</button>`
     : '<p>You’ve completed every lesson. Revisit a favorite or build a project.</p>';
   recommendation.querySelector('#recommendation-start')?.addEventListener('click', () => openLesson(nextLesson.lesson));
   const reviewIds = state.bookmarks.filter(id => knownLessons.has(id) && !state.completed.includes(id)).slice(0, 3);
   const review = document.querySelector('#review-queue');
   review.innerHTML = reviewIds.length
     ? reviewIds.map(id => { const item = findLesson(id); return `<button class="text-link" type="button" data-review-lesson="${esc(id)}">Review ${esc(item.lesson.title)} →</button>`; }).join('')
     : '<p>Bookmark a lesson you want to revisit and it will appear here.</p>';
   review.querySelectorAll('[data-review-lesson]').forEach(button => button.addEventListener('click', () => openLesson(findLesson(button.dataset.reviewLesson).lesson)));
   const insights = document.querySelector('#progress-insights');
   insights.innerHTML = `<p><strong>${overallText(count, total)}</strong> of the course catalog complete.</p><p>${streak ? `You’re on a ${streak}-day learning streak.` : 'One short lesson is enough to start a streak.'} ${state.xp || count * 20} learning points earned.</p>`;
   const milestones = [
     ['First steps', count >= 1, 'Complete your first lesson'],
     ['Curious learner', count >= 5, 'Complete 5 lessons'],
     ['Course explorer', count >= 10, 'Complete 10 lessons'],
     ['Daily practice', Boolean(state.questionDone), 'Finish a daily check-in']
   ];
   document.querySelector('#achievement-list').innerHTML = milestones.map(([title, earned, detail]) => `<div class="achievement-item ${earned ? 'earned' : ''}"><span aria-hidden="true">${earned ? '✓' : '○'}</span><span><strong>${title}</strong><small>${earned ? 'Earned' : detail}</small></span></div>`).join('');
        document.querySelector('#overall-progress-bar').style.width = `${overall}%`;
  document.querySelector('#overall-progress-track').setAttribute('aria-valuenow', String(overall));
  document.querySelector('#overall-progress-label').textContent = `${overall}% overall`;
  const active = courses.map(c => ({
    c,
    next: getNextLesson(c)
  })).filter(x => x.c.lessons.some(l => !state.completed.includes(l.id)) && (x.c.lessons.some(l => state.completed.includes(l.id)) || state.bookmarks.includes(x.c.id)));
  const container = document.querySelector('#continue-content');
  if (!active.length) {
    const nextCourse = courses.find(c => c.lessons.some(l => !state.completed.includes(l.id)));
    if (!nextCourse) {
      container.innerHTML = '<div class="continue-item"><span class="continue-dot">✓</span><span><strong>All learning paths complete</strong><small>Every lesson is complete. Revisit any course whenever you like.</small></span></div>';
      return;
    }
    container.innerHTML = `<div class="continue-item"><span class="continue-dot">${esc(nextCourse.symbol)}</span><span><strong>Pick your first lesson</strong><small>${esc(nextCourse.language)} · ${nextCourse.lessons.length} short lessons</small></span><button data-first="${esc(nextCourse.id)}">Start →</button></div>`;
    container.querySelector('button').onclick = () => openLesson(getNextLesson(nextCourse));
    return
  }
  container.innerHTML = active.slice(0, 3).map(({
    c,
    next
  }) => `<div class="continue-item"><span class="continue-dot">${esc(c.symbol)}</span><span><strong>${esc(next.title)}</strong><small>${esc(c.language)} · ${next.minutes} min · ${percent(c)}% complete</small></span><button data-lesson="${esc(next.id)}">Continue →</button></div>`).join('');
  container.querySelectorAll('button').forEach(b => b.onclick = () => openLesson(findLesson(b.dataset.lesson).lesson));
}

function renderReference() {
  document.querySelector('#reference-grid').innerHTML = reference.map(r => `<article class="reference-card"><h3>${esc(r.title)}</h3><pre>${esc(r.code)}</pre><p>${esc(r.note)}</p></article>`).join('');
  const topics = [...new Set(courses.flatMap(c => c.lessons.flatMap(l => l.topics)))].sort((a,b) => a.localeCompare(b));
  const select = document.querySelector('#topic-filter');
  select.innerHTML = '<option value="all">All topics</option>' + topics.map(t => `<option value="${esc(t.toLowerCase())}">${esc(t)}</option>`).join('');
  renderGlossary('');
}
function renderGlossary(query) {
  const q = query.trim().toLowerCase();
  const entries = courses.flatMap(c => c.lessons.flatMap(l => l.topics.map(topic => ({topic, language:c.language, description:`${l.title}: ${l.summary}`}))))
    .filter((v,i,a) => a.findIndex(x => x.topic.toLowerCase() === v.topic.toLowerCase()) === i)
    .filter(v => !q || `${v.topic} ${v.description} ${v.language}`.toLowerCase().includes(q));
  const target = document.querySelector('#glossary-results');
  target.innerHTML = entries.length ? entries.map(v => `<span class="glossary-item"><strong>${esc(v.topic)}</strong><span>${esc(v.description)}</span></span>`).join('') : 'No matching concepts yet. Try another word.';
}

function chooseQuestion(rotate = false) {
  const pool = courses.flatMap(c => c.lessons.map(l => ({ course: c, lesson: l })));
  const day = new Date().toISOString().slice(0, 10);
  const seed = [...day].reduce((a, x) => a + x.charCodeAt(0), 0);
  let index = seed % pool.length;
  if (rotate && currentQuestion) {
    const previous = pool.findIndex(x => x.lesson.id === currentQuestion.lesson.id);
    index = (previous + 1) % pool.length;
  }
  currentQuestion = pool[index];
  const {
    course,
    lesson
  } = currentQuestion;
  document.querySelector('#daily-question').textContent = `${course.language} · ${lesson.title}: ${lesson.question}`;
  document.querySelector('#daily-feedback').textContent = state.questionDone && state.questionDate === day ? 'You’ve completed today’s check-in. Come back tomorrow for a new one.' : '';
  document.querySelector('#daily-options').innerHTML = lesson.options.map((o, i) => `<button class="answer-option" data-answer="${i}" ${state.questionDone&&state.questionDate===day?'disabled':''}>${esc(o)}</button>`).join('');
  document.querySelectorAll('.answer-option').forEach(b => b.onclick = () => {
    const idx = Number(b.dataset.answer);
    document.querySelectorAll('.answer-option').forEach((x, i) => {
      x.disabled = true;
      if (i === lesson.answer) x.classList.add('correct');
      if (i === idx && idx !== lesson.answer) x.classList.add('incorrect')
    });
    const correct = idx === lesson.answer;
    document.querySelector('#daily-feedback').textContent = correct ? `That’s right. ${lesson.hint}` : `Not quite. ${lesson.hint} Answer: ${lesson.options[lesson.answer]}.`;
    if (correct && state.dailyRewardDate !== day) {
      state.xp = (state.xp || 0) + 5;
      state.dailyRewardDate = day;
    }
    state.questionDone = true;
    state.questionDate = day;
    recordActiveDay();
    persist();
    renderDashboard()
  })
}

function renderLegacyLesson() {
   if (!activeLesson) return;
  const {
    course,
    lesson
  } = activeLesson;
  const container = document.querySelector('#lesson-container');
  const index = course.lessons.indexOf(lesson);
  const current = course.lessons[lessonTab] || lesson;
  const hasEditor = editorLanguage(course.language);
  activeEditorCode = state.lessonFlow?.[current.id]?.draft || current.starter || '';
    const compilerMarkup = hasEditor
     ? `<section class="compiler-panel" aria-label="Local code editor"><div><strong>Write your ${esc(course.language)} code</strong><p>${course.language === 'Python' ? 'Run your code right here. This local learning runtime supports the beginner-course features and does not send code anywhere.' : 'Your draft is saved on this device. A local runtime is not available for this language yet.'}</p></div><label class="local-editor-label" for="lesson-code-editor">Code</label><textarea class="local-code-editor" id="lesson-code-editor" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="${esc(course.language)} code editor">${esc(activeEditorCode)}</textarea>${course.language === 'Python' ? '<div class="python-runtime-controls"><button type="button" class="button button-primary" id="run-python">▶ Run Python</button><button type="button" class="button secondary-button" id="clear-python-output">Clear output</button></div><pre class="python-runtime-output" id="python-output" role="status" aria-live="polite">Click Run Python to see your program output.</pre><p class="practice-help">Educational subset: variables, strings, numbers, lists, dictionaries, conditionals, loops, functions, and common built-ins.</p>' : ''}</section>`
    : `<p class="practice-help">A local code editor isn’t available for GDScript. You can still complete the knowledge check.</p>`;
  container.innerHTML = `<button class="modal-close" id="lesson-close" aria-label="Close lesson">×</button><div class="lesson-layout"><aside class="lesson-sidebar"><h4>${esc(course.language)} · COURSE</h4>${course.lessons.map((l,i)=>`<button class="${i===lessonTab?'active':''}" data-tab="${i}" ${i>lessonTab&&!state.completed.includes(current.id)?'disabled':''}>${state.completed.includes(l.id)?'✓ ':''}${esc(l.title)}</button>`).join('')}</aside><article class="lesson-main"><p class="eyebrow">${esc(course.language.toUpperCase())} · BEGINNER</p><h2>${esc(current.title)}</h2><p class="lesson-meta">${current.minutes} min · ${esc(current.topics.join(' · '))} · ${course.language==='GDScript'?'Godot 4.x assumptions':'Language fundamentals'}</p><div class="progress-line" role="progressbar" aria-label="Course lesson progress" aria-valuemin="1" aria-valuemax="${course.lessons.length}" aria-valuenow="${lessonTab+1}"><span style="width:${Math.round((lessonTab+1)/course.lessons.length*100)}%"></span></div><nav class="lesson-steps" aria-label="Lesson steps"><a href="#lesson-overview" data-lesson-step="overview" class="active" aria-current="step"><span>1</span> Learn</a><a href="#lesson-practice" data-lesson-step="practice"><span>2</span> Try</a><a href="#lesson-quiz" data-lesson-step="quiz"><span>3</span> Check</a><a href="#lesson-reflection" data-lesson-step="reflection"><span>4</span> Reflect</a></nav><section id="lesson-overview" class="lesson-section"><h3>What you’ll learn</h3><p>${esc(current.summary)}</p><p>${esc(current.body)}</p><h3>See it in code</h3><pre class="lesson-code">${esc(current.code)}</pre><p><strong>Why it works:</strong> ${esc(current.explain)}</p><h3>Key idea</h3><ul><li>${esc(current.topics[0])}: ${esc(current.summary)}</li><li>Read the code one line at a time, and predict what each line will do.</li></ul></section><section id="lesson-practice" class="lesson-section"><div class="lesson-practice"><h3>✍ Try it yourself</h3><p>${esc(current.task)}</p>${compilerMarkup}<div class="lesson-actions"><button class="button button-primary" id="check-answer" ${compilerLang ? '' : 'disabled'}>Check code from OneCompiler</button><button class="button secondary-button" id="show-hint">Show a hint</button></div><p id="lesson-feedback" class="feedback" aria-live="polite"></p><div id="solution-area"></div><details class="tutor-box"><summary>Ask the AI tutor <span class="practice-help">(signed-in learners; code is text only)</span></summary><div id="tutor-messages" class="tutor-messages" aria-live="polite"></div>    <div class="tutor-input-row"><textarea id="tutor-question" aria-label="Ask a programming question" placeholder="Ask about this lesson, request a hint, or explain an error…"></textarea><button class="button button-primary" id="tutor-send">Ask</button></div><p id="tutor-status" class="feedback" aria-live="polite"></p><button class="plain-action" id="tutor-clear">Clear conversation</button></details></div></section><section id="lesson-quiz" class="lesson-section"><div class="lesson-practice knowledge"><h3>Quick knowledge check</h3><fieldset class="lesson-quiz-options"><legend>${esc(current.question)}</legend>${current.options.map((o,i)=>`<label class="lesson-quiz-option"><input type="radio" name="lesson-answer" value="${i}"> ${esc(o)}</label>`).join('')}</fieldset><button class="button secondary-button" id="check-quiz">Check answer</button><p id="quiz-feedback" class="feedback" aria-live="polite"></p></div></section><section id="lesson-reflection" class="lesson-section"><h3>Common mistakes & debugging</h3><p>Check spelling, punctuation, and indentation. Read any error from the first useful message; then inspect the named line and the values it uses. Change one thing at a time.</p><h3>Remember</h3><p>${esc(current.summary)} ${course.language==='GDScript'?'These examples assume Godot 4.x; scene setup may be required.':''}</p><label class="note-label">Your private note<textarea id="lesson-note" placeholder="Save a thought for next time…">${esc(state.notes[current.id]||'')}</textarea></label><div class="lesson-actions"><button class="button secondary-button" id="save-note">Save note</button><button class="button secondary-button" id="save-bookmark">${state.bookmarks.includes(current.id)?'★ Saved':'☆ Bookmark lesson'}</button><button class="button secondary-button" id="lesson-rating">♡ Helpful</button><button class="button secondary-button" id="lesson-report">Report an issue</button></div><div class="lesson-actions"><span class="practice-help">Was this lesson clear?</span><button class="button secondary-button clarity-rating" data-rating="clear">Yes</button><button class="button secondary-button clarity-rating" data-rating="unclear">Needs work</button><label class="practice-help">How confident do you feel? <select id="confidence-rating" aria-label="Confidence rating"><option value="">Skip</option><option value="1">1 · Not yet</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5 · Confident</option></select></label></div></section><div class="lesson-footer"><button class="text-link" id="prev-lesson" ${lessonTab===0?'disabled':''}>← Previous</button><button class="button button-primary" id="complete-lesson" ${state.completed.includes(current.id) || passedLessons.has(current.id) ? '' : 'disabled'}>${lessonTab<course.lessons.length-1?'Continue →':'Finish lesson'}</button></div></article></div>`;
           container.querySelector('#lesson-close').onclick = () => { trackLessonExit(current.id); pausedLessons.delete(current.id); closeDialog(document.querySelector('#lesson-dialog')); };
             const sectionForHeading = heading => {
         const label = heading.textContent.toLowerCase();
         if (label.includes('try it yourself')) return 'practice';
         if (label.includes('knowledge check')) return 'quiz';
         if (label.includes('remember') || label.includes('common mistakes')) return 'reflection';
         if (label.includes('what you’ll learn') || label.includes('see it in code') || label.includes('key idea')) return 'overview';
         return null;
       };
       lessonSectionObserver?.disconnect();
       const trackedHeadings = [...container.querySelectorAll('.lesson-main h3')].filter(heading => {
         const section = sectionForHeading(heading);
         if (!section) return false;
         heading.dataset.analyticsSection = section;
         return true;
       });
       lessonSectionObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
         const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
                   if (visible) {
            const section = visible.target.dataset.analyticsSection;
            setLessonSection(current.id, section);
            container.querySelectorAll('[data-lesson-step]').forEach(step => {
              const active = step.dataset.lessonStep === section;
              step.classList.toggle('active', active);
              if (active) step.setAttribute('aria-current', 'step');
              else step.removeAttribute('aria-current');
            });
          }
        }, { threshold: [0.2, 0.55] }) : null;
               trackedHeadings.forEach(section => lessonSectionObserver?.observe(section));
        container.querySelectorAll('[data-lesson-step]').forEach(step => step.onclick = () => {
          const section = step.dataset.lessonStep;
          setLessonSection(current.id, section);
          container.querySelectorAll('[data-lesson-step]').forEach(item => {
            const active = item === step;
            item.classList.toggle('active', active);
            if (active) item.setAttribute('aria-current', 'step');
            else item.removeAttribute('aria-current');
          });
        });
 
         container.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
      const nextTab = Number(b.dataset.tab);
      if (nextTab > lessonTab && !state.completed.includes(current.id)) return;
           if (nextTab !== lessonTab) {
        trackLessonExit(current.id, 'next');
        clearTimeout(inactivityTimer);
        recordLearningEvent(course.lessons[nextTab].id, state.completed.includes(course.lessons[nextTab].id) ? 'lesson_revisit' : 'next_step');
        lessonTimers.set(course.lessons[nextTab].id, Date.now());
      }
      lessonTab = nextTab;
      pausedLessons.delete(course.lessons[nextTab].id);
      lessonSections.delete(course.lessons[nextTab].id);
      setLessonSection(course.lessons[nextTab].id, 'overview');
      renderLesson();
      resumeLessonAfterActivity()
    });

              const codeEditor = container.querySelector('#lesson-code-editor');
     codeEditor?.addEventListener('input', () => {
       activeEditorCode = codeEditor.value.slice(0, 20000);
       state.lessonFlow ||= {};
       state.lessonFlow[current.id] ||= {};
       state.lessonFlow[current.id].draft = activeEditorCode;
       persist();
     });
     container.querySelector('#run-python')?.addEventListener('click', () => {
       const result = window.LoopwisePythonRuntime.run(codeEditor?.value || '');
       const output = container.querySelector('#python-output');
       output.textContent = result.error ? `${result.output ? `${result.output}\\n` : ''}${result.error}` : (result.output || '(No output)');
       output.classList.toggle('has-error', Boolean(result.error));
       recordLearningEvent(current.id, 'code_run', { success: !result.error });
     });
     container.querySelector('#clear-python-output')?.addEventListener('click', () => {
       const output = container.querySelector('#python-output');
       output.textContent = '';
       output.classList.remove('has-error');
     });
            container.querySelector('#show-hint').onclick = () => { setLessonSection(current.id, 'practice'); recordLearningEvent(current.id, 'hint_used'); container.querySelector('#lesson-feedback').textContent = `Hint: ${current.hint}`; };

     container.querySelector('#check-answer').onclick = () => {
           const text = (container.querySelector('#lesson-code-editor')?.value || '').trim();
     const expected = current.expected.trim();
     const ok = text.length > 0 && normalize(text).includes(normalize(expected));
     const fb = container.querySelector('#lesson-feedback');
     setLessonSection(current.id, 'practice');
     recordLearningEvent(current.id, 'practice_check', { correct: ok });
           fb.textContent = ok
        ? 'The expected code pattern was found. This check reads source text only; it does not verify your program’s output or behavior.'
        : text
          ? `The expected code pattern was not found. Check names, spelling, quotes, and indentation, then compare with the task. Hint: ${current.hint} This check reads source text only; it does not test runtime behavior.`
          : 'Run your code in the editor first so its source text can be checked. This check does not verify program output or behavior.';
      container.querySelector('#solution-area').innerHTML = `<details><summary>${ok ? 'View solution & explanation' : 'Need another clue? View a worked solution'}</summary><pre class="lesson-code">${esc(current.expected)}</pre><p>${esc(current.explain)}</p></details>`;
     if (ok) unlockLessonContinue(current.id);
   };
  container.querySelector('#check-quiz').onclick = () => {
    const choice = container.querySelector('input[name="lesson-answer"]:checked');
    const fb = container.querySelector('#quiz-feedback');
    if (!choice) {
      fb.textContent = 'Choose an answer first.';
      return
    }
         const right = Number(choice.value) === current.answer;
     const priorAttempts = state.analyticsConsent ? (state.analyticsAttemptCounts?.[current.id] || 0) + 1 : 1;
     if (state.analyticsConsent) {
       state.analyticsAttemptCounts = { ...(state.analyticsAttemptCounts || {}), [current.id]: priorAttempts };
       persist();
     }
           setLessonSection(current.id, 'quiz');
      recordLearningEvent(current.id, 'quiz_attempt', { correct: right, attempt_no: priorAttempts });
     fb.textContent = right ? `Correct! ${current.hint}` : `Not quite. ${current.hint} The answer is ${current.options[current.answer]}.`;

         if (right) unlockLessonContinue(current.id)
  };
  container.querySelector('#save-note').onclick = () => {
    state.notes[current.id] = container.querySelector('#lesson-note').value.slice(0, 2000);
    persist();
    toast('Note saved on this device')
  };
  container.querySelector('#save-bookmark').onclick = () => {
    state.bookmarks = state.bookmarks.includes(current.id) ? state.bookmarks.filter(x => x !== current.id) : [...state.bookmarks, current.id];
    persist();
    renderLesson()
  };
     container.querySelector('#lesson-rating').onclick = () => sendLessonFeedback(current.id, 'helpful');
       container.querySelectorAll('.clarity-rating').forEach(button => button.onclick = () => { setLessonSection(current.id, 'reflection'); recordLearningEvent(current.id, 'clarity_rating', { rating: button.dataset.rating }); toast('Thanks for sharing'); });
    container.querySelector('#confidence-rating').onchange = event => { if (event.target.value) { setLessonSection(current.id, 'reflection'); recordLearningEvent(current.id, 'confidence_rating', { rating: Number(event.target.value) }); } };

  container.querySelector('#lesson-report').onclick = () => {
    const comment = prompt('What should we review about this lesson? Avoid including personal information.') || '';
    if (comment.trim()) sendLessonFeedback(current.id, 'not_helpful', true, comment.trim());
    else if (comment === '') toast('No report sent');
  };
  container.querySelector('#tutor-send').onclick = () => askTutor(current, course);
  container.querySelector('#tutor-question').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); askTutor(current, course); }
  });
  container.querySelector('#tutor-clear').onclick = () => {
    state.tutorHistory[current.id] = [];
    persist();
    renderTutorMessages(current.id);
    container.querySelector('#tutor-status').textContent = 'Conversation cleared.';
  };
  renderTutorMessages(current.id);
           container.querySelector('#complete-lesson').onclick = () => {
       if (!state.completed.includes(current.id) && !passedLessons.has(current.id)) {
                   container.querySelector('#quiz-feedback').textContent = compilerLang
            ? 'Answer the knowledge check or use the source-text pattern check in the Try step before continuing. The code check does not verify runtime behavior.'
            : 'Answer the knowledge check before continuing.';
         return;
       }
       trackLessonExit(current.id, 'next');
      clearTimeout(inactivityTimer);
      complete(current.id, true);
 
     if (lessonTab < course.lessons.length - 1) {
              lessonTab++;
        lessonTimers.set(course.lessons[lessonTab].id, Date.now());
        pausedLessons.delete(course.lessons[lessonTab].id);
        lessonSections.delete(course.lessons[lessonTab].id);
        recordLearningEvent(course.lessons[lessonTab].id, 'next_step');
        setLessonSection(course.lessons[lessonTab].id, 'overview');
        renderLesson();
        resumeLessonAfterActivity()
 
     } else {
      closeDialog(document.querySelector('#lesson-dialog'))
    }
  };
     container.querySelector('#prev-lesson').onclick = () => {
     if (lessonTab > 0) {
               trackLessonExit(current.id, 'next');
        clearTimeout(inactivityTimer);
        lessonTab--;
        const previous = course.lessons[lessonTab];
        lessonTimers.set(previous.id, Date.now());
        pausedLessons.delete(previous.id);
        lessonSections.delete(previous.id);
        setLessonSection(previous.id, 'overview');
        recordLearningEvent(previous.id, 'lesson_revisit');
        renderLesson();
        resumeLessonAfterActivity()
     }
   };

}

const LESSON_FLOW_STEPS = [
  { id: 'mission', label: 'Mission', analytics: 'overview' },
  { id: 'learn', label: 'Learn', analytics: 'overview' },
  { id: 'predict', label: 'Predict', analytics: 'quiz' },
  { id: 'build', label: 'Build', analytics: 'practice' },
  { id: 'check', label: 'Check', analytics: 'practice' },
  { id: 'debrief', label: 'Debrief', analytics: 'reflection' }
];

function renderLesson() {
  if (!activeLesson) return;
  const { course } = activeLesson;
  const current = course.lessons[lessonTab];
  if (!current) return;
  const container = document.querySelector('#lesson-container');
  const step = state.lessonFlow?.[current.id] || {
    step: 0, maxStep: 0, predictionChoice: -1, predictionSubmitted: false,
    predictionPassed: false, codePassed: false, hintLevel: 0, draft: ''
  };
  const hintStages = [
    'First identify what the task asks you to create or change.',
    current.hint,
    `Break the task into the smallest steps. Compare your names and structure with the example, then change one piece at a time. ${current.hint}`
  ];
  state.lessonFlow ||= {};
  state.lessonFlow[current.id] = step;
        const hasEditor = editorLanguage(course.language);
  activeEditorCode = step.draft || current.starter || '';
  const canFinish = state.completed.includes(current.id) || step.predictionPassed || step.codePassed || passedLessons.has(current.id);
     const compilerMarkup = hasEditor
     ? `<section class="compiler-panel" aria-label="Local code editor"><div><strong>Build your ${esc(course.language)} solution</strong><p>${course.language === 'Python' ? 'Run your code right here. This local learning runtime supports the beginner-course features and does not send code anywhere.' : 'Your draft is saved on this device. A local runtime is not available for this language yet.'}</p></div><label class="local-editor-label" for="lesson-code-editor">Code</label><textarea class="local-code-editor" id="lesson-code-editor" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="${esc(course.language)} code editor">${esc(activeEditorCode)}</textarea>${course.language === 'Python' ? '<div class="python-runtime-controls"><button type="button" class="button button-primary" id="run-python">▶ Run Python</button><button type="button" class="button secondary-button" id="clear-python-output">Clear output</button></div><pre class="python-runtime-output" id="python-output" role="status" aria-live="polite">Click Run Python to see your program output.</pre><p class="practice-help">Educational subset: variables, strings, numbers, lists, dictionaries, conditionals, loops, functions, and common built-ins.</p>' : ''}</section>`
     : `<p class="practice-help">A local code editor isn’t available for GDScript. Work through the example and use the prediction check to show what you understand.</p>`;
  const stepper = LESSON_FLOW_STEPS.map((item, i) => `<button type="button" data-flow-step="${i}" class="${step.step === i ? 'active' : ''} ${step.maxStep > i ? 'done' : ''}" ${i > step.maxStep ? 'disabled' : ''} aria-current="${step.step === i ? 'step' : 'false'}"><span>${step.maxStep > i ? '✓' : i + 1}</span>${item.label}</button>`).join('');
  container.innerHTML = `<button class="modal-close" id="lesson-close" aria-label="Close lesson">×</button><div class="lesson-layout"><aside class="lesson-sidebar"><h4>${esc(course.language)} · COURSE</h4>${course.lessons.map((item, i) => `<button type="button" class="${i === lessonTab ? 'active' : ''}" data-tab="${i}" ${i > lessonTab && !state.completed.includes(current.id) ? 'disabled' : ''}>${state.completed.includes(item.id) ? '✓ ' : ''}${esc(item.title)}</button>`).join('')}</aside><article class="lesson-main"><p class="eyebrow">${esc(course.language.toUpperCase())} · BEGINNER</p><h2>${esc(current.title)}</h2><p class="lesson-meta">${current.minutes} min · ${esc(current.topics.join(' · '))} · ${course.language === 'GDScript' ? 'Godot 4.x assumptions' : 'Language fundamentals'}</p><div class="progress-line" role="progressbar" aria-label="Course lesson progress" aria-valuemin="1" aria-valuemax="${course.lessons.length}" aria-valuenow="${lessonTab + 1}"><span style="width:${Math.round((lessonTab + 1) / course.lessons.length * 100)}%"></span></div><p class="lesson-save-status" id="lesson-save-status" role="status">Your step and notes save on this device.</p><nav class="lesson-flow-steps" aria-label="Guided lesson steps">${stepper}</nav>
  <section class="lesson-flow-panel" data-flow-panel="0" ${step.step === 0 ? '' : 'hidden'}><p class="lesson-flow-kicker">Mission brief</p><h3>One signal. One new skill.</h3><div class="lesson-mission-card"><strong>Probe objective</strong><p>${esc(current.task)}</p><p>This lesson focuses on ${esc(current.topics.slice(0, 2).join(' and '))}. First understand the signal, then make a prediction, build a small solution, and review what you learned.</p></div></section>
        <section class="lesson-flow-panel" data-flow-panel="1" ${step.step === 1 ? '' : 'hidden'}><p class="lesson-flow-kicker">Learn one idea</p><h3>${esc(current.topics[0])}</h3><p>${esc(current.summary)}</p><p>${esc(current.body)}</p><h4>See it in code</h4><pre class="lesson-code">${esc(current.code)}</pre><p><strong>Why it works:</strong> ${esc(current.explain)}</p><button type="button" class="button secondary-button" id="download-lesson-transcript">Download lesson transcript</button></section>
  <section class="lesson-flow-panel" data-flow-panel="2" ${step.step === 2 ? '' : 'hidden'}><p class="lesson-flow-kicker">Predict before you build</p><h3>What do you think?</h3><div class="lesson-practice knowledge"><fieldset class="lesson-quiz-options"><legend>${esc(current.question)}</legend>${current.options.map((option, i) => `<label class="lesson-quiz-option"><input type="radio" name="lesson-answer" value="${i}" ${step.predictionChoice === i ? 'checked' : ''}> ${esc(option)}</label>`).join('')}</fieldset><button class="button button-primary" id="check-prediction">Check my prediction</button><p class="feedback lesson-prediction-feedback" id="prediction-feedback" aria-live="polite">${step.predictionPassed ? `That’s right. ${esc(current.explain)}` : ''}</p><p class="practice-help">A wrong first guess is useful: read the hint, change your answer, and try again.</p></div></section>
  <section class="lesson-flow-panel" data-flow-panel="3" ${step.step === 3 ? '' : 'hidden'}><p class="lesson-flow-kicker">Build it yourself</p><h3>Try the mission task</h3><p>${esc(current.task)}</p>${compilerMarkup}<div class="lesson-actions"><button class="button secondary-button" id="show-hint">Show a hint${step.hintLevel ? ` (${step.hintLevel}/2)` : ''}</button><span class="practice-help" id="hint-feedback" aria-live="polite">${step.hintLevel ? esc(step.hintLevel === 1 ? current.hint : `Break the task into the smallest steps. Compare your names and structure with the example, then change one piece at a time. ${current.hint}`) : 'Hints are optional and become more specific one step at a time.'}</span></div><details class="tutor-box"><summary>Optional support: ask the tutor <span class="practice-help">(signed-in learners; code is text only)</span></summary><div id="tutor-messages" class="tutor-messages" aria-live="polite"></div><div class="tutor-input-row"><textarea id="tutor-question" aria-label="Ask a programming question" placeholder="Ask for a nudge or help understanding an error…"></textarea><button class="button button-primary" id="tutor-send">Ask</button></div><p id="tutor-status" class="feedback" aria-live="polite"></p><button class="plain-action" id="tutor-clear">Clear conversation</button></details><details class="lesson-solution"><summary>Only if you’re stuck: reveal a worked solution</summary><pre class="lesson-code">${esc(current.expected)}</pre><p>${esc(current.explain)}</p></details></section>
  <section class="lesson-flow-panel" data-flow-panel="4" ${step.step === 4 ? '' : 'hidden'}><p class="lesson-flow-kicker">Check your thinking</p><h3>Review the evidence</h3><div class="lesson-takeaway"><strong>Prediction</strong><p>${step.predictionPassed ? 'Correct—your answer matches the lesson check.' : step.predictionSubmitted ? 'Not correct yet. Return to Predict to try again; you can also review the explanation below.' : 'Not answered yet. Return to Predict and make a choice.'}</p><p>${esc(current.explain)}</p></div>${hasEditor ? `<div class="lesson-practice"><h4>Source-pattern check</h4><p>This optional check looks for the expected code pattern in your local editor. It does not execute your code or inspect output.</p><button type="button" class="button secondary-button" id="check-source">${step.codePassed ? '✓ Pattern found' : 'Check source pattern'}</button><p class="feedback" id="source-feedback" aria-live="polite">${step.codePassed ? 'Expected source pattern found. This is not a runtime test.' : ''}</p></div>` : ''}<p class="practice-help">You can continue after reviewing the evidence. To finish the lesson, answer the prediction correctly or pass the optional source-pattern check.</p><button type="button" class="button secondary-button" data-return-predict>Return to prediction</button></section>
  <section class="lesson-flow-panel" data-flow-panel="5" ${step.step === 5 ? '' : 'hidden'}><p class="lesson-flow-kicker">Debrief</p><h3>Carry this forward</h3><div class="lesson-takeaway"><strong>Remember</strong><p>${esc(current.summary)} ${course.language === 'GDScript' ? 'These examples assume Godot 4.x; scene setup may be required.' : ''}</p><p>When something goes wrong, check the first useful error, inspect the named line and its values, then change one thing at a time.</p></div><label class="note-label">Private note<textarea id="lesson-note" placeholder="Save a thought for next time…">${esc(state.notes[current.id] || '')}</textarea></label><div class="lesson-actions"><button class="button secondary-button" id="save-note">Save note</button><button class="button secondary-button" id="save-bookmark">${state.bookmarks.includes(current.id) ? '★ Saved' : '☆ Bookmark lesson'}</button><button class="button secondary-button" id="lesson-rating">♡ Helpful</button><button class="button secondary-button" id="lesson-report">Report an issue</button></div><div class="lesson-actions"><span class="practice-help">Was this lesson clear?</span><button class="button secondary-button clarity-rating" data-rating="clear">Yes</button><button class="button secondary-button clarity-rating" data-rating="unclear">Needs work</button><label class="practice-help">Confidence <select id="confidence-rating" aria-label="Confidence rating"><option value="">Skip</option><option value="1">1 · Not yet</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5 · Confident</option></select></label></div><p class="feedback" id="finish-feedback" aria-live="polite">${canFinish ? 'Lesson ready to complete.' : 'To complete, answer the prediction correctly or pass the optional source-pattern check.'}</p></section>
  <footer class="lesson-flow-footer"><button type="button" class="button secondary-button" id="flow-back" ${step.step === 0 ? 'disabled' : ''}>← Back</button><span class="practice-help">Step ${step.step + 1} of ${LESSON_FLOW_STEPS.length} · progress saves automatically</span>${step.step < 5 ? '<button type="button" class="button button-primary" id="flow-next">Next step →</button>' : `<button type="button" class="button button-primary" id="complete-lesson" ${canFinish ? '' : 'disabled'}>${lessonTab < course.lessons.length - 1 ? 'Complete & continue →' : 'Finish lesson'}</button>`}</footer></article></div>`;

  const hintButton = container.querySelector('#show-hint');
  const hintFeedback = container.querySelector('#hint-feedback');
  hintButton.textContent = step.hintLevel >= hintStages.length ? 'All hints revealed' : step.hintLevel ? `Show a hint (${step.hintLevel}/${hintStages.length})` : 'Show a hint';
  hintButton.disabled = step.hintLevel >= hintStages.length;
  hintFeedback.textContent = step.hintLevel ? hintStages[Math.min(step.hintLevel, hintStages.length) - 1] : 'Hints are optional and become more specific one step at a time.';

  container.querySelector('#download-lesson-transcript')?.addEventListener('click', () => {
    const transcript = [
      `${course.language} lesson: ${current.title}`, '', 'What you will learn', current.summary, current.body,
      '', 'Code example', current.code, '', 'Why it works', current.explain,
      '', 'Practice task', current.task, '', 'Knowledge check', current.question,
      ...current.options.map((option, index) => `${index === current.answer ? '(Answer) ' : ''}${option}`),
      '', 'Hint', current.hint
    ].join('\n');
    const url = URL.createObjectURL(new Blob([transcript], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${current.id}-lesson-transcript.txt`;
    link.click();
    URL.revokeObjectURL(url);
  });
  const sectionForStep = index => LESSON_FLOW_STEPS[index]?.analytics || 'overview';
  const showStep = (next, isForward = false) => {
    if (!Number.isInteger(next) || next < 0 || next > 5 || next > step.maxStep) return;
    if (isForward && step.step === 2 && !step.predictionSubmitted) {
      container.querySelector('#prediction-feedback').textContent = 'Make a prediction and check it before moving on.';
      return;
    }
    step.step = next;
    step.maxStep = Math.max(step.maxStep, next);
    container.querySelectorAll('[data-flow-panel]').forEach(panel => { panel.hidden = Number(panel.dataset.flowPanel) !== next; });
    container.querySelectorAll('[data-flow-step]').forEach(button => {
      const active = Number(button.dataset.flowStep) === next;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'step'); else button.setAttribute('aria-current', 'false');
      button.classList.toggle('done', Number(button.dataset.flowStep) < step.maxStep);
      button.querySelector('span').textContent = Number(button.dataset.flowStep) < step.maxStep ? '✓' : String(Number(button.dataset.flowStep) + 1);
      button.disabled = Number(button.dataset.flowStep) > step.maxStep;
    });
    container.querySelector('#flow-back').disabled = next === 0;
    container.querySelector('.lesson-flow-footer .practice-help').textContent = `Step ${next + 1} of ${LESSON_FLOW_STEPS.length} · progress saves automatically`;
    setLessonSection(current.id, sectionForStep(next));
    persist();
    if (next === 3) renderTutorMessages(current.id);
  };
  container.querySelector('#lesson-close').onclick = () => { trackLessonExit(current.id); pausedLessons.delete(current.id); closeDialog(document.querySelector('#lesson-dialog')); };
  container.querySelectorAll('[data-flow-step]').forEach(button => button.onclick = () => showStep(Number(button.dataset.flowStep)));
  container.querySelector('#flow-back').onclick = () => showStep(step.step - 1);
  container.querySelector('#flow-next')?.addEventListener('click', () => showStep(step.step + 1, true));
  container.querySelectorAll('[data-return-predict]').forEach(button => button.onclick = () => showStep(2));
  container.querySelectorAll('[data-tab]').forEach(button => button.onclick = () => {
    const nextTab = Number(button.dataset.tab);
    if (nextTab > lessonTab && !state.completed.includes(current.id)) return;
    if (nextTab === lessonTab) return;
    trackLessonExit(current.id, 'next');
    clearTimeout(inactivityTimer);
    lessonTab = nextTab;
    lessonTimers.set(course.lessons[nextTab].id, Date.now());
    pausedLessons.delete(course.lessons[nextTab].id);
    setLessonSection(course.lessons[nextTab].id, 'overview');
    renderLesson();
    resumeLessonAfterActivity();
  });

  const codeEditor = container.querySelector('#lesson-code-editor');
  codeEditor?.addEventListener('input', () => {
    activeEditorCode = codeEditor.value.slice(0, 20000);
    step.draft = activeEditorCode;
    persist();
  });
  container.querySelector('#run-python')?.addEventListener('click', () => {
    const result = window.LoopwisePythonRuntime.run(codeEditor?.value || '');
    const output = container.querySelector('#python-output');
    output.textContent = result.error ? `${result.output ? `${result.output}\\n` : ''}${result.error}` : (result.output || '(No output)');
    output.classList.toggle('has-error', Boolean(result.error));
    recordLearningEvent(current.id, 'code_run', { success: !result.error });
  });
  container.querySelector('#clear-python-output')?.addEventListener('click', () => {
    const output = container.querySelector('#python-output');
    output.textContent = '';
    output.classList.remove('has-error');
  });
  container.querySelector('#check-prediction').onclick = () => {
    const selected = container.querySelector('input[name="lesson-answer"]:checked');
    const feedback = container.querySelector('#prediction-feedback');
    if (!selected) { feedback.textContent = 'Choose an answer first.'; return; }
    const choice = Number(selected.value);
    const correct = choice === current.answer;
    step.predictionChoice = choice;
    step.predictionSubmitted = true;
    step.predictionPassed ||= correct;
    if (correct) passedLessons.add(current.id);
    recordLearningEvent(current.id, 'quiz_attempt', { correct });
    feedback.textContent = correct ? `That’s right. ${current.hint} ${current.explain}` : `Not quite. ${current.hint} Read the explanation, then try another choice.`;
    persist();
    if (step.step === 5) refreshFinishButton();
  };
  container.querySelector('#show-hint')?.addEventListener('click', () => {
    if (step.hintLevel >= hintStages.length) return;
    step.hintLevel = Math.min(hintStages.length, step.hintLevel + 1);
    const text = hintStages[step.hintLevel - 1];
    container.querySelector('#hint-feedback').textContent = text;
    const button = container.querySelector('#show-hint');
    button.textContent = step.hintLevel >= hintStages.length ? 'All hints revealed' : `Show a hint (${step.hintLevel}/${hintStages.length})`;
    button.disabled = step.hintLevel >= hintStages.length;
    recordLearningEvent(current.id, 'hint_used');
    persist();
  });
  container.querySelector('#check-source')?.addEventListener('click', () => {
    const code = (container.querySelector('#lesson-code-editor')?.value || '').trim();
    const passed = code.length > 0 && normalize(code).includes(normalize(current.expected));
    step.codePassed ||= passed;
    if (passed) passedLessons.add(current.id);
    container.querySelector('#source-feedback').textContent = passed
      ? 'Expected source pattern found. This checks source text only; it does not test program behavior or output.'
      : code ? 'Expected pattern not found in the submitted source text. Try a hint or inspect the worked example. Program behavior is not tested here.'
        : 'No source text received yet. Use the editor, then check again. This check does not verify runtime behavior.';
    recordLearningEvent(current.id, 'practice_check', { correct: passed });
    persist();
    refreshFinishButton();
  });
  function refreshFinishButton() {
    const allowed = state.completed.includes(current.id) || step.predictionPassed || step.codePassed || passedLessons.has(current.id);
    const button = container.querySelector('#complete-lesson');
    if (button) button.disabled = !allowed;
    const feedback = container.querySelector('#finish-feedback');
    if (feedback) feedback.textContent = allowed ? 'Lesson ready to complete.' : 'To complete, answer the prediction correctly or pass the optional source-pattern check.';
  }
  container.querySelector('#save-note')?.addEventListener('click', () => {
    state.notes[current.id] = container.querySelector('#lesson-note').value.slice(0, 2000);
    persist();
    container.querySelector('#lesson-save-status').textContent = 'Private note saved on this device.';
  });
  container.querySelector('#lesson-note')?.addEventListener('input', event => {
    state.notes[current.id] = event.target.value.slice(0, 2000);
    persist();
    container.querySelector('#lesson-save-status').textContent = 'Note saved automatically on this device.';
  });
  container.querySelector('#save-bookmark')?.addEventListener('click', event => {
    state.bookmarks = state.bookmarks.includes(current.id) ? state.bookmarks.filter(id => id !== current.id) : [...state.bookmarks, current.id];
    event.currentTarget.textContent = state.bookmarks.includes(current.id) ? '★ Saved' : '☆ Bookmark lesson';
    persist();
  });
  container.querySelector('#lesson-rating')?.addEventListener('click', () => sendLessonFeedback(current.id, 'helpful'));
  container.querySelectorAll('.clarity-rating').forEach(button => button.onclick = () => { recordLearningEvent(current.id, 'clarity_rating', { rating: button.dataset.rating }); toast('Thanks for sharing'); });
  container.querySelector('#confidence-rating')?.addEventListener('change', event => { if (event.target.value) recordLearningEvent(current.id, 'confidence_rating', { rating: Number(event.target.value) }); });
  container.querySelector('#lesson-report')?.addEventListener('click', () => {
    const comment = prompt('What should we review about this lesson? Avoid including personal information.') || '';
    if (comment.trim()) sendLessonFeedback(current.id, 'not_helpful', true, comment.trim());
    else if (comment === '') toast('No report sent');
  });
  container.querySelector('#tutor-send')?.addEventListener('click', () => askTutor(current, course));
  container.querySelector('#tutor-question')?.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); askTutor(current, course); }
  });
  container.querySelector('#tutor-clear')?.addEventListener('click', () => {
    state.tutorHistory[current.id] = [];
    persist();
    renderTutorMessages(current.id);
    container.querySelector('#tutor-status').textContent = 'Conversation cleared.';
  });
  if (step.step === 3) renderTutorMessages(current.id);
  container.querySelector('#complete-lesson')?.addEventListener('click', () => {
    if (!(state.completed.includes(current.id) || step.predictionPassed || step.codePassed || passedLessons.has(current.id))) return;
    trackLessonExit(current.id, 'next');
    clearTimeout(inactivityTimer);
    complete(current.id, true);
    if (lessonTab < course.lessons.length - 1) {
      lessonTab++;
      const nextLesson = course.lessons[lessonTab];
      lessonTimers.set(nextLesson.id, Date.now());
      pausedLessons.delete(nextLesson.id);
      setLessonSection(nextLesson.id, 'overview');
      recordLearningEvent(nextLesson.id, 'next_step');
      renderLesson();
      resumeLessonAfterActivity();
    } else closeDialog(document.querySelector('#lesson-dialog'));
  });
}

function renderTutorMessages(id) {
   const target = document.querySelector('#tutor-messages');
   if (!target) return;
   const history = state.tutorHistory[id] || [];
   target.innerHTML = history.map(m => `<div class="tutor-message ${m.role === 'user' ? 'learner' : ''}"><strong>${m.role === 'user' ? 'You' : 'Tutor'}</strong><br>${esc(m.content)}${m.role === 'assistant' ? `<div class="tutor-rating" aria-label="Rate this tutor answer"><button type="button" class="text-link tutor-answer-rating" data-rating="helpful" aria-pressed="${state.tutorRatings?.[id] === 'helpful'}">Helpful</button><button type="button" class="text-link tutor-answer-rating" data-rating="not_helpful" aria-pressed="${state.tutorRatings?.[id] === 'not_helpful'}">Needs work</button></div>` : ''}</div>`).join('') || '<p class="practice-help">Ask for a simpler explanation, a hint, or help understanding an error. The tutor does not run code.</p>';
   target.querySelectorAll('.tutor-answer-rating').forEach(button => button.addEventListener('click', () => {
     state.tutorRatings ||= {};
     state.tutorRatings[id] = button.dataset.rating;
     persist();
     renderTutorMessages(id);
     const status = document.querySelector('#tutor-status');
     if (status) status.textContent = 'Thanks. Your rating is saved on this device.';
   }));
   target.scrollTop = target.scrollHeight;
}
async function askTutor(lesson, course) {
  const input = document.querySelector('#tutor-question'), status = document.querySelector('#tutor-status'), send = document.querySelector('#tutor-send');
  const question = input?.value.trim();
  if (!question) { status.textContent = 'Write a question first.'; return; }
  if (!supabase || !session) { status.textContent = 'Sign in and deploy the loopwise Edge Function with GROQ_API_KEY to use the AI tutor. Your question is not sent.'; return; }
  const history = state.tutorHistory[lesson.id] || [];
     status.textContent = 'Thinking…';
   send.disabled = true;
   input.disabled = true;
   try {
     const learnerCode = document.querySelector('#lesson-code-editor')?.value || state.lessonFlow?.[lesson.id]?.draft || '';
     const result = await callFunction('loopwise', { action:'tutor-chat', question, lesson:`${course.language}: ${lesson.title}. ${lesson.summary}`, code:learnerCode, history });
    history.push({role:'user', content:question}, {role:'assistant', content:`${result.answer}\n\n${result.source || 'AI tutor; code was not executed.'}`});
    state.tutorHistory[lesson.id] = history.slice(-12);
    persist();
    input.value = '';
    renderTutorMessages(lesson.id);
    status.textContent = 'Response ready. Check important details against the lesson.';
  } catch (e) {
    status.textContent = e.message || 'The tutor is unavailable right now. Your code was not run.';
     } finally { send.disabled = false; input.disabled = false; }
}
async function sendLessonFeedback(id, rating, report = false, comment = '') {
  state.ratings[id] = rating;
  persist();
  if (supabase && session) {
    try {
      await callFunction('loopwise', {action:'record-feedback', lesson_id:id, rating, report, comment});
      toast(report ? 'Report sent to the lesson review queue' : 'Thanks — feedback saved');
    } catch {
      toast('Feedback saved on this device; server sync is unavailable');
    }
  } else toast('Feedback saved on this device. Sign in to send it to the team.');
}

function normalize(x) {
  return core.normalizeSource(x);
}

function unlockLessonContinue(id) {
  passedLessons.add(id);
  const button = document.querySelector('#complete-lesson');
  if (button && activeLesson?.course.lessons[lessonTab]?.id === id) button.disabled = false;
}

  function complete(id, award) {
   let changed = false;
   if (!state.completed.includes(id)) {
     recordLearningEvent(id, 'lesson_complete');
     state.completed.push(id);
     state.reviews ||= {};
     state.reviews[id] ||= {
       dueAt: new Date(Date.now() + 86_400_000).toISOString(),
       interval: 1,
       repetitions: 0,
       ease: 2.5,
       updatedAt: new Date().toISOString()
     };
     reviewsNeedSync = true;

         recordActiveDay();
     changed = true;
  }
  if (award && !state.xpAwarded?.includes(id)) {
    state.xp = (state.xp || 0) + 20;
    state.xpAwarded = [...(state.xpAwarded || []), id];
    changed = true;
  }
  if (changed) {
    persist();
    renderDashboard();
    renderCourses();
    renderSignalbound();
    if (session) syncProgress().catch(() => {});
    toast('Progress saved on this device' + (session ? ' and synced' : ''), session ? '' : 'Sync progress', session ? null : openAccountDialog);
  }
}

 function openLesson(lesson) {
   if (!lesson) return;
   recordActiveDay();
   persist();
   const result = findLesson(lesson.id);
       recordLearningEvent(lesson.id, state.completed.includes(lesson.id) ? 'lesson_revisit' : 'lesson_open');
    lessonTimers.set(lesson.id, Date.now());
    pausedLessons.delete(lesson.id);
    lessonSections.delete(lesson.id);
    setLessonSection(lesson.id, 'overview');

  activeLesson = {
    course: result.course,
    lesson
  };
            lessonTab = result.course.lessons.indexOf(lesson);
        renderLesson();
    showDialog(document.querySelector('#lesson-dialog'));
    resumeLessonAfterActivity()

}

let toastTimeout;
function toast(message, actionLabel = '', action = null) {
  const t = document.querySelector('#toast');
  t.replaceChildren(document.createTextNode(message));
  if (actionLabel && typeof action === 'function') {
    const button = document.createElement('button');
    button.className = 'toast-action';
    button.type = 'button';
    button.textContent = actionLabel;
    button.addEventListener('click', action, { once: true });
    t.append(button);
  }
  t.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => t.classList.remove('show'), actionLabel ? 7000 : 2400);
}
const dialogOpeners = new WeakMap();
function showDialog(dialog) {
  if (!dialog) return;
  dialogOpeners.set(dialog, document.activeElement);
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
  dialog.querySelector('[autofocus], button, input, select, textarea')?.focus();
  dialog.addEventListener('close', () => {
    const opener = dialogOpeners.get(dialog);
    if (opener instanceof HTMLElement && document.contains(opener)) opener.focus();
  }, { once: true });
}
function closeDialog(dialog) {
  if (!dialog) return;
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}
 async function callFunction(name, body) {
   if (!supabase || !session) throw Error('Sign in and configure Supabase to use this service.');
   const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
   if (sessionError) throw sessionError;
   let currentSession = sessionData.session;
   if (!currentSession) throw Error('Your session expired. Please sign in again.');

   const invoke = accessToken => supabase.functions.invoke(name, {
     body,
     headers: { Authorization: `Bearer ${accessToken}` }
   });
   let result = await invoke(currentSession.access_token);
   if (result.error && (result.error.context?.status === 401 || result.error.status === 401)) {
     const { data, error } = await supabase.auth.refreshSession({ refresh_token: currentSession.refresh_token });
     if (error || !data.session) throw Error('Your sign-in session expired. Please sign in again.');
     currentSession = data.session;
     session = currentSession;
     result = await invoke(currentSession.access_token);
   }
   if (result.error) {
     if (result.error.context?.status === 401 || result.error.status === 401) {
       throw Error('The service still rejected your sign-in after refreshing it. Please sign out and sign in again.');
     }
     throw result.error;
   }
   return result.data;
 }
async function syncProgress() {
  if (!supabase || !session) return;
  if (syncRunning) {
    syncAgain = true;
    return;
  }
  syncRunning = true;
  const userId = session.user.id;
  try {
    // Merge before writing so progress from another device is not casually overwritten.
    const { data: remote, error: readError } = await supabase.from('learner_progress')
      .select('completed_lesson_ids,xp,bookmarked_ids').eq('user_id', userId).maybeSingle();
    if (readError) throw readError;
    if (!session || session.user.id !== userId) return;
    const knownLessons = new Set(courses.flatMap(course => course.lessons.map(lesson => lesson.id)));
    const knownBookmarks = new Set([...courses.map(course => course.id), ...knownLessons]);
    const completed = [...new Set([...(state.completed || []), ...(Array.isArray(remote?.completed_lesson_ids) ? remote.completed_lesson_ids : [])])].filter(id => knownLessons.has(id));
    const bookmarks = [...new Set([...(state.bookmarks || []), ...(Array.isArray(remote?.bookmarked_ids) ? remote.bookmarked_ids : [])])].filter(id => knownBookmarks.has(id));
    const xp = Math.max(Number(state.xp) || 0, Number(remote?.xp) || 0);
    const { error: writeError } = await supabase.from('learner_progress').upsert({
      user_id: userId,
      completed_lesson_ids: completed,
      xp,
      bookmarked_ids: bookmarks,
      updated_at: new Date().toISOString()
    }, { onConflict: 'user_id' });
    if (writeError) throw writeError;
    if (!session || session.user.id !== userId) return;
    state.completed = completed;
    state.bookmarks = bookmarks;
    state.xp = xp;
    try { localStorage.setItem(stateStorageKey(userId), JSON.stringify(state)); }
    catch (error) { console.warn('Could not cache synced progress:', error); }
    setSyncStatus('Progress synced to your account.');
    renderDashboard();
    renderCourses();
  } finally {
    syncRunning = false;
    if (syncAgain) {
      syncAgain = false;
      queueProgressSync();
    }
  }
}
async function mergeRemoteProgress(user) {
  const { data, error } = await supabase.from('learner_progress')
    .select('completed_lesson_ids,xp,bookmarked_ids').eq('user_id', user.id).maybeSingle();
  if (error) throw error;
  if (session && session.user.id !== user.id) return;
  if (data) {
    state.completed = [...new Set([...(state.completed || []), ...(data.completed_lesson_ids || [])])];
    state.xp = Math.max(Number(state.xp) || 0, Number(data.xp) || 0);
    state.bookmarks = [...new Set([...(state.bookmarks || []), ...(data.bookmarked_ids || [])])];
    localStorage.setItem(stateStorageKey(user.id), JSON.stringify(state));
  }
  try {
    await syncSpacedReviews();
  } catch (error) {
    console.warn('Review schedules remain saved on this device:', error.message);
  }
  await syncProgress();
}

async function syncSpacedReviews() {
  if (!supabase || !session) return;
  if (reviewSyncRunning) {
    reviewSyncAgain = true;
    return;
  }
  reviewSyncRunning = true;
  const userId = session.user.id;
  try {
    const { data: remote, error: readError } = await supabase.from('spaced_reviews')
      .select('lesson_id,interval_days,repetitions,ease,due_at,updated_at')
      .eq('user_id', userId);
    if (readError) throw readError;
    if (!session || session.user.id !== userId) return;
    state.reviews ||= {};
    for (const row of remote || []) {
      const local = state.reviews[row.lesson_id];
      const remoteUpdated = Date.parse(row.updated_at);
      if (!local || (Number.isFinite(remoteUpdated) && remoteUpdated > Date.parse(local.updatedAt || 0))) {
        state.reviews[row.lesson_id] = {
          interval: Math.max(1, Math.min(365, Number(row.interval_days) || 1)),
          repetitions: Math.max(0, Number(row.repetitions) || 0),
          ease: Math.max(1.3, Math.min(3.5, Number(row.ease) || 2.5)),
          dueAt: new Date(row.due_at).toISOString(),
          updatedAt: new Date(row.updated_at).toISOString()
        };
      }
    }
    const rows = Object.entries(state.reviews).map(([lesson_id, review]) => ({
      user_id: userId,
      lesson_id,
      interval_days: review.interval,
      repetitions: review.repetitions,
      ease: review.ease,
      due_at: review.dueAt,
      updated_at: review.updatedAt
    }));
    if (rows.length) {
      const { error: writeError } = await supabase.from('spaced_reviews').upsert(rows, { onConflict: 'user_id,lesson_id' });
      if (writeError) throw writeError;
    }
    if (!session || session.user.id !== userId) return;
    localStorage.setItem(stateStorageKey(userId), JSON.stringify(state));
    reviewsNeedSync = false;
  } finally {
    reviewSyncRunning = false;
    if (reviewSyncAgain) {
      reviewSyncAgain = false;
      queueReviewsSync();
    }
  }
}

function renderAuth() {
  const displayName = session ? (session.user.user_metadata?.display_name || session.user.email.split('@')[0]) : 'Guest learner';
  document.querySelector('#account-label').textContent = displayName;
  document.querySelector('.avatar').textContent = session ? session.user.email[0].toUpperCase() : 'L';
  document.querySelector('#header-signin').classList.toggle('hidden', !!session);
  document.querySelector('.account-menu-wrap').classList.toggle('hidden', !session);
  document.querySelector('#home-sync-copy').textContent = session
    ? `Signed in as ${displayName}. Your progress syncs across devices.`
    : 'Your progress is saved in this browser. Sign in to sync across devices.';
  document.querySelector('#home-sync-action').textContent = session ? 'Account settings →' : 'Sync progress →';
  const popoverStatus = document.querySelector('#account-popover-status');
  if (popoverStatus) popoverStatus.textContent = session ? 'Signed in. Your learning progress syncs with your account.' : 'Progress is saved in this browser. Sign in to sync across devices.';
  document.querySelector('#signout-button').classList.toggle('hidden', !session);
  document.querySelector('#auth-email').value = session?.user.email || '';
  document.querySelector('#auth-password').closest('label').classList.toggle('hidden', !!session);
  document.querySelector('.auth-tabs').classList.toggle('hidden', !!session);
  document.querySelector('#auth-submit').classList.toggle('hidden', !!session);
  document.querySelector('#reset-password').classList.toggle('hidden', !!session);
     document.querySelector('#auth-title').textContent = session ? 'Your account' : 'Welcome back';
   document.querySelector('#delete-account')?.classList.toggle('hidden', !session);
   document.querySelector('#delete-account-confirm')?.closest('label')?.classList.toggle('hidden', !session);
   document.querySelector('#delete-account-confirm').value = '';
   document.querySelector('#delete-account-status').textContent = '';
  document.querySelector('#auth-message').textContent = session ? 'You’re signed in.' : '';
  if (!session) setSyncStatus(supabase ? 'Sign in to sync lesson progress across devices.' : 'Account sync needs Supabase configuration.');
  document.querySelector('#name-field').classList.toggle('hidden', authMode !== 'signup' || !!session)
}

function setAuthMode(mode) {
  authMode = mode;
  document.querySelectorAll('.auth-tab').forEach(b => b.classList.toggle('active', b.dataset.auth === mode));
  document.querySelector('#auth-submit').textContent = mode === 'signup' ? 'Create account' : 'Sign in';
  document.querySelector('#auth-title').textContent = mode === 'signup' ? 'Start learning with us' : 'Welcome back';
  document.querySelector('#name-field').classList.toggle('hidden', mode !== 'signup')
}
async function initAuth() {
     if (!config.supabaseUrl || !config.supabaseAnonKey) {
     document.querySelector('#account-button').title = 'Account sync needs Supabase setup';
     document.querySelector('#account-gate-status').textContent = 'Account services are not configured yet. Please try again later.';
     window.dispatchEvent(new CustomEvent('loopwise:projects-auth', { detail: { client: null, session: null } }));
     return
   }
  try {
    const createClient = await SUPABASE_CLIENT_PROMISE;
    if (typeof createClient !== 'function') throw new Error('Account services could not load.');
    supabase = createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
    const {
      data
    } = await supabase.auth.getSession();
    switchStateForSession(data.session);
    if (session) await mergeRemoteProgress(session.user);
    renderAuth();
    supabase.auth.onAuthStateChange((_event, newSession) => {
      switchStateForSession(newSession);
      renderAuth();
      if (!session) {
        setSyncStatus('Sign in to sync lesson progress.');
        return;
      }
      // Do Supabase work after the auth callback returns to avoid locking the auth session.
      const user = session.user;
      setTimeout(() => mergeRemoteProgress(user).then(() => {
        renderDashboard();
        renderCourses();
      }).catch(error => {
        console.warn('Could not merge saved progress:', error.message);
        setSyncStatus('Signed in, but progress could not sync. Check your connection and database setup.', true);
      }), 0);
    });
  } catch (e) {
    console.error('Supabase initialization unavailable', e);
    document.querySelector('#account-button').title = 'Account service could not initialize';
    document.querySelector('#account-gate-status').textContent = 'Account services could not connect. Check your connection and try again.';
  }
}
document.querySelectorAll('.filter-chip').forEach(b => b.onclick = () => {
  activeFilter = b.dataset.filter;
  document.querySelectorAll('.filter-chip').forEach(x => x.classList.toggle('selected', x === b));
  renderCourses()
});
document.querySelector('#course-search').addEventListener('input', renderCourses);
document.querySelector('#topic-filter').addEventListener('change', e => { activeTopic = e.target.value; renderCourses(); });
document.querySelector('#course-sort')?.addEventListener('change', renderCourses);
document.querySelector('#glossary-search').addEventListener('input', e => renderGlossary(e.target.value));

document.querySelector('#new-question').onclick = () => {
  state.questionDate = '';
  state.questionDone = false;
  persist();
  chooseQuestion(true);
};
document.querySelector('#continue-button').onclick = () => {
   const course = getContinueCourse();
   if (course) openLesson(getNextLesson(course));
};
const mainNavigation = document.querySelector('#main-navigation');
const mobileMenuButton = document.querySelector('#mobile-menu');
function setMobileNavigation(open) {
  mainNavigation.classList.toggle('open', open);
  mobileMenuButton.setAttribute('aria-expanded', String(open));
  mobileMenuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  mobileMenuButton.textContent = open ? '×' : '☰';
}
document.querySelectorAll('[data-view]').forEach(a => a.addEventListener('click', () => {
  document.querySelectorAll('.nav-link').forEach(n => n.classList.toggle('active', n === a));
  setMobileNavigation(false);
}));
mobileMenuButton.addEventListener('click', () => {
  setMobileNavigation(mobileMenuButton.getAttribute('aria-expanded') !== 'true');
});
mainNavigation.querySelectorAll('.nav-link').forEach(link => link.addEventListener('click', () => setMobileNavigation(false)));
document.addEventListener('pointerdown', event => {
  if (mobileMenuButton.getAttribute('aria-expanded') === 'true' && !mainNavigation.contains(event.target) && !mobileMenuButton.contains(event.target)) {
    setMobileNavigation(false);
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mobileMenuButton.getAttribute('aria-expanded') === 'true') {
    setMobileNavigation(false);
    mobileMenuButton.focus();
  }
});
   const textSize = document.querySelector('#text-size');
  const contrastButton = document.querySelector('#high-contrast');
    function applyAccessibilityPreferences() {
     document.body.classList.add('dark');
     document.body.classList.toggle('accessibility-large', localStorage.getItem('loopwise.text-size') === 'large');
    const contrast = localStorage.getItem('loopwise.high-contrast') === 'true';
    document.body.classList.toggle('high-contrast', contrast);
    contrastButton.setAttribute('aria-pressed', String(contrast));
    contrastButton.textContent = `High contrast: ${contrast ? 'on' : 'off'}`;
    textSize.value = localStorage.getItem('loopwise.text-size') === 'large' ? 'large' : 'normal';
  }
  textSize.addEventListener('change', () => { localStorage.setItem('loopwise.text-size', textSize.value); applyAccessibilityPreferences(); });
  contrastButton.addEventListener('click', () => { localStorage.setItem('loopwise.high-contrast', String(localStorage.getItem('loopwise.high-contrast') !== 'true')); applyAccessibilityPreferences(); });
  applyAccessibilityPreferences();

const accountButton = document.querySelector('#account-button');
const accountPopover = document.querySelector('#account-popover');
function closeAccountPopover() {
  accountPopover.classList.add('hidden');
  accountButton.setAttribute('aria-expanded', 'false');
}
accountButton.addEventListener('click', event => {
  event.stopPropagation();
  const open = accountPopover.classList.contains('hidden');
  accountPopover.classList.toggle('hidden', !open);
  accountButton.setAttribute('aria-expanded', String(open));
});
function openAccountDialog() {
  closeAccountPopover();
  renderAuth();
  showDialog(document.querySelector('#account-dialog'));
  window.TurnstileCaptcha?.mount(document.querySelector('#auth-captcha')).catch(error => {
    document.querySelector('#auth-message').textContent = error.message;
  });
}
document.querySelector('#open-account').addEventListener('click', openAccountDialog);
document.querySelector('#header-signin').addEventListener('click', openAccountDialog);
document.querySelector('#home-sync-action').addEventListener('click', openAccountDialog);
document.addEventListener('click', event => {
  if (!event.target.closest('.account-menu-wrap')) closeAccountPopover();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeAccountPopover();
});
document.querySelectorAll('.auth-tab').forEach(b => b.onclick = () => setAuthMode(b.dataset.auth));
document.querySelector('#auth-form').addEventListener('submit', async e => {
  e.preventDefault();
  const msg = document.querySelector('#auth-message');
  if (!supabase) {
    msg.textContent = 'Account services are unavailable until Supabase is configured. Learning requires an account.';
    return
  }
  const email = document.querySelector('#auth-email').value.trim();
  const password = document.querySelector('#auth-password').value;
  if (password.length < 8) {
    msg.textContent = 'Use a password with at least 8 characters.';
    return
  }
     msg.textContent = 'Please wait…';
   const captchaContainer = document.querySelector('#auth-captcha');
   try {
     const captchaToken = await window.TurnstileCaptcha?.getToken(captchaContainer) ?? null;
     if (authMode === 'signup') {
      const display_name = document.querySelector('#auth-name').value.trim().slice(0, 50);
      const {
        data,
        error
      } = await supabase.auth.signUp({
        email,
        password,
                 options: {
           data: {
             display_name
           },
           ...(captchaToken ? { captchaToken } : {})
         }
       });
      if (error) throw error;
      if (!data.session) {
        msg.textContent = 'Your account was created. Check your inbox to verify your email, then return here and sign in to sync progress.';
        return
      }
      switchStateForSession(data.session);
      await mergeRemoteProgress(session.user);
      msg.textContent = 'Account created. Your lesson progress is syncing.'
    } else {
      const {
        data,
        error
             } = await supabase.auth.signInWithPassword({
         email,
         password,
         options: captchaToken ? { captchaToken } : undefined
       });
      if (error) throw error;
      switchStateForSession(data.session);
      await mergeRemoteProgress(session.user);
      msg.textContent = 'Signed in. Your lesson progress is synced.'
    }
    renderAuth();
    renderDashboard();
    renderCourses()
      } catch (err) {
    msg.textContent = authError(err.message);
         if (session) setSyncStatus('Signed in, but progress could not sync. Check your connection and database setup.', true);
   } finally {
     window.TurnstileCaptcha?.reset(captchaContainer);
   }
 });
document.querySelector('#reset-password').onclick = async () => {
  const email = document.querySelector('#auth-email').value.trim();
  const msg = document.querySelector('#auth-message');
  if (!supabase) {
    msg.textContent = 'Password reset needs Supabase configuration.';
    return
  }
  if (!email) {
    msg.textContent = 'Enter your email address first.';
    return
  }
     const captchaContainer = document.querySelector('#auth-captcha');
   try {
     const captchaToken = await window.TurnstileCaptcha?.getToken(captchaContainer) ?? null;
     const {
       error
     } = await supabase.auth.resetPasswordForEmail(email, {
       redirectTo: location.origin,
       ...(captchaToken ? { captchaToken } : {})
     });
     if (error) throw error;
     msg.textContent = 'If an account exists for that address, a reset email is on its way.'
   } catch (e) {
     msg.textContent = authError(e.message)
   } finally {
     window.TurnstileCaptcha?.reset(captchaContainer);
   }
 };
  document.querySelector('#signout-button').onclick = async () => {
  const button = document.querySelector('#signout-button');
  button.disabled = true;
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    switchStateForSession(null);
    renderAuth();
    closeDialog(document.querySelector('#account-dialog'));
    toast('Signed out');
  } catch {
    document.querySelector('#auth-message').textContent = 'We could not sign you out. Check your connection and try again.';
  } finally {
    button.disabled = false;
  }
};

function authError(text = '') {
  if (/invalid login credentials/i.test(text)) return 'Email or password was not recognized. Check them and try again.';
  if (/already registered/i.test(text)) return 'That email already has an account. Try signing in instead.';
  if (/email not confirmed/i.test(text)) return 'Verify your email using the link in your inbox, then sign in.';
  if (/password/i.test(text)) return 'Please check your password and try again.';
  if (/email/i.test(text)) return 'Check that your email address is valid and try again.';
  return 'We could not complete that request. Check your connection and try again.'
}
window.addEventListener('keydown', e => {
  if (e.key === '/' && !document.querySelector('.home-dashboard')?.hidden && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
    e.preventDefault();
    document.querySelector('#course-search').focus()
  }
});
function bootLearnerInterface() {
  if (!validateCourses().valid) console.error('Course content validation failed', validateCourses().issues);
  renderCourses();
  renderDashboard();
  renderSignalbound();
  setInterval(updateSignalboundCountdown, 1000);
  renderReference();
  chooseQuestion();
  renderAuth();
  initAuth();
  document.querySelector('#onboarding-start').onclick = () => {
    const language = document.querySelector('#onboarding-language').value;
    state.profile = {...state.profile, preferredLanguage:language, firstGoal:document.querySelector('#onboarding-goal').value};
    state.onboardingDone = true;
    persist();
    closeDialog(document.querySelector('#onboarding-dialog'));
    const chip = [...document.querySelectorAll('.filter-chip')].find(b => b.dataset.filter === language);
    chip?.click();
    document.querySelector('#learn').scrollIntoView({behavior:'smooth'});
  };
     document.querySelector('#export-progress').addEventListener('click', () => {
      const exportData = {
        exportedAt: new Date().toISOString(),
        account: session?.user?.email || 'guest',
        progress: state,
        lessonCatalog: courses.map(course => ({ language: course.language, lessons: course.lessons.map(lesson => ({ id: lesson.id, title: lesson.title })) }))
      };
      const url = URL.createObjectURL(new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `loopwise-learning-data-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      document.querySelector('#export-status').textContent = 'Your private learning data backup has been downloaded.';
    });
    document.querySelector('#delete-account-confirm').addEventListener('input', event => {
      document.querySelector('#delete-account').disabled = event.target.value !== 'DELETE';
    });
    document.querySelector('#delete-account').addEventListener('click', async () => {
      const status = document.querySelector('#delete-account-status');
      const button = document.querySelector('#delete-account');
      if (!session || document.querySelector('#delete-account-confirm').value !== 'DELETE') return;
      if (!confirm('Permanently delete your account and associated server data? This cannot be undone.')) return;
      button.disabled = true;
      status.textContent = 'Deleting your account…';
      try {
        await callFunction('loopwise', { action: 'delete-account' });
        const userId = session.user.id;
        localStorage.removeItem(`${STORAGE}.user.${userId}`);
        for (const key of Object.keys(localStorage)) if (key.startsWith(`loopwise.project.draft.${userId}.`)) localStorage.removeItem(key);
        await supabase.auth.signOut();
        switchStateForSession(null);
        renderAuth();
        renderDashboard();
        status.textContent = 'Account and server data deleted. Previously saved browser-only progress was left unchanged.';
      } catch (error) {
        status.textContent = error.message || 'Account deletion failed. Contact support before retrying.';
        button.disabled = false;
      }
    });
    document.querySelector('#analytics-enable').onclick = () => setAnalyticsConsent(true);
   document.querySelector('#analytics-disable').onclick = () => setAnalyticsConsent(false);
   document.querySelector('#analytics-status').textContent = state.analyticsConsent ? (session ? 'Improvement data is on.' : 'Collection is on; signals stay on this device until you sign in.') : 'Optional collection is off.';
       document.querySelector('#lesson-dialog').addEventListener('close', () => {
      clearTimeout(inactivityTimer);
      if (activeLesson) {
        const id = activeLesson.course.lessons[lessonTab]?.id;
        trackLessonExit(id);
        pausedLessons.delete(id);
      }
    });
    document.addEventListener('visibilitychange', () => {
      const current = activeLesson?.course.lessons[lessonTab];
      if (!current || !document.querySelector('#lesson-dialog')?.open) return;
      if (document.hidden) {
        clearTimeout(inactivityTimer);
        trackLessonExit(current.id, 'hidden');
      } else if (!pausedLessons.has(current.id)) {
        lessonTimers.set(current.id, Date.now());
        resumeLessonAfterActivity();
      }
    });
    ['pointerdown', 'keydown', 'scroll', 'input'].forEach(type => document.addEventListener(type, () => {
      if (activeLesson && document.querySelector('#lesson-dialog')?.open) resumeLessonAfterActivity();
    }, { passive: true }));
        document.querySelector('#onboarding-skip').onclick = () => {

    state.onboardingDone = true;
    persist();
    closeDialog(document.querySelector('#onboarding-dialog'));
  };
}

try {
  bootLearnerInterface();
  window.LOOPWISE_APP_READY = true;
} catch (error) {
  window.LOOPWISE_BOOT_ERROR = error && error.message ? error.message : 'The learner interface could not start.';
  console.error('Signalbound startup failed:', error);
}
})();
