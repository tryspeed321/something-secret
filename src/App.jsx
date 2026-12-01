import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine, ArrowUpRight, Check, ChevronRight,
  ExternalLink, File, FileArchive, FileImage, FileText, Folder, FolderPlus,
  Link as LinkIcon, LoaderCircle, LogIn, LogOut, Menu, Plus, Search,
  ShieldCheck, Trash2, UploadCloud, X
} from 'lucide-react';
import { supabase, BUCKET } from './lib/supabase.js';

const emailForContact = 'zuhaib031555@gmail.com';

function fileIcon(name) {
  const ext = name?.split('.').pop()?.toLowerCase();
  if (['zip','rar','7z'].includes(ext)) return <FileArchive />;
  if (['png','jpg','jpeg','gif','webp'].includes(ext)) return <FileImage />;
  if (['pdf','doc','docx','txt'].includes(ext)) return <FileText />;
  return <File />;
}

export default function App() {
  const [folders, setFolders] = useState([]);
  const [resources, setResources] = useState([]);
  const [currentFolder, setCurrentFolder] = useState(null);
  const [view, setView] = useState('Home');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [contentError, setContentError] = useState('');
  const [notice, setNotice] = useState('');
  const [session, setSession] = useState(null);
  const [adminUserId, setAdminUserId] = useState(null);
  const [showLogin, setShowLogin] = useState(false);
  const [showFolderForm, setShowFolderForm] = useState(false);
  const [showResourceForm, setShowResourceForm] = useState(false);
  const [search, setSearch] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);

  const [loginEmail, setLoginEmail] = useState(emailForContact);
  const [loginPassword, setLoginPassword] = useState('');
  const [folderName, setFolderName] = useState('');
  const [folderDescription, setFolderDescription] = useState('');
  const [dailySeries, setDailySeries] = useState(false);
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceDescription, setResourceDescription] = useState('');
  const [resourceType, setResourceType] = useState('file');
  const [externalUrl, setExternalUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [editingResource, setEditingResource] = useState(null);
  const [editingFolder, setEditingFolder] = useState(null);

  const userId = session?.user.id;
  const isAdmin = Boolean(userId && userId === adminUserId);

  const parentFolders = useMemo(
    () => folders.filter(f => (f.parent_id || null) === (currentFolder?.id || null)),
    [folders, currentFolder]
  );
  const visibleResources = useMemo(() => {
    const list = resources.filter(r => r.folder_id === (currentFolder?.id || null));
    if (!search.trim()) return list;
    return list.filter(r => `${r.title} ${r.description || ''}`.toLowerCase().includes(search.toLowerCase()));
  }, [resources, currentFolder, search]);

  async function loadContent() {
    if (!supabase) return;
    setBusy(true); setError(''); setContentError('');
    const failureMessage = 'The library couldn’t be loaded. Please reload the page to try again.';
    try {
      const [foldersResult, resourcesResult] = await Promise.all([
        supabase.from('folders').select('*').eq('is_published', true).order('sort_order'),
        supabase.from('resources').select('*').eq('is_published', true).order('sort_order')
      ]);
      if (!foldersResult.error) setFolders(foldersResult.data || []);
      if (!resourcesResult.error) setResources(resourcesResult.data || []);
      if (foldersResult.error || resourcesResult.error) setContentError(failureMessage);
    } catch {
      setContentError(failureMessage);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!supabase) return;
    loadContent();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !userId) return;
    let active = true;

    async function checkAdmin() {
      try {
        const { data, error: adminError } = await supabase
          .from('admin_users').select('user_id').eq('user_id', userId).maybeSingle();
        if (adminError) throw adminError;
        if (active) setAdminUserId(data ? userId : null);
      } catch {
        if (active) {
          setAdminUserId(null);
          setError('Admin access couldn’t be verified. Please reload the page to try again.');
        }
      }
    }

    checkAdmin();
    return () => { active = false; };
  }, [userId]);

  function message(text) {
    setNotice(text);
    window.setTimeout(() => setNotice(''), 3500);
  }

  async function login(e) {
    e.preventDefault(); setBusy(true); setError('');
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: loginPassword });
    setBusy(false);
    if (error) setError(error.message);
    else { setShowLogin(false); setLoginPassword(''); message('Admin login successful.'); }
  }

  async function logout() {
    const { error } = await supabase.auth.signOut();
    if (error) { setError(error.message); return; }
    setAdminUserId(null); setSession(null); message('Logged out.');
  }

  async function saveFolder(e) {
    e.preventDefault();
    if (!isAdmin) return;
    setBusy(true); setError('');
    const payload = {
      name: folderName.trim(), description: folderDescription.trim(),
      parent_id: currentFolder?.id || null, is_daily_series: dailySeries,
      is_published: true
    };
    const result = editingFolder
      ? await supabase.from('folders').update(payload).eq('id', editingFolder.id)
      : await supabase.from('folders').insert(payload);
    setBusy(false);
    if (result.error) setError(result.error.message);
    else {
      setShowFolderForm(false); setFolderName(''); setFolderDescription('');
      setDailySeries(false); setEditingFolder(null); await loadContent(); message('Folder saved.');
    }
  }

  async function saveResource(e) {
    e.preventDefault();
    if (!isAdmin || !currentFolder) return;
    setBusy(true); setError('');
    let filePath = editingResource?.file_path || null;
    let fileName = editingResource?.file_name || null;
    let fileSize = editingResource?.file_size || null;
    let mimeType = editingResource?.mime_type || null;
    if (resourceType === 'file' && selectedFile) {
      const safeName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      filePath = `${currentFolder.id}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from(BUCKET).upload(filePath, selectedFile, { upsert: false });
      if (uploadError) { setBusy(false); setError(uploadError.message); return; }
      fileName = selectedFile.name; fileSize = selectedFile.size; mimeType = selectedFile.type || 'application/octet-stream';
    }
    const payload = {
      folder_id: currentFolder.id, title: resourceTitle.trim(),
      description: resourceDescription.trim(), resource_type: resourceType,
      file_path: resourceType === 'file' ? filePath : null,
      file_name: resourceType === 'file' ? fileName : null,
      file_size: resourceType === 'file' ? fileSize : null,
      mime_type: resourceType === 'file' ? mimeType : null,
      external_url: resourceType === 'link' ? externalUrl.trim() : null,
      is_published: true
    };
    const result = editingResource
      ? await supabase.from('resources').update(payload).eq('id', editingResource.id)
      : await supabase.from('resources').insert(payload);
    setBusy(false);
    if (result.error) setError(result.error.message);
    else {
      setShowResourceForm(false); resetResourceForm(); await loadContent(); message('Resource saved.');
    }
  }

  function resetResourceForm() {
    setResourceTitle(''); setResourceDescription(''); setResourceType('file');
    setExternalUrl(''); setSelectedFile(null); setEditingResource(null);
  }

  async function deleteResource(resource) {
    if (!isAdmin || !window.confirm(`Delete "${resource.title}"?`)) return;
    setBusy(true);
    if (resource.file_path) await supabase.storage.from(BUCKET).remove([resource.file_path]);
    const { error } = await supabase.from('resources').delete().eq('id', resource.id);
    setBusy(false);
    if (error) setError(error.message); else { await loadContent(); message('Resource deleted.'); }
  }

  async function deleteFolder(folder) {
    if (!isAdmin || !window.confirm(`Delete folder "${folder.name}" and its contents?`)) return;
    setBusy(true);
    const descendants = folders.filter(f => f.parent_id === folder.id).map(f => f.id);
    const ids = [folder.id, ...descendants];
    const related = resources.filter(r => ids.includes(r.folder_id));
    const paths = related.map(r => r.file_path).filter(Boolean);
    if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
    const { error } = await supabase.from('folders').delete().eq('id', folder.id);
    setBusy(false);
    if (error) setError(error.message); else { await loadContent(); message('Folder deleted.'); }
  }

  async function renameResource(resource) {
    const next = window.prompt('New resource title:', resource.title);
    if (!next?.trim()) return;
    const { error } = await supabase.from('resources').update({ title: next.trim() }).eq('id', resource.id);
    if (error) setError(error.message); else { await loadContent(); message('Title updated.'); }
  }

  async function renameFolder(folder) {
    const next = window.prompt('New folder name:', folder.name);
    if (!next?.trim()) return;
    const { error } = await supabase.from('folders').update({ name: next.trim() }).eq('id', folder.id);
    if (error) setError(error.message); else { await loadContent(); message('Folder renamed.'); }
  }

  async function openResource(resource) {
    if (resource.resource_type === 'link') {
      window.open(resource.external_url, '_blank', 'noopener,noreferrer');
    } else if (resource.file_path) {
      const { data } = supabase.storage.from(BUCKET).getPublicUrl(resource.file_path);
      window.open(data.publicUrl, '_blank', 'noopener,noreferrer');
    }
  }

  const nav = ['Home', 'Get Sources', 'Easy Access', 'Links', 'Contact'];
  const currentPath = [];
  let cursor = currentFolder;
  while (cursor) { currentPath.unshift(cursor); cursor = folders.find(f => f.id === cursor.parent_id); }

  const libraryError = supabase ? contentError : 'The library is temporarily unavailable. Please try again later.';
  const errorAlert = error && <div className="alert error" role="alert">{error}</div>;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" onClick={() => {setCurrentFolder(null);setView('Home')}}>
          <span className="brand-icon">S</span><span><b>SOMETHING<span>SECRETS</span></b><small>BY KAISER CONFIGS</small></span>
        </a>
        <button className="menu-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Menu" aria-expanded={mobileMenu} aria-controls="site-nav"><Menu /></button>
        <nav id="site-nav" className={mobileMenu ? 'nav open' : 'nav'}>
          {nav.map(n => <button key={n} className={view === n ? 'nav-link active' : 'nav-link'} onClick={() => {setView(n);setCurrentFolder(null);setMobileMenu(false)}}>{n}</button>)}
        </nav>
        <button className="admin-entry" disabled={!supabase} onClick={() => {
          setError('');
          if (isAdmin) logout();
          else setShowLogin(true);
        }}>
          {isAdmin ? <><LogOut size={16}/> Logout</> : <><ShieldCheck size={16}/> Admin</>}
        </button>
      </header>

      <main>
        {view === 'Home' && !currentFolder && <section className="hero">
          <div className="hero-glow"></div><p className="eyebrow"><span className="red-dot"></span> THE DIGITAL RESOURCE VAULT</p>
          <h1>Discover the<br/><em>hidden resources.</em></h1>
          <p className="hero-copy">A carefully organized library of useful files, tools, guides and links — all in one place.</p>
          <button className="primary-btn" onClick={() => setView('Get Sources')}>Explore library <ArrowDownToLine size={17}/></button>
          <div className="hero-foot"><span>CURATED RESOURCES</span><span>PUBLIC ACCESS · NO SIGN-UP</span></div>
        </section>}

        {view === 'Contact' ? <section className="content-section narrow"><p className="eyebrow">GET IN TOUCH</p><h2>Contact <em>us.</em></h2><p>Questions, suggestions or resource requests? Reach out to us.</p><a className="contact-link" href={`mailto:${emailForContact}`}>{emailForContact} <ArrowUpRight size={17}/></a></section> :
        view === 'Links' ? <section className="content-section"><p className="eyebrow">QUICK ACCESS</p><h2>Useful <em>links.</em></h2><p>External links added by the administrator will appear inside their folders.</p></section> :
        view !== 'Contact' && <section className="content-section">
          <div className="section-head">
            <div><p className="eyebrow">{currentFolder ? 'BROWSING LIBRARY' : 'EXPLORE THE COLLECTION'}</p><h2>{currentFolder ? currentFolder.name : view === 'Easy Access' ? <>Easy <em>Access.</em></> : view === 'Get Sources' ? <>Get <em>Sources.</em></> : <>Daily <em>Series.</em></>}</h2></div>
            {isAdmin && <div className="admin-actions"><button className="outline-btn" onClick={() => {setEditingFolder(null);setFolderName('');setFolderDescription('');setDailySeries(false);setShowFolderForm(true)}}><FolderPlus size={16}/> New folder</button>{currentFolder && <button className="primary-btn small" onClick={() => {resetResourceForm();setShowResourceForm(true)}}><Plus size={16}/> Add resource</button>}</div>}
          </div>
          {currentFolder && <div className="breadcrumbs"><button onClick={() => setCurrentFolder(null)}>Home</button>{currentPath.map(p => <span key={p.id}><ChevronRight size={14}/><button onClick={() => setCurrentFolder(p)}>{p.name}</button></span>)}</div>}
          {!currentFolder && <div className="toolbar"><div className="searchbox"><Search size={17}/><input placeholder="Search resources and folders..." value={search} onChange={e => setSearch(e.target.value)}/></div><span>{folders.length} FOLDERS · {resources.length} RESOURCES</span></div>}
          {busy && <p className="loading"><LoaderCircle className="spin"/> Loading library...</p>}
          {libraryError && <div className="alert error" role="alert">{libraryError}</div>}
          {!showLogin && !showFolderForm && !showResourceForm && errorAlert}
          <div className="folder-grid">
            {parentFolders.filter(f => view !== 'Home' || !f.is_daily_series).filter(f => view !== 'Easy Access' || !f.is_daily_series).map(folder => <article className="folder-card" key={folder.id}>
              <button className="folder-main" onClick={() => setCurrentFolder(folder)}><span className="folder-icon"><Folder/></span><span className="folder-info"><b>{folder.name}</b><small>{folder.description || 'Open collection'}</small></span><ChevronRight className="chev"/></button>
              {isAdmin && <div className="card-admin"><button onClick={() => renameFolder(folder)}>Rename</button><button onClick={() => deleteFolder(folder)}><Trash2 size={13}/> Delete</button></div>}
            </article>)}
          </div>
          {parentFolders.length === 0 && visibleResources.length === 0 && !busy && !libraryError && <div className="empty"><Folder size={28}/><b>Nothing here yet</b><span>New resources will appear here when published.</span></div>}
          {visibleResources.length > 0 && <><div className="subheading"><span>AVAILABLE RESOURCES</span><i></i></div><div className="resource-list">
            {visibleResources.map(r => <article className="resource-card" key={r.id}>
              <div className="resource-type">{r.resource_type === 'link' ? <LinkIcon/> : fileIcon(r.file_name)}</div>
              <div className="resource-info"><b>{r.title}</b><small>{r.description || r.file_name || (r.resource_type === 'link' ? 'External link' : 'Download resource')}</small></div>
              <button className="open-resource" onClick={() => openResource(r)} aria-label="Open resource">{r.resource_type === 'link' ? <ExternalLink/> : <ArrowDownToLine/>}</button>
              {isAdmin && <div className="resource-admin"><button onClick={() => renameResource(r)}>Rename</button><button onClick={() => deleteResource(r)}><Trash2 size={13}/></button></div>}
            </article>)}
          </div></>}
        </section>}
        <section className="daily-strip"><div><p className="eyebrow">UPDATED COLLECTIONS</p><h3>Daily <em>Series</em></h3><p>Fresh additions, organized for easy access.</p></div><button onClick={() => {setView('Home');setCurrentFolder(null)}}>Back to home <ArrowUpRight size={16}/></button></section>
      </main>
      <footer><div className="footer-brand">SOMETHING <span>SECRETS</span></div><span>© KAISER CONFIGS</span><a href={`mailto:${emailForContact}`}>{emailForContact}</a></footer>

      {showLogin && <div className="modal-backdrop" onClick={() => setShowLogin(false)}><form className="modal" onSubmit={login} onClick={e => e.stopPropagation()}><button type="button" className="modal-close" onClick={() => setShowLogin(false)}><X/></button><p className="eyebrow">RESTRICTED ACCESS</p><h2>Admin <em>login.</em></h2><label>Email<input type="email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} required/></label><label>Password<input type="password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} required/></label>{errorAlert}<button className="primary-btn full" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'} <LogIn size={16}/></button></form></div>}

      {showFolderForm && <div className="modal-backdrop" onClick={() => setShowFolderForm(false)}><form className="modal" onSubmit={saveFolder} onClick={e => e.stopPropagation()}><button type="button" className="modal-close" onClick={() => setShowFolderForm(false)}><X/></button><p className="eyebrow">LIBRARY MANAGEMENT</p><h2>New <em>folder.</em></h2><label>Folder name<input value={folderName} onChange={e => setFolderName(e.target.value)} required/></label><label>Description<textarea value={folderDescription} onChange={e => setFolderDescription(e.target.value)}/></label><label className="check-label"><input type="checkbox" checked={dailySeries} onChange={e => setDailySeries(e.target.checked)}/> Add to Daily Series</label>{errorAlert}<button className="primary-btn full" disabled={busy}>Save folder <Check size={16}/></button></form></div>}

      {showResourceForm && <div className="modal-backdrop" onClick={() => setShowResourceForm(false)}><form className="modal" onSubmit={saveResource} onClick={e => e.stopPropagation()}><button type="button" className="modal-close" onClick={() => setShowResourceForm(false)}><X/></button><p className="eyebrow">ADD TO {currentFolder?.name?.toUpperCase()}</p><h2>New <em>resource.</em></h2><label>Resource title<input value={resourceTitle} onChange={e => setResourceTitle(e.target.value)} required/></label><label>Description<textarea value={resourceDescription} onChange={e => setResourceDescription(e.target.value)}/></label><label>Resource type<select value={resourceType} onChange={e => setResourceType(e.target.value)}><option value="file">Upload a file</option><option value="link">External link</option></select></label>{resourceType === 'file' ? <label>Choose file<input type="file" onChange={e => setSelectedFile(e.target.files?.[0] || null)} required={!editingResource}/></label> : <label>External URL<input type="url" value={externalUrl} onChange={e => setExternalUrl(e.target.value)} placeholder="https://..." required/></label>}{errorAlert}<button className="primary-btn full" disabled={busy}>{busy ? 'Saving...' : 'Publish resource'} <UploadCloud size={16}/></button></form></div>}
      {notice && <div className="toast"><Check size={16}/>{notice}</div>}
    </div>
  );
}
