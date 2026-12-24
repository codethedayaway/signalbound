(function initLoopwiseI18n(root) {
  'use strict';

  const messages = {
    en: {
      continueLearning: 'Continue learning',
      signIn: 'Sign in',
      exportProgress: 'Export my learning data',
      privacyOn: 'Improvement data is on',
      privacyOff: 'Improvement data is off'
    },
    es: {
      continueLearning: 'Continuar aprendiendo',
      signIn: 'Iniciar sesión',
      exportProgress: 'Exportar mis datos de aprendizaje',
      privacyOn: 'Los datos de mejora están activados',
      privacyOff: 'Los datos de mejora están desactivados'
    }
  };

  function createI18n(locale = 'en') {
    const active = messages[locale] ? locale : 'en';
    return {
      locale: active,
      t(key) { return messages[active][key] || messages.en[key] || key; }
    };
  }

  root.LOOPWISE_I18N = { createI18n };
})(window);
