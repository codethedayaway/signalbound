(function initLoopwiseDomUtils(root) {
  'use strict';

  function escapeHtml(value = '') {
    return String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]);
  }

  function setText(element, text) {
    if (element) element.replaceChildren(document.createTextNode(String(text ?? '')));
  }

  function setTrustedHtml(element, html) {
    if (!element) return;
    element.innerHTML = String(html);
  }

  root.LOOPWISE_DOM = { escapeHtml, setText, setTrustedHtml };
})(window);
