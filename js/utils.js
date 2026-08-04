// =============================================
// utils.js — Shared state, DB helpers, UI helpers
// =============================================

const S = {
  db: null,
  pageSize: 10,
  pages: {},
  quill: null,
  profile: null,
  userId: null,
  posts: [],
  authors: [],
  cats: [],
  subs: []
};

// DB HELPERS
async function dbAll(table, col, asc) {
  if (!S.db) return [];
  try {
    let q = S.db.from(table).select('*');
    if (col) q = q.order(col, { ascending: asc !== false });
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  } catch (e) { return []; }
}

async function dbGet(table, id) {
  if (!S.db) return null;
  try {
    const { data } = await S.db.from(table).select('*').eq('id', id).single();
    return data || null;
  } catch (e) { return null; }
}

async function dbGetByCol(table, col, val) {
  if (!S.db) return null;
  try {
    const { data } = await S.db.from(table).select('*').eq(col, val).single();
    return data || null;
  } catch (e) { return null; }
}

async function dbUpsert(table, row) {
  if (!S.db) return { error: { message: 'No DB' } };
  return await S.db.from(table).upsert(row);
}

async function dbUpdate(table, id, updates) {
  if (!S.db) return { error: { message: 'No DB' } };
  try {
    const { data, error } = await S.db.from(table).update(updates).eq('id', id).select();
    if (error) throw error;
    return { data };
  } catch (e) { return { error: { message: e.message } }; }
}

async function dbDelete(table, id, col) {
  if (!S.db) return { error: { message: 'No DB' } };
  let q = S.db.from(table).delete();
  return col ? await q.eq(col, id) : await q.eq('id', id);
}

// LOAD ALL
async function loadAll() {
  try {
    [S.posts, S.authors, S.cats, S.subs] = await Promise.all([
      dbAll('posts'), dbAll('authors', 'name'), dbAll('categories', 'sort_order'), dbAll('subtopics', 'sort_order')
    ]);
    S.posts.sort((a, b) => (a.created_at || a.published_date || '') < (b.created_at || b.published_date || '') ? 1 : -1);
    const conn = document.getElementById('conn');
    if (conn) { conn.textContent = 'Connected'; conn.className = 'badge b-ok'; }
  } catch (e) { console.error('loadAll:', e); }
}

// UI HELPERS
function isAdmin() { return S.profile?.account_type === 'admin'; }

function toast(msg, type) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast t-' + (type || 'ok') + ' on';
  setTimeout(() => el.classList.remove('on'), 4000);
}

function openModal(html) {
  document.getElementById('modal').innerHTML = html;
  document.getElementById('mbg').classList.add('open');
}

function closeModal() {
  document.getElementById('mbg').classList.remove('open');
  S.quill = null;
}

function v(id) { return document.getElementById(id)?.value.trim() || ''; }

function vR(id, label) {
  const val = v(id);
  if (!val) { document.getElementById(id)?.classList.add('fc-err'); toast(label + ' is required', 'err'); return null; }
  document.getElementById(id)?.classList.remove('fc-err');
  return val;
}

function tpv(id, btn) {
  const inp = document.getElementById(id);
  if (inp.type === 'password') { inp.type = 'text'; btn.textContent = '🙈'; }
  else { inp.type = 'password'; btn.textContent = '👁'; }
}

function toggleSidebar() {
  document.getElementById('sb').classList.toggle('on');
  document.getElementById('sb-ov').classList.toggle('on');
}

// PAGINATION
function paginate(arr, pageNum) {
  const total = arr.length;
  const totalPages = Math.ceil(total / S.pageSize) || 1;
  const start = (pageNum - 1) * S.pageSize;
  return { items: arr.slice(start, start + S.pageSize), total, totalPages, page: pageNum };
}

function renderPag(containerId, currentPage, totalPages, callbackName) {
  const el = document.getElementById(containerId);
  if (!el || totalPages <= 1) { if (el) el.innerHTML = ''; return; }
  let h = '<button ' + (currentPage <= 1 ? 'disabled' : '') + ' onclick="' + callbackName + '(' + (currentPage - 1) + ')">‹</button>';
  for (let i = 1; i <= totalPages; i++)
    h += '<button class="' + (i === currentPage ? 'on' : '') + '" onclick="' + callbackName + '(' + i + ')">' + i + '</button>';
  h += '<button ' + (currentPage >= totalPages ? 'disabled' : '') + ' onclick="' + callbackName + '(' + (currentPage + 1) + ')">›</button>';
  el.innerHTML = h;
}

// FILE UPLOAD
function uploadUI(fieldId, bucket, label, currentUrl, accept) {
  return '<div class="fg"><label>' + label + '</label>' +
    '<div class="ua" onclick="document.getElementById(\'uf-' + fieldId + '\').click()">' +
    '<input type="file" id="uf-' + fieldId + '" accept="' + (accept || 'image/*') + '" onchange="handleUpload(this,\'' + fieldId + '\',\'' + bucket + '\')">' +
    '<p style="font-size:.75rem;color:var(--t2)">📁 Click to upload</p><div id="up-' + fieldId + '"></div></div>' +
    '<div class="ir"><div class="fg" style="flex:1"><label style="font-size:.68rem">Or enter URL</label>' +
    '<input class="fc" id="uv-' + fieldId + '" value="' + (currentUrl || '') + '" placeholder="https://..."></div></div></div>';
}

async function handleUpload(input, fieldId, bucket) {
  if (!input.files[0]) return;
  const file = input.files[0];
  const preview = document.getElementById('up-' + fieldId);
  preview.innerHTML = '<p style="font-size:.7rem;color:var(--p)">Uploading...</p>';
  const ext = file.name.split('.').pop();
  const base = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9-_]/g, '-');
  const uid = Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  try {
    const { error } = await S.db.storage.from(bucket).upload(base + '-' + uid + '.' + ext, file);
    if (error) throw error;
    const { data } = S.db.storage.from(bucket).getPublicUrl(base + '-' + uid + '.' + ext);
    document.getElementById('uv-' + fieldId).value = data.publicUrl;
    preview.innerHTML = file.type.startsWith('image/')
      ? '<img src="' + data.publicUrl + '" class="up-img"><p style="font-size:.65rem;color:var(--ok)">✓ Uploaded</p>'
      : '<p style="font-size:.65rem;color:var(--ok)">✓ ' + file.name + '</p>';
  } catch (e) {
    preview.innerHTML = '<p style="font-size:.65rem;color:var(--dn)">Failed: ' + e.message + '</p>';
  }
}

function getUploadUrl(fieldId) {
  return document.getElementById('uv-' + fieldId)?.value.trim() || '';
}
