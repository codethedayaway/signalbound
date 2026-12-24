(function exposeLoopwiseCore(root) {
  'use strict';

  const STATE_SCHEMA_VERSION = 3;
  const EVENT_TYPES = new Set([
    'section_milestone', 'lesson_exit', 'lesson_pause', 'lesson_resume',
    'lesson_revisit', 'next_step', 'lesson_open', 'hint_used', 'practice_check',
    'quiz_attempt', 'lesson_complete', 'clarity_rating', 'confidence_rating'
  ]);
  const SECTIONS = new Set(['overview', 'practice', 'quiz', 'reflection']);
  const EXIT_REASONS = new Set(['close', 'next', 'hidden', 'idle']);
  const DURATION_BUCKETS = new Set(['<1m', '1-2m', '3-5m', '6-10m', '10m+']);
  const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

  function defaultState() {
    return {
      schemaVersion: STATE_SCHEMA_VERSION,
      completed: [], bookmarks: [], notes: {}, lessonFlow: {}, xp: 0, xpAwarded: [],
      questionDate: '', questionDone: false, dailyRewardDate: '', lastActiveDate: '', activeDates: [], theme: 'system',
      profile: {}, ratings: {}, tutorRatings: {}, onboardingDone: false, tutorHistory: {},
      analyticsConsent: false, analyticsEvents: [], analyticsAttemptCounts: {}, reviews: {},
      game: { data: 0, discovered: [], activeExpedition: null, reviewIntel: [] }
    };
  }

  function validDate(value) {
    if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  }

  function sanitizeState(saved, knownLessons = [], knownBookmarks = []) {
    const clean = defaultState();
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return clean;
    const savedVersion = saved.schemaVersion == null ? 0 : Number(saved.schemaVersion);
    if (!Number.isInteger(savedVersion) || savedVersion < 0 || savedVersion > STATE_SCHEMA_VERSION) return clean;

    const lessons = new Set(knownLessons);
    const bookmarks = new Set(knownBookmarks);
    const uniqueKnown = (value, allowed) => Array.isArray(value)
      ? [...new Set(value.filter(item => typeof item === 'string' && allowed.has(item)))].slice(0, 1000)
      : [];
    clean.completed = uniqueKnown(saved.completed, lessons);
    clean.bookmarks = uniqueKnown(saved.bookmarks, bookmarks);
    clean.xpAwarded = uniqueKnown(saved.xpAwarded, lessons);
    if (saved.reviews && typeof saved.reviews === 'object' && !Array.isArray(saved.reviews)) {
      for (const [id, review] of Object.entries(saved.reviews)) {
        if (!lessons.has(id) || !review || typeof review !== 'object' || Array.isArray(review)) continue;
        if (typeof review.dueAt !== 'string' || !Number.isFinite(Date.parse(review.dueAt))) continue;
        clean.reviews[id] = {
          dueAt: new Date(review.dueAt).toISOString(),
          interval: Number.isInteger(review.interval) ? Math.max(1, Math.min(365, review.interval)) : 1,
          repetitions: Number.isInteger(review.repetitions) ? Math.max(0, Math.min(10000, review.repetitions)) : 0,
          ease: Number.isFinite(review.ease) ? Math.max(1.3, Math.min(3.5, review.ease)) : 2.5,
          updatedAt: typeof review.updatedAt === 'string' && Number.isFinite(Date.parse(review.updatedAt))
            ? new Date(review.updatedAt).toISOString()
            : new Date(0).toISOString()
        };
      }
    }
    if (saved.notes && typeof saved.notes === 'object' && !Array.isArray(saved.notes)) {
      for (const [id, note] of Object.entries(saved.notes)) {
        if (lessons.has(id) && typeof note === 'string') clean.notes[id] = note.slice(0, 2000);
      }
    }
    if (saved.lessonFlow && typeof saved.lessonFlow === 'object' && !Array.isArray(saved.lessonFlow)) {
      for (const [id, progress] of Object.entries(saved.lessonFlow)) {
        if (!lessons.has(id) || !progress || typeof progress !== 'object' || Array.isArray(progress)) continue;
        clean.lessonFlow[id] = {
          step: Number.isInteger(progress.step) ? Math.max(0, Math.min(5, progress.step)) : 0,
          maxStep: Number.isInteger(progress.maxStep) ? Math.max(0, Math.min(5, progress.maxStep)) : 0,
          predictionChoice: Number.isInteger(progress.predictionChoice) ? Math.max(0, Math.min(10, progress.predictionChoice)) : -1,
          predictionSubmitted: progress.predictionSubmitted === true,
          predictionPassed: progress.predictionPassed === true,
          codePassed: progress.codePassed === true,
          hintLevel: Number.isInteger(progress.hintLevel) ? Math.max(0, Math.min(2, progress.hintLevel)) : 0,
          draft: typeof progress.draft === 'string' ? progress.draft.slice(0, 20000) : ''
        };
      }
    }

    const xp = Number(saved.xp);
    clean.xp = Number.isFinite(xp) && xp >= 0 ? Math.min(Math.floor(xp), 1_000_000_000) : 0;
    clean.theme = ['light', 'dark', 'system'].includes(saved.theme) ? saved.theme : 'system';
    clean.questionDate = saved.questionDate === '' || validDate(saved.questionDate) ? saved.questionDate : '';
    clean.dailyRewardDate = saved.dailyRewardDate === '' || validDate(saved.dailyRewardDate) ? saved.dailyRewardDate : '';
         clean.lastActiveDate = saved.lastActiveDate === '' || validDate(saved.lastActiveDate) ? saved.lastActiveDate : '';
     clean.activeDates = Array.isArray(saved.activeDates)
       ? [...new Set(saved.activeDates.filter(validDate))]
       : [];
     if (clean.lastActiveDate && !clean.activeDates.includes(clean.lastActiveDate)) {
       clean.activeDates.push(clean.lastActiveDate);
     }
     clean.activeDates = clean.activeDates.sort().slice(-365);
     clean.questionDone = saved.questionDone === true;
    clean.onboardingDone = saved.onboardingDone === true;
    clean.analyticsConsent = saved.analyticsConsent === true;

    const knownDiscoveries = new Set(['luna-sample', 'debris-map', 'echo-fragment', 'relay-beacon']);
    if (saved.game && typeof saved.game === 'object' && !Array.isArray(saved.game)) {
      const data = Number(saved.game.data);
      clean.game.data = Number.isFinite(data) && data >= 0 ? Math.min(Math.floor(data), 1_000_000_000) : 0;
      clean.game.discovered = uniqueKnown(saved.game.discovered, knownDiscoveries);
      clean.game.reviewIntel = uniqueKnown(saved.game.reviewIntel, new Set(['first-signal', 'relay-coordinate', 'archive-message']));
      const active = saved.game.activeExpedition;
      if (active && typeof active === 'object' && ['luna', 'debris', 'echo', 'beacon'].includes(active.id) && typeof active.startedAt === 'string' && Number.isFinite(Date.parse(active.startedAt)) && Date.parse(active.startedAt) <= Date.now() + 300000) {
        clean.game.activeExpedition = { id: active.id, startedAt: new Date(active.startedAt).toISOString() };
      }
    }

    if (saved.profile && typeof saved.profile === 'object' && !Array.isArray(saved.profile)) {
      if (['Python', 'JavaScript', 'GDScript'].includes(saved.profile.preferredLanguage)) {
        clean.profile.preferredLanguage = saved.profile.preferredLanguage;
      }
      if (['learn-basics', 'build-project', 'explore'].includes(saved.profile.firstGoal)) {
        clean.profile.firstGoal = saved.profile.firstGoal;
      }
    }

    if (saved.ratings && typeof saved.ratings === 'object' && !Array.isArray(saved.ratings)) {
      for (const [id, rating] of Object.entries(saved.ratings)) {
        if (lessons.has(id) && ['helpful', 'not_helpful'].includes(rating)) clean.ratings[id] = rating;
      }
    }

         if (saved.tutorRatings && typeof saved.tutorRatings === 'object' && !Array.isArray(saved.tutorRatings)) {
       for (const [id, rating] of Object.entries(saved.tutorRatings)) {
         if (lessons.has(id) && ['helpful', 'not_helpful'].includes(rating)) clean.tutorRatings[id] = rating;
       }
     }

     if (saved.tutorHistory && typeof saved.tutorHistory === 'object' && !Array.isArray(saved.tutorHistory)) {
      for (const [id, messages] of Object.entries(saved.tutorHistory)) {
        if (!lessons.has(id) || !Array.isArray(messages)) continue;
        clean.tutorHistory[id] = messages
          .filter(message => message && ['user', 'assistant'].includes(message.role) && typeof message.content === 'string')
          .slice(-12)
          .map(message => ({ role: message.role, content: message.content.slice(0, 4000) }));
      }
    }

    if (Array.isArray(saved.analyticsEvents)) {
      clean.analyticsEvents = saved.analyticsEvents.filter(event =>
        event && typeof event.event_id === 'string' && event.event_id.length <= 100 &&
        lessons.has(event.lesson_id) && EVENT_TYPES.has(event.event_type) &&
        typeof event.occurred_at === 'string' && !Number.isNaN(Date.parse(event.occurred_at))
      ).slice(-500).map(event => {
        const metadata = {};
        const source = event.metadata && typeof event.metadata === 'object' && !Array.isArray(event.metadata) ? event.metadata : {};
        if (['Python', 'JavaScript', 'GDScript'].includes(source.language)) metadata.language = source.language;
        if (['Beginner', 'Intermediate', 'Advanced'].includes(source.level)) metadata.level = source.level;
        if (Array.isArray(source.topics)) metadata.topics = source.topics.filter(topic => typeof topic === 'string').slice(0, 8).map(topic => topic.slice(0, 80));
        if (['mobile', 'tablet', 'desktop'].includes(source.device)) metadata.device = source.device;
        if (SECTIONS.has(source.section)) metadata.section = source.section;
        if (typeof source.correct === 'boolean') metadata.correct = source.correct;
        if (Number.isInteger(source.attempt_no)) metadata.attempt_no = Math.max(1, Math.min(50, source.attempt_no));
        if (DURATION_BUCKETS.has(source.duration_bucket)) metadata.duration_bucket = source.duration_bucket;
        if (EXIT_REASONS.has(source.exit_reason)) metadata.exit_reason = source.exit_reason;
        if (['clear', 'unclear'].includes(source.rating)) metadata.rating = source.rating;
        if (Number.isInteger(source.rating) && source.rating >= 1 && source.rating <= 5) metadata.rating = source.rating;
        return {
          event_id: event.event_id,
          lesson_id: event.lesson_id,
          event_type: event.event_type,
          metadata,
          occurred_at: event.occurred_at
        };
      });
    }

    if (saved.analyticsAttemptCounts && typeof saved.analyticsAttemptCounts === 'object') {
      if (Array.isArray(saved.analyticsAttemptCounts)) {
        for (const id of saved.analyticsAttemptCounts) {
          if (lessons.has(id)) clean.analyticsAttemptCounts[id] = 1;
        }
      } else {
        for (const [id, count] of Object.entries(saved.analyticsAttemptCounts)) {
          if (lessons.has(id) && Number.isInteger(count) && count >= 0) {
            clean.analyticsAttemptCounts[id] = Math.min(count, 50);
          }
        }
      }
    }
    return clean;
  }

  function coursePercent(course, completed) {
    if (!course || !Array.isArray(course.lessons) || course.lessons.length === 0) return 0;
    const done = completed instanceof Set ? completed : new Set(completed || []);
    return Math.round(course.lessons.filter(lesson => done.has(lesson.id)).length / course.lessons.length * 100);
  }

  function filterCourses(courses, options = {}) {
    const {
      filter = 'all', query = '', topic = 'all', sort = 'recommended', completed = []
    } = options;
    const normalizedQuery = String(query).trim().toLowerCase();
    const normalizedTopic = String(topic).toLowerCase();
    const done = completed instanceof Set ? completed : new Set(completed);
    const results = courses.filter(course =>
      (filter === 'all' || course.language === filter) &&
      (!normalizedQuery || [course.language, course.description,
        ...course.lessons.flatMap(lesson => [lesson.title, ...lesson.topics])]
        .join(' ').toLowerCase().includes(normalizedQuery)) &&
      (normalizedTopic === 'all' || course.lessons.some(lesson =>
        lesson.topics.some(value => value.toLowerCase() === normalizedTopic)))
    );

    const duration = course => course.lessons.reduce((sum, lesson) => sum + lesson.minutes, 0);
    if (sort === 'shortest') results.sort((a, b) => duration(a) - duration(b));
    if (sort === 'longest') results.sort((a, b) => duration(b) - duration(a));
    if (sort === 'progress') results.sort((a, b) => coursePercent(b, done) - coursePercent(a, done));
    return results;
  }

  function normalizeSource(value) {
    return String(value).toLowerCase().replace(/\s+/g, '').replace(/[;"']/g, '');
  }

  function escapeHtml(value = '') {
    return String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
  }

  root.LOOPWISE_CORE = {
    STATE_SCHEMA_VERSION,
    defaultState,
    sanitizeState,
    coursePercent,
    filterCourses,
    normalizeSource,
    escapeHtml
  };
})(window);
