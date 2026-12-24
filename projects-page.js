(() => {
  const $ = selector => document.querySelector(selector);
  const escapeHtml = value => window.LOOPWISE_DOM?.escapeHtml(value) ?? String(value ?? '');
  const byId = id => document.getElementById(id);
  const templates = {
    'HTML page': { language: 'HTML', code: '<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width,initial-scale=1">\n  <title>My project</title>\n  <style>body{font:16px sans-serif;padding:2rem;max-width:680px;margin:auto}button{padding:.6rem 1rem}</style>\n</head>\n<body>\n  <h1>My project</h1>\n  <p>Change this page and make it yours.</p>\n</body>\n</html>\n' },
    'JavaScript starter': { language: 'JavaScript', code: 'const greeting = "Hello, world!";\nconsole.log(greeting);\n' },
    'Python starter': { language: 'Python', code: 'def greet(name):\n    return f"Hello, {name}!"\n\nprint(greet("world"))\n' },
    'Godot 4 starter': { language: 'GDScript', code: 'extends Node\n\nfunc _ready():\n    print("Hello, world!")\n' }
  };
  const gallery = [
    { title: 'Profile page', language: 'HTML', description: 'A simple personal page with an editable profile card.', code: '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>My profile</title><style>body{font:16px sans-serif;background:#f3f0ff;padding:3rem}.card{max-width:420px;margin:auto;background:white;padding:2rem;border-radius:18px}button{padding:.6rem 1rem}</style></head><body><main class="card"><h1>Hi, I\'m Alex 👋</h1><p>I\'m learning to code. Here are a few things I enjoy.</p><ul><li>Drawing</li><li>Games</li><li>Building things</li></ul><button onclick="document.querySelector(&quot;p&quot;).textContent=&quot;Thanks for visiting my page!&quot;">Say hello</button></main></body></html>' },
    { title: 'Click counter', language: 'JavaScript', description: 'A tiny interactive counter to customize and extend.', code: 'let count = 0;\nfunction addOne() {\n  count += 1;\n  console.log(`Count: ${count}`);\n}\naddOne();\naddOne();\n' },
    { title: 'Choose your adventure', language: 'Python', description: 'Practice functions, choices, and friendly feedback.', code: 'def choose_path(choice):\n    if choice == "forest":\n        return "You found a quiet waterfall."\n    return "You discovered a hidden library."\n\nprint(choose_path("forest"))\n' },
    { title: 'Moving star', language: 'GDScript', description: 'A Godot 4 script with a small, clear next-step idea.', code: 'extends Node2D\n\nvar speed := 120.0\n\nfunc _process(delta: float) -> void:\n    position.x += speed * delta\n' }
  ];
  const milestones = ['Sketch the idea and choose a goal', 'Build the first working version', 'Test it and fix one bug', 'Polish it and share what you learned'];
  const shareToken = new URLSearchParams(location.search).get('project');
  let client = null, session = null, projectRows = [], memberships = {}, activeProject = null, activeRole = '', savedSnapshot = null, latestConflict = null, saveTimer = 0, progressTimer = 0, isSaving = false, isRefreshing = false, previewTimer = 0, pollTimer = 0, editorFontSize = 12;
  const libraryPrefsKey = 'loopwise.projects.preferences';
  function libraryPrefs() { try { return JSON.parse(localStorage.getItem(libraryPrefsKey) || '{"favorites":[],"pinned":[]}'); } catch { return { favorites: [], pinned: [] }; } }
  function saveLibraryPrefs(prefs) { try { localStorage.setItem(libraryPrefsKey, JSON.stringify(prefs)); } catch { /* Preferences are optional. */ } }
  const status = (message, isError = false) => { const node = $('#projects-status'); if (!node) return; node.textContent = message; node.classList.toggle('sync-error', isError); };
  const setSaveState = (message, state = '') => { $('#save-state').textContent = message; $('#save-indicator').className = `save-indicator ${state}`; };
  const formats = { HTML: 'HTML projects run in a sandboxed browser preview.', JavaScript: 'JavaScript projects run in a sandboxed browser preview.', Python: 'Python is saved and shareable; it is not executed here.', GDScript: 'GDScript is saved and shareable; it is not executed here.' };
  function previewDocument(language, code) {
    if (language === 'HTML') return code;
    const safeCode = code.replace(/<\/script/gi, '<\\/script');
    return `<!doctype html><html><head><meta charset="utf-8"><style>body{font:14px/1.5 sans-serif;padding:16px;color:#24243a}pre{white-space:pre-wrap}</style></head><body><strong>JavaScript preview output</strong><pre id="output"></pre><script>const out=document.querySelector('#output');const oldLog=console.log;console.log=(...args)=>{out.textContent+=args.map(String).join(' ')+'\\n';oldLog(...args)};window.onerror=(message)=>{out.textContent+='Error: '+message};try{${safeCode}}catch(error){out.textContent+='Error: '+error.message}</script></body></html>`;
  }
  function runPreview(language, code, frame, note) {
    if (!['HTML', 'JavaScript'].includes(language)) { note.textContent = 'Python and GDScript are saved and shareable, but are not run here.'; frame.hidden = true; return; }
    frame.hidden = false; frame.srcdoc = previewDocument(language, code); note.textContent = 'Runs in an isolated browser preview. Project code is not executed on the server.';
  }
  function localDraftKey(project = activeProject) { return project && session ? `loopwise.project.draft.${session.user.id}.${project.id}` : ''; }
  function editorValue() { return { title: $('#project-title').value.trim(), language: $('#project-language').value, code: $('#project-code').value }; }
  function hasChanges() { const now = editorValue(); return !!savedSnapshot && (now.title !== savedSnapshot.title || now.language !== savedSnapshot.language || now.code !== savedSnapshot.code); }
  function setEditorAccess() {
    const editable = ['owner', 'editor'].includes(activeRole);
    ['#project-title', '#project-language', '#project-code', '#save-project', '#editor-template'].forEach(sel => { $(sel).disabled = !editable; });
    $('#project-invite-form').hidden = activeRole !== 'owner';
    $('#project-save-share').hidden = activeRole !== 'owner';
    $('#project-share-disable').hidden = activeRole !== 'owner' || !activeProject?.share_enabled;
    $('#project-share-link').hidden = activeRole !== 'owner' || !activeProject?.share_enabled;
    $('#project-copy-link').hidden = activeRole !== 'owner' || !activeProject?.share_enabled;
    $('#project-share-state').hidden = activeRole !== 'owner';
    $('#sharing-owner-note').hidden = activeRole === 'owner';
    $('#project-role-note').textContent = activeRole === 'owner' ? 'Owner · you control sharing and collaborator access' : activeRole === 'editor' ? 'Editor · changes autosave to the shared project' : 'Viewer · read-only access';
    if (activeRole === 'owner') loadMembers(); else $('#project-members').innerHTML = '';
  }
  function renderTemplates(select, language, selected) {
    const options = Object.entries(templates).filter(([, item]) => !language || item.language === language);
    select.innerHTML = options.map(([name]) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
    if (selected && options.some(([name]) => name === selected)) select.value = selected;
  }
  function templateForLanguage(language) { return Object.entries(templates).find(([, template]) => template.language === language)?.[0] || 'HTML page'; }
  function refreshLineNumbers() {
    const lines = Math.max(1, $('#project-code').value.split('\n').length);
    $('#line-numbers').textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
    $('#line-numbers').scrollTop = $('#project-code').scrollTop;
  }
  function renderGallery() {
    $('#project-gallery-grid').innerHTML = gallery.map((item, i) => `<article class="gallery-card"><span class="gallery-tag">${escapeHtml(item.language)} · STARTER</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.description)}</p><button class="button secondary-button copy-example" type="button" data-index="${i}">Copy to my projects</button></article>`).join('');
    document.querySelectorAll('.copy-example').forEach(button => button.addEventListener('click', () => copyExample(gallery[Number(button.dataset.index)])));
  }
  function formatDate(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); }
  function renderProjects() {
    const search = $('#project-search').value.trim().toLowerCase(), language = $('#project-filter-language').value, sort = $('#project-sort').value;
    const listed = projectRows.filter(p => (language === 'all' || p.language === language) && (!search || `${p.title} ${p.language}`.toLowerCase().includes(search)));
    const prefs = libraryPrefs();
    listed.sort((a, b) => (prefs.pinned.includes(b.id) - prefs.pinned.includes(a.id)) || (prefs.favorites.includes(b.id) - prefs.favorites.includes(a.id)) || (sort === 'name' ? a.title.localeCompare(b.title) : new Date(b.updated_at) - new Date(a.updated_at)));
    $('#project-count').textContent = String(projectRows.length);
    if (!listed.length) { $('#project-list').innerHTML = `<p class="project-muted">${projectRows.length ? 'No projects match those filters.' : 'No projects yet. Start with a blank project or copy an example below.'}</p>`; return; }
    $('#project-list').innerHTML = listed.map(p => { const role = p.owner_id === session.user.id ? 'Owner' : (memberships[p.id] || 'Viewer'); const favorite = prefs.favorites.includes(p.id), pinned = prefs.pinned.includes(p.id), owner = role === 'Owner'; return `<article class="project-card"><div class="project-card-top"><div><h3>${escapeHtml(p.title)}</h3><p>${escapeHtml(p.language)} · ${escapeHtml(role)}${pinned ? ' · Pinned' : ''}${favorite ? ' · Favorite' : ''}</p></div><span aria-hidden="true">{ }</span></div><div class="project-card-meta"><span>Edited ${escapeHtml(formatDate(p.updated_at))}</span><span>${p.share_enabled ? 'Link active' : 'Private'}</span></div><div class="project-card-actions"><small>${escapeHtml(p.code.length.toLocaleString())} characters</small><button class="button secondary-button open-project" data-id="${escapeHtml(p.id)}" type="button">Open workspace →</button></div><div class="project-card-actions"><button class="text-link favorite-project" data-id="${escapeHtml(p.id)}" type="button" aria-pressed="${favorite}">${favorite ? '★ Favorite' : '☆ Favorite'}</button><button class="text-link pin-project" data-id="${escapeHtml(p.id)}" type="button" aria-pressed="${pinned}">${pinned ? 'Unpin' : 'Pin'}</button><button class="text-link duplicate-project" data-id="${escapeHtml(p.id)}" type="button">Duplicate</button>${owner ? `<button class="text-link delete-project" data-id="${escapeHtml(p.id)}" type="button">Delete</button>` : ''}</div></article>`; }).join('');
    document.querySelectorAll('.open-project').forEach(button => button.addEventListener('click', () => openProject(button.dataset.id)));
    document.querySelectorAll('.favorite-project,.pin-project').forEach(button => button.addEventListener('click', () => { const prefs = libraryPrefs(), key = button.classList.contains('favorite-project') ? 'favorites' : 'pinned', id = button.dataset.id; prefs[key] = prefs[key].includes(id) ? prefs[key].filter(x => x !== id) : [...prefs[key], id]; saveLibraryPrefs(prefs); renderProjects(); }));
    document.querySelectorAll('.duplicate-project').forEach(button => button.addEventListener('click', async () => { const p = projectRows.find(item => item.id === button.dataset.id); if (p) try { await createProject(`${p.title} copy`.slice(0, 100), p.language, p.code); status('Project duplicated.'); } catch (error) { status(error.message, true); } }));
    document.querySelectorAll('.delete-project').forEach(button => button.addEventListener('click', async () => { const p = projectRows.find(item => item.id === button.dataset.id); if (!p || !confirm(`Delete “${p.title}”? This cannot be undone.`)) return; const { error } = await client.from('projects').delete().eq('id', p.id); if (error) status(error.message, true); else { const prefs = libraryPrefs(); prefs.favorites = prefs.favorites.filter(id => id !== p.id); prefs.pinned = prefs.pinned.filter(id => id !== p.id); saveLibraryPrefs(prefs); status('Project deleted.'); await refreshProjects(); } }));
  }
  async function refreshProjects() {
    if (!client || !session || isRefreshing) return;
    isRefreshing = true;
    try { await refreshProjectsNow(); } finally { isRefreshing = false; }
  }
  async function refreshProjectsNow() {
    if (!client || !session) return;
    const [{ data: projects, error }, { data: members, error: memberError }] = await Promise.all([
      client.from('projects').select('id,owner_id,title,language,code,share_enabled,share_token,updated_at').order('updated_at', { ascending: false }),
      client.from('project_members').select('project_id,role').eq('user_id', session.user.id)
    ]);
    if (error) throw error; if (memberError) throw memberError;
    projectRows = projects || []; memberships = Object.fromEntries((members || []).map(m => [m.project_id, m.role])); renderProjects();
    if (!activeProject) return;
    const latest = projectRows.find(p => p.id === activeProject.id);
    if (!latest) { $('#project-editor').hidden = true; activeProject = null; return; }
    if (latest.updated_at !== activeProject.updated_at) {
      if (hasChanges()) showConflict(latest);
      else await openProject(latest.id, false);
    }
  }
  async function openProject(id, scroll = true) {
    const { data: project, error } = await client.from('projects').select('id,owner_id,title,language,code,share_enabled,share_token,updated_at').eq('id', id).single();
    if (error) throw error;
    activeProject = project; activeRole = project.owner_id === session.user.id ? 'owner' : (memberships[id] || 'viewer');
    let values = { title: project.title, language: project.language, code: project.code };
    try { const draft = JSON.parse(localStorage.getItem(localDraftKey(project)) || 'null'); if (draft?.baseUpdatedAt === project.updated_at && draft.values && (draft.values.title !== values.title || draft.values.language !== values.language || draft.values.code !== values.code)) values = draft.values; } catch { /* Ignore an invalid browser draft. */ }
    $('#project-title').value = values.title; $('#project-language').value = values.language; $('#project-code').value = values.code;
    $('#workspace-project-name').textContent = values.title || 'Untitled project';
    $('#editor-language-note').textContent = formats[values.language] || formats.JavaScript;
    renderTemplates($('#editor-template'), values.language, templateForLanguage(values.language));
    activeProject = { ...project }; savedSnapshot = { title: project.title, language: project.language, code: project.code };
    $('#project-editor').hidden = false; $('#conflict-panel').hidden = true;
    $('#project-share-link').value = project.share_enabled && project.share_token ? `${location.origin}${location.pathname}?project=${encodeURIComponent(project.share_token)}` : '';
    $('#project-share-link').hidden = activeRole !== 'owner' || !project.share_enabled; $('#project-copy-link').hidden = activeRole !== 'owner' || !project.share_enabled; $('#project-share-disable').hidden = activeRole !== 'owner' || !project.share_enabled;
    $('#project-save-share').textContent = project.share_enabled ? 'Sharing on' : 'Create view link'; $('#project-share-state').textContent = project.share_enabled ? 'Public, read-only link is active. Anyone with it can view code and preview.' : 'Private by default. No public link is active.';
    setEditorAccess(); refreshLineNumbers(); runPreview(values.language, values.code, $('#project-preview'), $('#project-preview-note'));
    if (hasChanges()) { setSaveState('Recovered unsaved browser draft', 'saving'); queueSave(); } else setSaveState('All changes saved');
    updateEditorStats();
    await Promise.all([loadHistory(), loadProgress()]);
    if (scroll) $('#project-editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function showConflict(remote) {
    latestConflict = remote; $('#local-diff').textContent = `${$('#project-title').value}\n[${$('#project-language').value}]\n\n${$('#project-code').value}`;
    $('#remote-diff').textContent = `${remote.title}\n[${remote.language}]\n\n${remote.code}`;
    $('#conflict-panel').hidden = false; setSaveState('Needs conflict review', 'error');
  }
  async function saveProject() {
    if (!activeProject || !['owner', 'editor'].includes(activeRole) || !hasChanges() || latestConflict) return;
    if (isSaving) { clearTimeout(saveTimer); saveTimer = setTimeout(saveProject, 250); return; }
    isSaving = true; clearTimeout(saveTimer); setSaveState('Saving…', 'saving');
    try {
      const values = editorValue();
      if (!values.title) throw new Error('Give your project a name before saving.');
      const { data, error } = await client.rpc('save_project', { p_project_id: activeProject.id, p_title: values.title, p_language: values.language, p_code: values.code, p_expected_updated_at: activeProject.updated_at });
      if (error) throw error;
      const result = Array.isArray(data) ? data[0] : data;
      if (!result?.saved) {
        const { data: remote, error: fetchError } = await client.from('projects').select('id,owner_id,title,language,code,share_enabled,share_token,updated_at').eq('id', activeProject.id).single();
        if (fetchError) throw fetchError; showConflict(remote); return;
      }
      activeProject = { ...activeProject, ...values, updated_at: result.updated_at }; savedSnapshot = values;
      $('#workspace-project-name').textContent = values.title;
      if (!hasChanges()) { localStorage.removeItem(localDraftKey()); setSaveState(`Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`); }
      else { try { localStorage.setItem(localDraftKey(), JSON.stringify({ baseUpdatedAt: activeProject.updated_at, values: editorValue() })); } catch { /* Keep saving remotely even when storage is unavailable. */ } setSaveState('Newer edits · saving shortly', 'saving'); }
      await refreshProjects(); await loadHistory();
    } catch (error) { setSaveState('Save failed · your browser draft is kept', 'error'); status(error.message || 'Could not save this project.', true); }
    finally { isSaving = false; if (hasChanges() && !latestConflict) { clearTimeout(saveTimer); saveTimer = setTimeout(saveProject, 250); } }
  }
  function queueSave() {
    if (!activeProject || !['owner', 'editor'].includes(activeRole)) return;
    const values = editorValue();
    try { localStorage.setItem(localDraftKey(), JSON.stringify({ baseUpdatedAt: activeProject.updated_at, values })); } catch { /* Remote autosave still works. */ }
    if (!hasChanges()) { setSaveState('All changes saved'); return; }
    setSaveState('Unsaved changes · saving shortly', 'saving'); clearTimeout(saveTimer); saveTimer = setTimeout(saveProject, 1100);
  }
  async function loadHistory() {
    if (!activeProject) return;
    const { data, error } = await client.from('project_versions').select('id,title,language,code,saved_by,created_at').eq('project_id', activeProject.id).order('created_at', { ascending: false }).limit(25);
    if (error) { $('#project-version-list').innerHTML = '<p class="project-muted">Version history is unavailable. Apply migration 0006 to enable it.</p>'; return; }
    if (!data?.length) { $('#project-version-list').innerHTML = '<p class="project-muted">Your first snapshot appears when you save a change.</p>'; return; }
    $('#project-version-list').innerHTML = data.map((v, i) => `<article class="version-item"><strong>${i === 0 ? 'Latest saved snapshot' : `Version ${data.length - i}`}</strong><small>${escapeHtml(v.title)} · ${escapeHtml(v.language)} · ${escapeHtml(formatDate(v.created_at))}</small><button class="button secondary-button restore-version" type="button" data-version="${escapeHtml(v.id)}">Restore this version</button></article>`).join('');
    document.querySelectorAll('.restore-version').forEach(button => button.addEventListener('click', async () => {
      const version = data.find(v => v.id === button.dataset.version); if (!version || !confirm(`Restore “${version.title}”? This will save it as a new version and keep the current history.`)) return;
      $('#project-title').value = version.title; $('#project-language').value = version.language; $('#project-code').value = version.code; renderTemplates($('#editor-template'), version.language, templateForLanguage(version.language)); refreshLineNumbers(); queueSave(); await saveProject();
    }));
  }
  async function loadProgress() {
    if (!activeProject) return;
    const { data, error } = await client.from('project_progress').select('milestones,reflection').eq('project_id', activeProject.id).eq('user_id', session.user.id).maybeSingle();
    const selected = !error && data ? data.milestones || [] : [];
    $('#milestone-list').innerHTML = milestones.map((label, i) => `<label class="milestone-item"><input type="checkbox" data-milestone="${i}" ${selected.includes(i) ? 'checked' : ''}><span>${escapeHtml(label)}</span></label>`).join('');
    $('#project-reflection').value = !error && data?.reflection ? data.reflection : '';
    if (error) $('#progress-save-note').textContent = 'Progress storage needs migration 0006.';
    $('#milestone-list').querySelectorAll('input').forEach(input => input.addEventListener('change', saveProgress));
  }
  function saveProgress() {
    if (!activeProject || !session) return;
    clearTimeout(progressTimer); $('#progress-save-note').textContent = 'Saving your progress…';
    progressTimer = setTimeout(async () => {
      const selected = [...$('#milestone-list').querySelectorAll('input:checked')].map(input => Number(input.dataset.milestone));
      const { error } = await client.from('project_progress').upsert({ project_id: activeProject.id, user_id: session.user.id, milestones: selected, reflection: $('#project-reflection').value.slice(0, 1200), updated_at: new Date().toISOString() }, { onConflict: 'project_id,user_id' });
      $('#progress-save-note').textContent = error ? 'Progress could not sync. Apply migration 0006 and try again.' : 'Progress saved to your account.';
    }, 500);
  }
  async function loadMembers() {
    if (!activeProject || activeRole !== 'owner') return;
    const { data, error } = await client.rpc('get_project_collaborators', { p_project_id: activeProject.id }); if (error) return;
    $('#project-members').innerHTML = (data || []).map(member => `<div class="project-member"><span>${escapeHtml(member.email)} · ${escapeHtml(member.role)}</span><button class="text-link remove-member" type="button" data-user="${escapeHtml(member.user_id)}">Remove</button></div>`).join('') || '<p class="project-muted">No collaborators yet.</p>';
    document.querySelectorAll('.remove-member').forEach(button => button.addEventListener('click', async () => { const { error: removeError } = await client.rpc('remove_project_collaborator', { p_project_id: activeProject.id, p_user_id: button.dataset.user }); if (removeError) status(removeError.message, true); else { status('Collaborator removed.'); await loadMembers(); await refreshProjects(); } }));
  }
  async function createProject(title, language, code) {
    if (!session) return status('Sign in to create projects.', true);
    const { data, error } = await client.from('projects').insert({ owner_id: session.user.id, title: title.trim().slice(0, 100), language, code }).select('id').single();
    if (error) throw error; await refreshProjects(); await openProject(data.id);
  }
  async function copyExample(item) { try { await createProject(item.title, item.language, item.code); status(`Copied “${item.title}” into your project library.`); } catch (error) { status(error.message || 'Could not copy this example.', true); } }
  async function loadSharedProject() {
    $('#project-app').hidden = false; $('#projects-management').hidden = true; $('#shared-project-view').hidden = false;
    try { const { data, error } = await client.rpc('get_shared_project', { p_share_token: shareToken }); if (error) throw error; const project = Array.isArray(data) ? data[0] : data; if (!project) throw new Error('This share link is invalid or has been revoked.');
      $('#shared-project-title').textContent = project.title; $('#shared-project-language').textContent = `${project.language} · read-only shared project`; $('#shared-project-code').textContent = project.code; runPreview(project.language, project.code, $('#shared-project-preview'), $('#shared-preview-note')); status('This public link is view-only.');
    } catch (error) { $('#shared-project-title').textContent = 'Project unavailable'; status(error.message || 'This project link is no longer available.', true); }
  }
  function populateTemplateMenus() {
    for (const select of ['#new-project-template', '#editor-template']) renderTemplates($(select));
  }
  function updateEditorStats() { const code = $('#project-code').value, lines = code.split('\\n').length, words = code.trim() ? code.trim().split(/\\s+/).length : 0; $('#editor-stats').textContent = `${lines} ${lines === 1 ? 'line' : 'lines'} · ${code.length.toLocaleString()} / 100,000 characters · ${words} ${words === 1 ? 'word' : 'words'}`; }
  function findInEditor(backwards = false) { const field = $('#project-code'), query = $('#editor-find').value; if (!query) return; const haystack = field.value.toLowerCase(), needle = query.toLowerCase(); let at = backwards ? haystack.lastIndexOf(needle, Math.max(0, field.selectionStart - 1)) : haystack.indexOf(needle, field.selectionEnd); if (at < 0) at = backwards ? haystack.lastIndexOf(needle) : haystack.indexOf(needle); if (at < 0) { status('No matching text found.'); return; } field.focus(); field.setSelectionRange(at, at + query.length); }
  function replaceCurrent() { const field = $('#project-code'), query = $('#editor-find').value; if (!query || field.selectionStart === field.selectionEnd || field.value.slice(field.selectionStart, field.selectionEnd).toLowerCase() !== query.toLowerCase()) return findInEditor(false); field.setRangeText($('#editor-replace').value, field.selectionStart, field.selectionEnd, 'end'); refreshLineNumbers(); updateEditorStats(); queueSave(); }
  function replaceAll() { const query = $('#editor-find').value; if (!query) return; const field = $('#project-code'), escaped = query.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&'), regex = new RegExp(escaped, 'gi'), matches = field.value.match(regex); if (!matches?.length) { status('No matching text found.'); return; } field.value = field.value.replace(regex, $('#editor-replace').value); refreshLineNumbers(); updateEditorStats(); queueSave(); status(`Replaced ${matches.length} occurrence${matches.length === 1 ? '' : 's'}.`); }
  function downloadCode() { const blob = new Blob([$('#project-code').value], { type: 'text/plain;charset=utf-8' }), url = URL.createObjectURL(blob), link = document.createElement('a'), ext = { HTML: 'html', JavaScript: 'js', Python: 'py', GDScript: 'gd' }[$('#project-language').value] || 'txt'; link.href = url; link.download = `${($('#project-title').value || 'project').replace(/[^a-z0-9_-]+/gi, '-').replace(/^-|-$/g, '') || 'project'}.${ext}`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
  async function importCode(event) { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; if (file.size > 100000) return status('Choose a file smaller than 100 KB.', true); try { const code = await file.text(); if (code.length > 100000) throw new Error('The selected file exceeds the 100,000 character project limit.'); $('#project-code').value = code; refreshLineNumbers(); updateEditorStats(); queueSave(); status(`Imported ${file.name}.`); } catch (error) { status(error.message || 'Could not read that file.', true); } }
  function toggleEditorFullscreen() { const editor = $('.workspace-main'); if (!document.fullscreenElement) editor.requestFullscreen?.().then(() => { $('#editor-fullscreen').textContent = 'Exit expanded editor'; }).catch(() => status('Full-screen mode is unavailable.')); else document.exitFullscreen?.(); }
  function toggleEditorWrap() { const field = $('#project-code'), wrap = field.getAttribute('wrap') !== 'soft'; field.setAttribute('wrap', wrap ? 'soft' : 'off'); field.style.whiteSpace = wrap ? 'pre-wrap' : 'pre'; $('#toggle-wrap').textContent = `Wrap: ${wrap ? 'on' : 'off'}`; $('#toggle-wrap').setAttribute('aria-pressed', String(wrap)); }
  function resizeEditor(delta) { editorFontSize = Math.max(10, Math.min(20, editorFontSize + delta)); $('#project-code').style.fontSize = `${editorFontSize}px`; $('#line-numbers').style.fontSize = `${editorFontSize}px`; }
  function initialize() {
    populateTemplateMenus(); renderGallery();
    const initialTemplate = templates[$('#new-project-template').value]; if (initialTemplate) $('#new-project-language').value = initialTemplate.language;
    document.addEventListener('fullscreenchange', () => { $('#editor-fullscreen').textContent = document.fullscreenElement ? 'Exit expanded editor' : 'Expand editor'; });
    $('#project-create-form').addEventListener('submit', async event => { event.preventDefault(); const template = templates[$('#new-project-template').value]; try { await createProject($('#new-project-title').value || 'Untitled project', template.language, template.code); $('#new-project-title').value = ''; status('Project created. Changes save automatically.'); } catch (error) { status(error.message || 'Could not create the project.', true); } });
    $('#new-project-language').addEventListener('change', () => { const name = templateForLanguage($('#new-project-language').value); $('#new-project-template').value = name; });
    $('#new-project-template').addEventListener('change', () => { $('#new-project-language').value = templates[$('#new-project-template').value].language; });
    $('#editor-template').addEventListener('change', () => { const t = templates[$('#editor-template').value]; if (!activeProject || !confirm('Replace the editor with this starter? Your change will autosave.')) return; $('#project-language').value = t.language; $('#project-code').value = t.code; $('#editor-language-note').textContent = formats[t.language]; refreshLineNumbers(); runPreview(t.language, t.code, $('#project-preview'), $('#project-preview-note')); queueSave(); });
    $('#project-search').addEventListener('input', renderProjects); $('#project-filter-language').addEventListener('change', renderProjects); $('#project-sort').addEventListener('change', renderProjects);
    $('#project-title').addEventListener('input', () => { $('#workspace-project-name').textContent = $('#project-title').value || 'Untitled project'; queueSave(); });
    $('#project-language').addEventListener('change', () => { const language = $('#project-language').value; $('#editor-language-note').textContent = formats[language]; renderTemplates($('#editor-template'), language, templateForLanguage(language)); runPreview(language, $('#project-code').value, $('#project-preview'), $('#project-preview-note')); queueSave(); });
    $('#project-code').addEventListener('input', () => { refreshLineNumbers(); updateEditorStats(); queueSave(); clearTimeout(previewTimer); previewTimer = setTimeout(() => runPreview($('#project-language').value, $('#project-code').value, $('#project-preview'), $('#project-preview-note')), 700); });
    $('#project-code').addEventListener('scroll', () => { $('#line-numbers').scrollTop = $('#project-code').scrollTop; });
    $('#project-code').addEventListener('keydown', event => {
      const field = event.currentTarget, start = field.selectionStart, end = field.selectionEnd;
      if (event.key === 'Tab') { event.preventDefault(); if (event.shiftKey) { const lineStart = field.value.lastIndexOf('\\n', start - 1) + 1; if (field.value.slice(lineStart, lineStart + 2) === '  ') { field.setRangeText('', lineStart, lineStart + 2, 'start'); } } else field.setRangeText('  ', start, end, 'end'); refreshLineNumbers(); updateEditorStats(); queueSave(); return; }
      if (event.key === 'Enter') { const lineStart = field.value.lastIndexOf('\\n', start - 1) + 1, indent = field.value.slice(lineStart, start).match(/^\\s*/)?.[0] || ''; event.preventDefault(); field.setRangeText(`\\n${indent}`, start, end, 'end'); refreshLineNumbers(); updateEditorStats(); queueSave(); return; }
      const pairs = { '(': ')', '[': ']', '{': '}', '\"': '\"', "'": "'", '`': '`' };
      if (pairs[event.key] && start === end) { event.preventDefault(); field.setRangeText(event.key + pairs[event.key], start, end, 'end'); field.setSelectionRange(start + 1, start + 1); refreshLineNumbers(); updateEditorStats(); queueSave(); }
    });
    $('#save-project').addEventListener('click', saveProject);
    $('#project-run').addEventListener('click', () => runPreview($('#project-language').value, $('#project-code').value, $('#project-preview'), $('#project-preview-note')));
    $('#project-create-form').addEventListener('change', event => { if (event.target.id === 'new-project-template') $('#new-project-language').value = templates[event.target.value].language; });
    $('#editor-find').addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); findInEditor(event.shiftKey); } });
    $('#find-next').addEventListener('click', () => findInEditor(false)); $('#find-previous').addEventListener('click', () => findInEditor(true));
    $('#replace-current').addEventListener('click', replaceCurrent); $('#replace-all').addEventListener('click', replaceAll);
    $('#copy-code').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#project-code').value); status('Code copied to clipboard.'); } catch { $('#project-code').select(); status('Clipboard access is unavailable; code selected for copying.'); } });
    $('#download-code').addEventListener('click', downloadCode);
    $('#import-code-button').addEventListener('click', () => $('#import-code-file').click());
    $('#import-code-file').addEventListener('change', importCode);
    $('#clear-code').addEventListener('click', () => { if (activeRole !== 'owner' && activeRole !== 'editor') return; if (confirm('Clear all code in this project?')) { $('#project-code').value = ''; refreshLineNumbers(); updateEditorStats(); queueSave(); } });
    $('#editor-fullscreen').addEventListener('click', toggleEditorFullscreen);
    $('#toggle-wrap').addEventListener('click', toggleEditorWrap);
    $('#font-smaller').addEventListener('click', () => resizeEditor(-1)); $('#font-larger').addEventListener('click', () => resizeEditor(1));
    $('#project-reflection').addEventListener('input', saveProgress);
    $('#refresh-history').addEventListener('click', loadHistory);
    $('#project-back-to-list').addEventListener('click', () => { clearTimeout(saveTimer); activeProject = null; $('#project-editor').hidden = true; $('#conflict-panel').hidden = true; window.scrollTo({ top: 0, behavior: 'smooth' }); });
    $('#use-remote-version').addEventListener('click', async () => { if (!latestConflict) return; localStorage.removeItem(localDraftKey()); $('#conflict-panel').hidden = true; await openProject(latestConflict.id, false); status('Loaded the latest saved project version.'); });
    $('#save-my-version').addEventListener('click', async () => { if (!latestConflict) return; activeProject = { ...activeProject, updated_at: latestConflict.updated_at }; $('#conflict-panel').hidden = true; await saveProject(); });
    $('#project-save-share').addEventListener('click', async () => { if (!activeProject || activeRole !== 'owner') return; try { const enabled = !activeProject.share_enabled; const token = enabled ? (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(24)), v => v.toString(16).padStart(2, '0')).join('')) : null; const { error } = await client.rpc('set_project_sharing', { p_project_id: activeProject.id, p_enabled: enabled, p_token: token }); if (error) throw error; activeProject.share_enabled = enabled; activeProject.share_token = token; const link = enabled ? `${location.origin}${location.pathname}?project=${encodeURIComponent(token)}` : ''; $('#project-share-link').value = link; $('#project-share-link').hidden = !enabled; $('#project-copy-link').hidden = !enabled; $('#project-share-disable').hidden = !enabled; $('#project-save-share').textContent = enabled ? 'Sharing on' : 'Create view link'; $('#project-share-state').textContent = enabled ? 'Public, read-only link is active. Anyone with it can view code and preview.' : 'Private by default. No public link is active.'; await refreshProjects(); } catch (error) { status(error.message || 'Could not update sharing settings.', true); } });
    $('#project-share-disable').addEventListener('click', async () => { if (!activeProject) return; try { const { error } = await client.rpc('set_project_sharing', { p_project_id: activeProject.id, p_enabled: false, p_token: null }); if (error) throw error; activeProject.share_enabled = false; activeProject.share_token = null; $('#project-share-link').value = ''; $('#project-share-link').hidden = true; $('#project-copy-link').hidden = true; $('#project-share-disable').hidden = true; $('#project-save-share').textContent = 'Create view link'; $('#project-share-state').textContent = 'Private by default. The old public link has been revoked.'; await refreshProjects(); } catch (error) { status(error.message || 'Could not revoke the link.', true); } });
    $('#project-copy-link').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#project-share-link').value); status('View-only link copied.'); } catch { $('#project-share-link').select(); status('Select and copy the link above.'); } });
    $('#project-invite-form').addEventListener('submit', async event => { event.preventDefault(); if (!activeProject || activeRole !== 'owner') return; try { const { error } = await client.rpc('invite_project_collaborator', { p_project_id: activeProject.id, p_email: $('#project-invite-email').value.trim(), p_role: $('#project-invite-role').value }); if (error) throw error; $('#project-invite-email').value = ''; status('Collaborator access updated.'); await loadMembers(); await refreshProjects(); } catch (error) { status(error.message || 'Could not invite this account.', true); } });
    document.addEventListener('keydown', event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); saveProject(); } if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f' && !$('#project-editor').hidden) { event.preventDefault(); $('#editor-find').focus(); } });
    window.addEventListener('beforeunload', event => { if (hasChanges()) { event.preventDefault(); event.returnValue = ''; } });
  }
  function authControls() {
    $('#signout-button').addEventListener('click', async () => { if (client) await client.auth.signOut(); });
  }
  async function onSession(nextSession) {
    session = nextSession; const signedIn = !!session; $('#account-status').textContent = signedIn ? session.user.email : 'Not signed in'; $('#signout-button').hidden = !signedIn; $('#auth-panel').hidden = signedIn; $('#project-app').hidden = !signedIn;
    $('#project-signin-link').href = `/signin.html?next=${encodeURIComponent(`${location.pathname}${location.search}`)}`;
    if (!client) return;
    if (!signedIn) { status(shareToken ? 'Sign in to view this shared project.' : 'Create an account or sign in to open your projects.'); return; }
    if (shareToken) { await loadSharedProject(); return; }
    try { await refreshProjects(); status('Your projects are ready. Edits autosave, and conflicts are never silently overwritten.'); clearInterval(pollTimer); pollTimer = setInterval(() => { if (!document.hidden) refreshProjects().catch(error => status(error.message || 'Could not refresh collaborative changes.', true)); }, 8000); } catch (error) { status(error.message || 'Could not load projects. Check Supabase setup and migration 0005.', true); }
  }
  async function start() {
    initialize(); authControls();
    if (!window.LOOPWISE_CONFIG?.supabaseUrl || !window.LOOPWISE_CONFIG?.supabaseAnonKey) { $('#account-status').textContent = 'Supabase setup required'; $('#auth-panel').hidden = false; $('#project-app').hidden = true; status('Project access needs account services to be configured.', true); return; }
    window.addEventListener('loopwise:supabase-client', async event => {
      if (typeof event.detail !== 'function') { $('#auth-panel').hidden = false; $('#project-app').hidden = true; status('Account services could not load. Please try again later.', true); return; }
      try { client = event.detail(window.LOOPWISE_CONFIG.supabaseUrl, window.LOOPWISE_CONFIG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }); const { data, error } = await client.auth.getSession(); if (error) throw error; await onSession(data.session); client.auth.onAuthStateChange((_event, newSession) => { setTimeout(() => onSession(newSession), 0); }); }
      catch (error) { $('#auth-panel').hidden = false; $('#project-app').hidden = true; status(error.message || 'Could not initialize account services.', true); }
    }, { once: true });
  }
  start();
})();
