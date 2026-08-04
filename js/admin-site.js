// =============================================
// admin-site.js — Settings, categories, subtopics
// =============================================

async function loadCats() { [S.cats, S.subs] = await Promise.all([dbAll('categories', 'sort_order'), dbAll('subtopics', 'sort_order')]); renderCats(); }

function renderCats() {
  const sm = {};
  S.subs.forEach(s => { if (!sm[s.category_id]) sm[s.category_id] = []; sm[s.category_id].push(s); });
  Object.values(sm).forEach(arr => arr.sort((a, b) => a.sort_order - b.sort_order));
  const isSpecial = ['downloads', 'glossary', 'faqs', 'about'];
  document.getElementById('cats-area').innerHTML = S.cats.map(c => {
    const subs = sm[c.id] || [];
    const lk = c.system_locked; const sp = isSpecial.includes(c.type);
    let sHtml = subs.length
      ? subs.map(s => '<div class="sub-card' + (s.hidden ? '" style="opacity:.6' : '') + '"><div class="sub-card-left">' +
        '<span class="eye-icon ' + (s.hidden ? 'off' : 'on') + '" onclick="togHideSub(\'' + s.id + '\',' + !s.hidden + ')">' + (s.hidden ? '👁‍🗨' : '👁') + '</span>' +
        '<strong style="font-size:.85rem">' + s.title + '</strong>' + (s.system_locked ? ' <span class="tag tag-lk">🔒</span>' : '') +
        '</div><div style="display:flex;gap:4px">' +
        '<div style="display:flex;gap:2px"><button class="btn btn-s btn-o" onclick="moveSub(\'' + s.id + '\',-1)">↑</button><button class="btn btn-s btn-o" onclick="moveSub(\'' + s.id + '\',1)">↓</button></div>' +
        (s.system_locked ? '' : '<button class="btn btn-s btn-o" onclick="editSub(\'' + s.id + '\')">Edit</button><button class="btn btn-s btn-d" onclick="delSub(\'' + s.id + '\')">Del</button>') +
        '</div></div>').join('')
      : '<p style="color:var(--t2);font-size:.78rem;padding:8px 0">No subtopics</p>';
    return '<div class="card' + (c.hidden ? '" style="opacity:.7' : '') + '"><div class="card-hd"><h2>' +
      '<span class="eye-icon ' + (c.hidden ? 'off' : 'on') + '" onclick="togHideCat(\'' + c.id + '\',' + !c.hidden + ')">' + (c.hidden ? '👁‍🗨' : '👁') + '</span> ' +
      c.title + ' <span class="tag">' + c.id + '</span> <span class="tag">' + c.type + '</span>' +
      (lk ? ' <span class="tag tag-lk">🔒</span>' : '') +
      (c.hidden ? ' <span class="tag tag-hid">Hidden</span>' : ' <span class="tag tag-vis">Visible</span>') +
      '</h2><div style="display:flex;gap:4px;flex-wrap:wrap">' +
      '<div style="display:flex;gap:2px"><button class="btn btn-s btn-o" onclick="moveCat(\'' + c.id + '\',-1)">↑</button><button class="btn btn-s btn-o" onclick="moveCat(\'' + c.id + '\',1)">↓</button></div>' +
      (sp ? '' : '<button class="btn btn-s btn-o" onclick="editCat(\'' + c.id + '\')">Edit</button><button class="btn btn-s btn-d" onclick="delCat(\'' + c.id + '\')">Del</button><button class="btn btn-s btn-p" onclick="newSub(\'' + c.id + '\')">+ Subtopic</button>') +
      '</div></div><div style="margin-top:8px">' + sHtml + '</div></div>';
  }).join('');
}

function newCat() {
  openModal('<h2>New Category</h2><div class="fg"><label>ID <span class="req">*</span></label><input class="fc" id="nc-id" placeholder="e.g. technology"></div>' +
    '<div class="fg"><label>Title <span class="req">*</span></label><input class="fc" id="nc-title"></div>' +
    '<div class="fg"><label>Icon</label><input class="fc" id="nc-icon" value="edit"></div>' +
    '<div class="fg"><label>Description</label><input class="fc" id="nc-desc"></div>' +
    '<div class="m-act"><button class="btn btn-o" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="saveNewCat()">Create</button></div>');
}
async function saveNewCat() {
  const id = vR('nc-id', 'ID'); if (!id) return;
  const title = vR('nc-title', 'Title'); if (!title) return;
  if (S.cats.find(c => c.id === id)) { toast('ID exists', 'err'); return; }
  await dbUpsert('categories', { id, title, icon: v('nc-icon') || 'edit', description: v('nc-desc'), type: 'blog', sort_order: S.cats.length + 1, hidden: false, system_locked: false });
  toast('Created!'); closeModal(); loadCats();
}
function editCat(id) {
  const c = S.cats.find(x => x.id === id); if (!c || c.system_locked) return;
  openModal('<h2>Edit Category</h2><div class="fg"><label>ID</label><input class="fc" value="' + c.id + '" readonly></div>' +
    '<div class="fg"><label>Title</label><input class="fc" id="ec-title" value="' + c.title + '"></div>' +
    '<div class="fg"><label>Icon</label><input class="fc" id="ec-icon" value="' + (c.icon || '') + '"></div>' +
    '<div class="fg"><label>Description</label><input class="fc" id="ec-desc" value="' + (c.description || '') + '"></div>' +
    '<div class="m-act"><button class="btn btn-o" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="saveCat(\'' + c.id + '\')">Save</button></div>');
}
async function saveCat(id) { const title = vR('ec-title', 'Title'); if (!title) return; await dbUpsert('categories', { id, title, icon: v('ec-icon'), description: v('ec-desc') }); toast('Saved!'); closeModal(); loadCats(); }
async function delCat(id) { if (!confirm('Delete category and all subtopics?')) return; await dbDelete('categories', id); toast('Deleted'); loadCats(); }
async function togHideCat(id, on) { await dbUpdate('categories', id, { hidden: on }); toast(on ? 'Hidden' : 'Visible'); loadCats(); }
async function moveCat(id, dir) {
  const sorted = [...S.cats].sort((a, b) => a.sort_order - b.sort_order);
  const idx = sorted.findIndex(c => c.id === id); if (idx < 0) return;
  const swap = idx + dir; if (swap < 0 || swap >= sorted.length) return;
  await Promise.all([dbUpdate('categories', sorted[idx].id, { sort_order: sorted[swap].sort_order }), dbUpdate('categories', sorted[swap].id, { sort_order: sorted[idx].sort_order })]);
  toast('Moved'); loadCats();
}
function newSub(catId) {
  openModal('<h2>New Subtopic</h2><div class="fg"><label>ID <span class="req">*</span></label><input class="fc" id="ns-id" placeholder="e.g. web-dev"></div>' +
    '<div class="fg"><label>Title <span class="req">*</span></label><input class="fc" id="ns-title"></div>' +
    '<div class="fg"><label>Description</label><input class="fc" id="ns-desc"></div>' +
    '<div class="m-act"><button class="btn btn-o" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="saveNewSub(\'' + catId + '\')">Create</button></div>');
}
async function saveNewSub(catId) {
  const id = vR('ns-id', 'ID'); if (!id) return;
  const title = vR('ns-title', 'Title'); if (!title) return;
  if (S.subs.find(s => s.id === id)) { toast('ID exists', 'err'); return; }
  const max = S.subs.filter(s => s.category_id === catId).reduce((m, s) => Math.max(m, s.sort_order), 0);
  await dbUpsert('subtopics', { id, category_id: catId, title, description: v('ns-desc'), type: 'blog', sort_order: max + 1, hidden: false, system_locked: false });
  toast('Created!'); closeModal(); loadCats();
}
function editSub(id) {
  const s = S.subs.find(x => x.id === id); if (!s || s.system_locked) return;
  openModal('<h2>Edit Subtopic</h2><div class="fg"><label>ID</label><input class="fc" value="' + s.id + '" readonly></div>' +
    '<div class="fg"><label>Title</label><input class="fc" id="es-title" value="' + s.title + '"></div>' +
    '<div class="fg"><label>Description</label><input class="fc" id="es-desc" value="' + (s.description || '') + '"></div>' +
    '<div class="m-act"><button class="btn btn-o" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="saveEditSub(\'' + s.id + '\')">Save</button></div>');
}
async function saveEditSub(id) { const title = vR('es-title', 'Title'); if (!title) return; await dbUpdate('subtopics', id, { title, description: v('es-desc') }); toast('Saved!'); closeModal(); loadCats(); }
async function delSub(id) { if (S.subs.find(s => s.id === id)?.system_locked) return; if (!confirm('Delete?')) return; await dbDelete('subtopics', id); toast('Deleted'); loadCats(); }
async function togHideSub(id, on) { await dbUpdate('subtopics', id, { hidden: on }); toast(on ? 'Hidden' : 'Visible'); loadCats(); }
async function moveSub(id, dir) {
  const s = S.subs.find(x => x.id === id); if (!s) return;
  const siblings = S.subs.filter(x => x.category_id === s.category_id).sort((a, b) => a.sort_order - b.sort_order);
  const idx = siblings.findIndex(x => x.id === id); const swap = idx + dir;
  if (swap < 0 || swap >= siblings.length) return;
  await Promise.all([dbUpdate('subtopics', siblings[idx].id, { sort_order: siblings[swap].sort_order }), dbUpdate('subtopics', siblings[swap].id, { sort_order: siblings[idx].sort_order })]);
  toast('Moved'); loadCats();
}

// SETTINGS
async function loadSettings() {
  const sd = await dbGet('site_settings', 1); if (!sd) return;
  const site = sd.site || {}, themes = sd.themes || {}, seo = sd.seo || {}, social = sd.social || {}, footer = sd.footer || {}, contact = sd.contact || {};
  const lt = themes.light || {}, dk = themes.dark || {};
  document.getElementById('settings-area').innerHTML =
    '<div class="card"><h2 style="margin-bottom:16px">Web3Forms <span style="font-weight:400;font-size:.75rem;color:var(--t2)">— Required for password recovery</span></h2>' +
    '<div class="fg"><label>Web3Forms Access Key</label><input class="fc" id="s-w3f" value="' + (contact.web3forms_key || '') + '" placeholder="Enter your Web3Forms key"></div>' +
    '<div class="fg"><label>Admin Email <span style="font-weight:400;font-size:.7rem;color:var(--t2)">— Where recovery emails go</span></label><input class="fc" type="email" id="s-email" value="' + (contact.email || '') + '" placeholder="admin@email.com"></div></div>' +
    '<div class="card"><h2 style="margin-bottom:16px">Site Information</h2>' +
    '<div class="ir"><div class="fg"><label>Site Name <span class="req">*</span></label><input class="fc" id="s-name" value="' + (site.name || '') + '"></div><div class="fg"><label>Tagline</label><input class="fc" id="s-tag" value="' + (site.tagline || '') + '"></div></div>' +
    '<div class="fg"><label>Description</label><textarea class="fc" id="s-desc">' + (site.description || '') + '</textarea></div>' +
    uploadUI('s-logo', 'site-assets', 'Logo', site.logo, 'image/*') +
    uploadUI('s-favicon', 'site-assets', 'Favicon', site.favicon, 'image/*') +
    uploadUI('s-hero', 'site-assets', 'Hero Background', site.hero_image, 'image/*') +
    '<div class="ir"><div class="fg"><label>Hero Title</label><input class="fc" id="s-ht" value="' + (site.hero_title || '') + '"></div><div class="fg"><label>Hero Subtitle</label><input class="fc" id="s-hs" value="' + (site.hero_subtitle || '') + '"></div></div></div>' +
    '<div class="card"><h2 style="margin-bottom:16px">Theme Colors</h2><p style="font-size:.8rem;color:var(--t2);margin-bottom:12px">Light</p><div class="color-row"><div class="fg"><label>Primary</label><input type="color" id="c-lp" value="' + (lt.primary || '#3b82f6') + '"></div><div class="fg"><label>Accent</label><input type="color" id="c-la" value="' + (lt.accent || '#f59e0b') + '"></div><div class="fg"><label>Background</label><input type="color" id="c-lb" value="' + (lt.background || '#ffffff') + '"></div><div class="fg"><label>Surface</label><input type="color" id="c-lsf" value="' + (lt.surface || '#f8fafc') + '"></div><div class="fg"><label>Text</label><input type="color" id="c-lt" value="' + (lt.text || '#1e293b') + '"></div></div><p style="font-size:.8rem;color:var(--t2);margin:16px 0 12px">Dark</p><div class="color-row"><div class="fg"><label>Primary</label><input type="color" id="c-dp" value="' + (dk.primary || '#60a5fa') + '"></div><div class="fg"><label>Accent</label><input type="color" id="c-da" value="' + (dk.accent || '#fbbf24') + '"></div><div class="fg"><label>Background</label><input type="color" id="c-db" value="' + (dk.background || '#0f172a') + '"></div><div class="fg"><label>Surface</label><input type="color" id="c-dsf" value="' + (dk.surface || '#1e293b') + '"></div><div class="fg"><label>Text</label><input type="color" id="c-dt" value="' + (dk.text || '#f1f5f9') + '"></div></div></div>' +
    '<div class="card"><h2 style="margin-bottom:16px">Social Links</h2><div class="ir"><div class="fg"><label>Twitter</label><input class="fc" id="s-tw" value="' + (social.twitter || '') + '" placeholder="https://twitter.com/..."></div><div class="fg"><label>Facebook</label><input class="fc" id="s-fb" value="' + (social.facebook || '') + '" placeholder="https://facebook.com/..."></div><div class="fg"><label>LinkedIn</label><input class="fc" id="s-li" value="' + (social.linkedin || '') + '" placeholder="https://linkedin.com/..."></div></div><div class="ir"><div class="fg"><label>Instagram</label><input class="fc" id="s-ig" value="' + (social.instagram || '') + '" placeholder="https://instagram.com/..."></div><div class="fg"><label>YouTube</label><input class="fc" id="s-yt" value="' + (social.youtube || '') + '" placeholder="https://youtube.com/..."></div></div></div>' +
    '<div class="card"><h2 style="margin-bottom:16px">SEO</h2><div class="ir"><div class="fg"><label>SEO Title</label><input class="fc" id="s-seo-t" value="' + (seo.title || '') + '"></div><div class="fg"><label>SEO Description</label><input class="fc" id="s-seo-d" value="' + (seo.description || '') + '"></div></div><div class="fg"><label>Keywords</label><input class="fc" id="s-seo-k" value="' + (seo.keywords || '') + '"></div></div>' +
    '<div class="card"><h2 style="margin-bottom:16px">Footer</h2><div class="fg"><label>Copyright</label><input class="fc" id="s-copy" value="' + (footer.copyright || '') + '"></div></div>' +
    '<button class="btn btn-p" onclick="saveSettings()" style="margin-top:8px">Save All Settings</button>';
}

async function saveSettings() {
  if (!vR('s-name', 'Site Name')) return;
  await dbUpsert('site_settings', {
    id: 1,
    site: { name: v('s-name'), tagline: v('s-tag'), description: v('s-desc'), logo: getUploadUrl('s-logo'), favicon: getUploadUrl('s-favicon'), hero_image: getUploadUrl('s-hero'), hero_title: v('s-ht'), hero_subtitle: v('s-hs') },
    themes: { light: { primary: v('c-lp'), secondary: '#60a5fa', accent: v('c-la'), background: v('c-lb'), surface: v('c-lsf'), text: v('c-lt'), text_secondary: '#64748b', border: '#e2e8f0' }, dark: { primary: v('c-dp'), secondary: '#93c5fd', accent: v('c-da'), background: v('c-db'), surface: v('c-dsf'), text: v('c-dt'), text_secondary: '#94a3b8', border: '#334155' } },
    seo: { title: v('s-seo-t'), description: v('s-seo-d'), keywords: v('s-seo-k') },
    social: { twitter: v('s-tw'), facebook: v('s-fb'), linkedin: v('s-li'), instagram: v('s-ig'), youtube: v('s-yt') },
    footer: { copyright: v('s-copy') },
    contact: { email: v('s-email'), web3forms_key: v('s-w3f') }
  });
  toast('Settings saved!');
}
