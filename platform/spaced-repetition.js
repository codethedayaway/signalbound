(function initSpacedRepetition(root) {
  'use strict';

  const DAY_MS = 86_400_000;
  function scheduleReview(review, result, now = Date.now()) {
    const current = review && typeof review === 'object' ? review : {};
    const quality = result === 'again' ? 0 : result === 'hard' ? 2 : result === 'good' ? 4 : 5;
    const interval = quality < 2
      ? 1
      : Math.max(1, Math.round((current.interval || 1) * (quality === 2 ? 1.2 : quality === 4 ? 2 : 2.5)));
    return {
      interval,
      dueAt: new Date(now + interval * DAY_MS).toISOString(),
      repetitions: quality < 2 ? 0 : (current.repetitions || 0) + 1,
      ease: Math.max(1.3, Math.min(3.5, (current.ease || 2.5) + (quality - 3) * 0.15)),
      updatedAt: new Date(now).toISOString()
    };
  }

  root.LOOPWISE_REPETITION = { scheduleReview };
})(window);
