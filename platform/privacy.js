(function initLoopwisePrivacy(root) {
  'use strict';

  const CONSENT_KEY = 'loopwise.privacy.consent.v1';

  function readConsent() {
    try { return JSON.parse(localStorage.getItem(CONSENT_KEY) || '{}'); }
    catch { return {}; }
  }

  function writeConsent(consent) {
    const record = {
      analytics: consent.analytics === true,
      personalization: consent.personalization === true,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
    return record;
  }

  root.LOOPWISE_PRIVACY = { readConsent, writeConsent };
})(window);
