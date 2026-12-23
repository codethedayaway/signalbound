(() => {
  const files = [
    'index.html', 'app.js', 'config.js', 'styles.css', 'script.js', 'admin.html', 'app.css',
    'courses.js', 'FEATURES_STATUS.md', 'privacy.html', 'README.md', 'setup.html',
    'supabase-client.js', 'supabase-copy.html', 'terms.html', 'theme.css', 'projects.js',
    'projects.html', 'projects.css', 'projects-page.js', 'signin.html', 'signin-page.js',
    'app-core.js', 'learning-features.css', 'signalbound.css', 'game.html', 'game-auth.js',
    'landing.css', 'lesson-flow.css', 'python-runtime.js', 'turnstile.js',
    'supabase/config.toml', 'supabase/functions/loopwise/index.ts',
    'supabase/functions/loopwise/review-validation.js',
    'supabase/migrations/0001_initial.sql', 'supabase/migrations/0002_atomic_ai_quota.sql',
    'supabase/migrations/0003_learning_analytics.sql', 'supabase/migrations/0004_learning.sql',
    'supabase/migrations/0005_projects.sql', 'supabase/migrations/0006_project_workspace.sql',
    'supabase/migrations/0007_signalbound_progress.sql', '.env.example',
    'tests/core.test.mjs', 'tests/accessibility.test.mjs', 'tests/browser.html', 'tests/browser-tests.js',
    'source-export.html', 'source-export.js'
  ];

  const loadButton = document.querySelector('#load-source');
  const copyButton = document.querySelector('#copy-source');
  const status = document.querySelector('#status');
  const output = document.querySelector('#source-output');

  async function loadFiles() {
    loadButton.disabled = true;
    copyButton.disabled = true;
    status.textContent = `Loading ${files.length} listed project files…`;
    const results = await Promise.all(files.map(async path => {
      try {
        const response = await fetch(path, { credentials: 'same-origin' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const text = await response.text();
        const isHtmlResponse = /text\/html/i.test(response.headers.get('content-type') || '') || /^\s*<!doctype\s+html/i.test(text);
        if (isHtmlResponse && !path.endsWith('.html')) {
          throw new Error('The host returned a page instead of this file. This host may not expose project source files to browser requests.');
        }
        return { path, text };
      } catch (error) {
        return { path, error: error.message || 'Unavailable' };
      }
    }));

    const available = results.filter(item => typeof item.text === 'string');
    const unavailable = results.filter(item => item.error);
    const sections = available.map(item => `===== FILE: ${item.path} =====\n${item.text}\n`);
    if (unavailable.length) {
      sections.unshift(`===== FILES UNAVAILABLE FROM THIS HOST =====\n${unavailable.map(item => `${item.path} — ${item.error}`).join('\n')}\n`);
    }
    output.value = sections.join('\n');
    copyButton.disabled = available.length === 0;
    status.textContent = `Loaded ${available.length} of ${files.length} files.${unavailable.length ? ` ${unavailable.length} could not be fetched; see the beginning of the combined source.` : ''}`;
    loadButton.disabled = false;
  }

  async function copySource() {
    if (!output.value) return;
    try {
      await navigator.clipboard.writeText(output.value);
      status.textContent = 'Combined project source copied to the clipboard.';
    } catch {
      output.focus();
      output.select();
      const copied = document.execCommand('copy');
      status.textContent = copied
        ? 'Combined project source copied to the clipboard.'
        : 'Clipboard access was blocked. The source is selected in the box so you can copy it manually.';
    }
  }

  loadButton.addEventListener('click', loadFiles);
  copyButton.addEventListener('click', copySource);
})();
