(function initLoopwiseProjects() {
  const $ = selector => document.querySelector(selector);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
  const form = $('#project-create-form');
  if (!form) return;

  let client = null;
  let session = null;
  let activeProject = null;
  let activeRole = '';
  let pollTimer = null;
  let loading = false;
  const shareToken = new URLSearchParams(location.search).get('project');

  function status(text, error = false) {
    const node = $('#projects-status');
    node.textContent = text;
    node.classList.toggle('sync-error', error);
  }

  function previewDocument(language, code) {
    if (language === 'HTML') return code;
    const safeCode = code.replace(/<\/script/gi, '<\\/script');
    return `<!doctype html><html><head><meta charset="utf-8"><style>body{font:14px/1.5 sans-serif;padding:16px;color:#24243a}pre{white-space:pre-wrap}</style></head><body><strong>JavaScript preview output</strong><pre id="output"></pre><script>const out=document.querySelector('#output');const oldLog=console.log;console.log=(...args)=>{out.textContent+=args.map(String).join(' ')+'\\n';oldLog(...args)};window.onerror=(message)=>{out.textContent+='Error: '+message};try{${safeCode}}catch(error){out.textContent+='Error: '+error.message}</script></body></html>`;
  }

  function runPreview(language, code, frame, note) {
    if (!['HTML', 'JavaScript'].includes(language)) {
      note.textContent = 'Preview is available for HTML and JavaScript projects. Python and GDScript are saved and shareable, but are not executed here.';
      frame.hidden = true;
      return;
    }
    frame.hidden = false;
    frame.srcdoc = previewDocument(language, code);
    note.textContent = 'Runs in a sandboxed browser preview. Project code is not executed on the Loopwise server.';
  }

  function setEditorEnabled(enabled) {
    ['#project-title', '#project-language', '#project-code', '#save-project'].forEach(selector => { $(selector).disabled = !enabled; });
    $('#project-save-share').hidden = !enabled || activeRole !== 'owner';
    $('#project-share-link').hidden = !enabled || activeRole !== 'owner';
    $('#project-share-disable').hidden = !enabled || activeRole !== 'owner';
    $('#project-invite-form').hidden = !enabled || activeRole !== 'owner';
    $('#project-members').hidden = !enabled || activeRole !== 'owner';
    $('#project-role-note').textContent = enabled ? (activeRole === 'owner' ? 'You own this project.' : 'You can edit this project as a collaborator.') : 'View-only access.';
  }

  function renderProjectList(projects, roles) {
    const node = $('#project-list');
    if (!projects.length) {
      node.innerHTML = '<p class="project-muted">No projects yet. Create one to start coding.</p>';
      return;
    }
    node.innerHTML = projects.map(project => {
      const role = project.owner_id === session.user.id ? 'owner' : (roles[project.id] || 'viewer');
      return `<article class="project-list-item"><div><strong>${escapeHtml(project.title)}</strong><small>${escapeHtml(project.language)} · ${role === 'owner' ? 'Owner' : role === 'editor' ? 'Editor' : 'Viewer'}</small></div><button class="button secondary-button open-project" type="button" data-id="${escapeHtml(project.id)}">Open</button></article>`;
    }).join('');
    node.querySelectorAll('.open-project').forEach(button => button.addEventListener('click', () => openProject(button.dataset.id, roles)));
  }

  async function refreshProjects() {
    if (!client || !session || loading) return;
    loading = true;
    try {
      const [{ data: projects, error }, { data: memberships, error: memberError }] = await Promise.all([
        client.from('projects').select('id,owner_id,title,language,code,share_enabled,share_token,updated_at').order('updated_at', { ascending: false }),
        client.from('project_members').select('project_id,role').eq('user_id', session.user.id)
      ]);
      if (error) throw error;
      if (memberError) throw memberError;
      const roles = Object.fromEntries((memberships || []).map(item => [item.project_id, item.role]));
      renderProjectList(projects || [], roles);
      if (activeProject) {
        const latest = (projects || []).find(project => project.id === activeProject.id);
        if (!latest) {
          activeProject = null;
          $('#project-editor').hidden = true;
        } else if (latest.updated_at !== activeProject.updated_at) {
          if (document.activeElement === $('#project-code') || document.activeElement === $('#project-title')) {
            status('A collaborator saved newer changes. Move focus out of the editor and reopen the project to load them.');
          } else {
            await openProject(latest.id, roles, false);
            status('Loaded the latest saved changes from your collaborator.');
          }
        }
      }
    } catch (error) {
      status(error.message || 'Could not load projects. Apply the projects database migration and check Supabase setup.', true);
    } finally {
      loading = false;
    }
  }

  async function openProject(id, roles = {}, focus = true) {
    const { data: project, error } = await client.from('projects').select('id,owner_id,title,language,code,share_enabled,share_token,updated_at').eq('id', id).single();
    if (error) throw error;
    activeProject = project;
    activeRole = project.owner_id === session.user.id ? 'owner' : (roles[id] || 'viewer');
    $('#project-title').value = project.title;
    $('#project-language').value = project.language;
    $('#project-code').value = project.code;
    $('#project-editor').hidden = false;
    $('#project-share-link').value = project.share_enabled && project.share_token ? `${location.origin}${location.pathname}?project=${encodeURIComponent(project.share_token)}#projects` : '';
    $('#project-share-state').textContent = project.share_enabled ? 'Public view link is active.' : 'Link sharing is off.';
    setEditorEnabled(activeRole === 'owner' || activeRole === 'editor');
    runPreview(project.language, project.code, $('#project-preview'), $('#project-preview-note'));
    if (focus) $('#project-editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function loadSharedProject() {
    $('#projects-management').hidden = true;
    $('#shared-project-view').hidden = false;
    status('Loading shared project…');
    try {
      const { data, error } = await client.rpc('get_shared_project', { p_share_token: shareToken });
      if (error) throw error;
      const project = Array.isArray(data) ? data[0] : data;
      if (!project) throw new Error('This share link is invalid or has been turned off.');
      $('#shared-project-title').textContent = project.title;
      $('#shared-project-language').textContent = `${project.language} · Read-only shared project`;
      $('#shared-project-code').textContent = project.code;
      runPreview(project.language, project.code, $('#shared-project-preview'), $('#shared-preview-note'));
      status('You are viewing a read-only project shared by its owner.');
    } catch (error) {
      $('#shared-project-title').textContent = 'Project unavailable';
      $('#shared-project-code').textContent = '';
      status(error.message || 'This project link is no longer available.', true);
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!client || !session) return status('Sign in to create and save projects.', true);
    const title = $('#new-project-title').value.trim();
    const language = $('#new-project-language').value;
    const starter = language === 'HTML' ? '<!doctype html>\n<html>\n  <body>\n    <h1>My project</h1>\n  </body>\n</html>\n' : language === 'JavaScript' ? 'console.log("Hello, world!");\n' : language === 'Python' ? 'print("Hello, world!")\n' : 'extends Node\n\nfunc _ready():\n    print("Hello, world!")\n';
    const { data, error } = await client.from('projects').insert({ owner_id: session.user.id, title, language, code: starter }).select('id').single();
    if (error) return status(error.message, true);
    $('#new-project-title').value = '';
    await refreshProjects();
    await openProject(data.id);
    status('Project created. Save your changes as you work.');
  });

  $('#save-project').addEventListener('click', async () => {
    if (!activeProject || !['owner', 'editor'].includes(activeRole)) return;
    const button = $('#save-project');
    button.disabled = true;
    status('Saving project…');
    try {
      const { data, error } = await client.rpc('save_project', {
        p_project_id: activeProject.id,
        p_title: $('#project-title').value.trim(),
        p_language: $('#project-language').value,
        p_code: $('#project-code').value,
        p_expected_updated_at: activeProject.updated_at
      });
      if (error) throw error;
      const result = Array.isArray(data) ? data[0] : data;
      if (!result?.saved) {
        status('A collaborator saved newer changes first. Reopen the project before saving your edits.', true);
        await refreshProjects();
        return;
      }
      activeProject = { ...activeProject, title: $('#project-title').value.trim(), language: $('#project-language').value, code: $('#project-code').value, updated_at: result.updated_at };
      await refreshProjects();
      status('Saved. Your collaborators will see the update shortly.');
    } catch (error) {
      status(error.message || 'Could not save this project.', true);
    } finally {
      button.disabled = false;
    }
  });

  $('#project-run').addEventListener('click', () => runPreview($('#project-language').value, $('#project-code').value, $('#project-preview'), $('#project-preview-note')));
  $('#project-language').addEventListener('change', () => runPreview($('#project-language').value, $('#project-code').value, $('#project-preview'), $('#project-preview-note')));

  $('#project-save-share').addEventListener('click', async () => {
    if (!activeProject || activeRole !== 'owner') return;
    try {
      const enabled = !activeProject.share_enabled;
      const token = enabled ? (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(24)), value => value.toString(16).padStart(2, '0')).join('')) : null;
      const { error } = await client.rpc('set_project_sharing', { p_project_id: activeProject.id, p_enabled: enabled, p_token: token });
      if (error) throw error;
      activeProject.share_enabled = enabled;
      activeProject.share_token = enabled ? token : null;
      $('#project-share-link').value = enabled ? `${location.origin}${location.pathname}?project=${encodeURIComponent(token)}#projects` : '';
      $('#project-share-state').textContent = enabled ? 'Public view link is active.' : 'Link sharing is off.';
      $('#project-save-share').textContent = enabled ? 'Sharing on' : 'Create view link';
      $('#project-share-disable').hidden = !enabled;
      status(enabled ? 'Read-only sharing is on. Copy the link to share your project.' : 'Public sharing has been turned off.');
    } catch (error) {
      status(error.message || 'Could not update sharing settings.', true);
    }
  });

  $('#project-share-disable').addEventListener('click', async () => {
    if (!activeProject || activeRole !== 'owner') return;
    try {
      const { error } = await client.rpc('set_project_sharing', { p_project_id: activeProject.id, p_enabled: false, p_token: null });
      if (error) throw error;
      activeProject.share_enabled = false;
      activeProject.share_token = null;
      $('#project-share-link').value = '';
      $('#project-share-state').textContent = 'Link sharing is off.';
      $('#project-save-share').textContent = 'Create view link';
      $('#project-share-disable').hidden = true;
      status('The old public link has been revoked.');
    } catch (error) {
      status(error.message || 'Could not revoke the share link.', true);
    }
  });

  $('#project-copy-link').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('#project-share-link').value);
      status('Share link copied. Anyone with it can view, but not edit, this project.');
    } catch {
      $('#project-share-link').select();
      status('Select and copy the link above.');
    }
  });

  $('#project-invite-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (!activeProject || activeRole !== 'owner') return;
    try {
      const { error } = await client.rpc('invite_project_collaborator', {
        p_project_id: activeProject.id,
        p_email: $('#project-invite-email').value.trim(),
        p_role: $('#project-invite-role').value
      });
      if (error) throw error;
      $('#project-invite-email').value = '';
      status('Collaborator added. They can find this project after signing in with that account.');
      await loadMembers();
      await refreshProjects();
    } catch (error) {
      status(error.message || 'Could not add collaborator. They may need to create an account first.', true);
    }
  });

  async function loadMembers() {
    if (!activeProject || activeRole !== 'owner') return;
    const { data, error } = await client.rpc('get_project_collaborators', { p_project_id: activeProject.id });
    if (error) return;
    $('#project-members').innerHTML = (data || []).map(member => `<div class="project-member"><span>${escapeHtml(member.email)} · ${escapeHtml(member.role)}</span><button class="text-link remove-member" type="button" data-user="${escapeHtml(member.user_id)}">Remove</button></div>`).join('') || '<p class="project-muted">No collaborators yet.</p>';
    $('#project-members').querySelectorAll('.remove-member').forEach(button => button.addEventListener('click', async () => {
      const { error: removeError } = await client.rpc('remove_project_collaborator', { p_project_id: activeProject.id, p_user_id: button.dataset.user });
      if (removeError) status(removeError.message, true);
      else { status('Collaborator removed.'); await loadMembers(); await refreshProjects(); }
    }));
  }

  document.addEventListener('focusout', event => {
    if (event.target === $('#project-code') || event.target === $('#project-title')) refreshProjects();
  });

  window.addEventListener('loopwise:projects-auth', async event => {
    client = event.detail?.client || null;
    session = event.detail?.session || null;
    if (shareToken) {
      if (!client) return status('Project sharing needs Supabase configuration.', true);
      await loadSharedProject();
      return;
    }
    $('#projects-management').hidden = false;
    $('#shared-project-view').hidden = true;
    if (!session) {
      status('Sign in to create, save, and collaborate on projects. Public project links remain viewable without an account.');
      $('#project-list').innerHTML = '<p class="project-muted">Sign in using the button at the top of the page to open your projects workspace.</p>';
      return;
    }
    await refreshProjects();
  });

  $('#project-back-to-list').addEventListener('click', () => { $('#project-editor').hidden = true; activeProject = null; });
  window.setInterval(() => { if (session && !shareToken) refreshProjects(); }, 6000);
  if (!window.LOOPWISE_CONFIG?.supabaseUrl || !window.LOOPWISE_CONFIG?.supabaseAnonKey) status('Configure Supabase to save, share, and collaborate on projects.');
})();
