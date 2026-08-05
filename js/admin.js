// =============================================
// admin.js — Init, routing, sidebar, dashboard
// =============================================

document.addEventListener('DOMContentLoaded', function () {
  if (typeof ENV === 'undefined' || !ENV.SUPABASE_URL || ENV.SUPABASE_URL.includes('YOUR_PROJECT_ID')) {
    showLoginError('Configure env.js first.'); return;
  }
  waitForSDK();
});

function waitForSDK() {
  if (typeof window.supabase !== 'undefined') initDB();
  else setTimeout(waitForSDK, 200);
}

async function initDB() {
  try {
    S.db = window.supabase.createClient(ENV.SUPABASE_URL, ENV.SUPABASE_ANON_KEY);
    const { error } = await S.db.from('site_settings').select('id').limit(1);
    if (error) { showLoginError('DB error: ' + (error.message || 'Unknown')); return; }
    const { error: aErr } = await S.db.from('authors').select('id').limit(1);
    if (aErr) { showLoginError('Authors table missing. Run supabase-schema.sql.'); return; }
    if (await Auth.restoreSession()) { showAdmin(); return; }
    const { data: admins } = await S.db.from('authors').select('id').eq('account_type', 'admin').limit(1);
    if (!admins || admins.length === 0) showSetup();
  } catch (e) { showLoginError('Connection failed: ' + e.message); }
}

// SETUP
function showSetup() {
  document.getElementById('login-section').style.display = 'none';
  document.getElementById('setup-section').style.display = 'block';
}

async function handleSetup(e) {
  e.preventDefault();
  const username = v('setup-user').toLowerCase();
  const password = document.getElementById('setup-pass').value;
  const name = v('setup-name');
  if (!username || !password || !name) { showLoginError('All fields required.'); return; }
  if (password.length < 6) { showLoginError('Min 6 characters.'); return; }
  hideLoginError();
  const uname = username.toLowerCase().replace(/[^a-z0-9-_]/g, '-');
  const { data, error } = await Auth.createAuthor(uname);
  if (error) { showLoginError('Error: ' + error.message); return; }
  if (!data?.user) { showLoginError('Failed.'); return; }
  await S.db.from('authors').update({ account_type: 'admin', name: name, password_hash: await Auth.hashPassword(password) }).eq('id', data.user.id);
  const profile = await dbGet('authors', data.user.id);
  if (profile) { Auth.saveSession(profile); showAdmin(); }
  else showLoginError('Created. Refresh and try logging in.');
}

// LOGIN
async function handleLogin(e) {
  e.preventDefault();
  const username = v('login-user').toLowerCase();
  const password = document.getElementById('login-pass').value || '';
  if (!username) { showLoginError('Username required.'); return; }
  hideLoginError();
  const { error } = await Auth.signIn(username, password);
  if (error) { showLoginError(error.message); return; }
  showAdmin();
}

async function doLogout() { Auth.signOut(); location.reload(); }

// FORGOT PASSWORD
function showForgot() { document.getElementById('forgot-section').style.display = 'block'; }

async function handleForgot() {
  const email = v('forgot-email').toLowerCase();
  const msgEl = document.getElementById('forgot-msg');
  if (!email || !email.includes('@')) { msgEl.innerHTML = '<span style="color:var(--dn)">Enter a valid email.</span>'; return; }

  msgEl.innerHTML = '<span style="color:var(--t2)">Checking...</span>';

  const settings = await dbGet('site_settings', 1);
  const key = settings?.contact?.web3forms_key;
  const adminEmail = (settings?.contact?.email || '').toLowerCase();

  if (!key) { msgEl.innerHTML = '<span style="color:var(--dn)">Recovery not configured. Contact admin directly.</span>'; return; }

  if (adminEmail && email === adminEmail) {
    const { data: admins } = await S.db.from('authors').select('*').eq('account_type', 'admin').limit(1);
    if (!admins || !admins.length) { msgEl.innerHTML = '<span style="color:var(--dn)">Admin account not found.</span>'; return; }
    const admin = admins[0];
    const tempPw = Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-4).toUpperCase();
    const hash = await Auth.hashPassword(tempPw);
    await dbUpdate('authors', admin.id, { password_hash: hash });
    await fetch('https://api.web3forms.com/submit', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ access_key: key, subject: 'Password Recovery — Admin Account', email: adminEmail, message: 'Your temporary password is: ' + tempPw + '\n\nLog in and change it immediately.' })
    });
    msgEl.innerHTML = '<span style="color:var(--ok)">✓ Recovery email sent to ' + email + '. Check your inbox.</span>';
    document.getElementById('forgot-email').value = '';
    return;
  }

  const author = await dbGetByCol('authors', 'real_email', email);
  if (!author) { msgEl.innerHTML = '<span style="color:var(--dn)">No account found with this email.</span>'; return; }

  await fetch('https://api.web3forms.com/submit', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ access_key: key, subject: 'Password Reset Request — ' + author.name, email: email, message: 'Author "' + author.name + '" (username: ' + author.username + ') has requested a password reset.\n\nPlease reset their password from the admin panel.' })
  });
  msgEl.innerHTML = '<span style="color:var(--ok)">✓ Request sent. The admin will reset your password.</span>';
  document.getElementById('forgot-email').value = '';
}

// UI
function showLoginError(msg) { const el = document.getElementById('login-error'); if (el) { el.textContent = msg; el.classList.add('show'); } }
function hideLoginError() { const el = document.getElementById('login-error'); if (el) el.classList.remove('show'); }

function showAdmin() {
  document.getElementById('login-page').style.display = 'none';
  document.getElementById('admin-panel').style.display = 'block';
  buildSidebar();
  loadAll().then(() => go('dashboard'));
}

// SIDEBAR
function buildSidebar() {
  const name = S.profile?.name || S.profile?.username || '?';
  const ini = name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
  document.getElementById('sb-user').innerHTML =
    '<div class="sb-user-av">' + ini + '</div>' +
    '<div class="sb-user-info"><div class="sb-user-name">' + name + '</div>' +
    '<div class="sb-user-role">' + (isAdmin() ? 'Administrator' : 'Author') + '</div></div>' +
    '<button class="sb-logout" onclick="doLogout()">Logout</button>';
  let nav = '';
  if (isAdmin()) {
    nav = '<button class="nl on" onclick="go(\'dashboard\',this)">📊 Dashboard</button>' +
      '<button class="nl" onclick="go(\'settings\',this)">⚙️ Settings</button>' +
      '<button class="nl" onclick="go(\'posts\',this)">📝 All Posts</button>' +
      '<button class="nl" onclick="go(\'authors\',this)">👤 Authors</button>' +
      '<button class="nl" onclick="go(\'categories\',this)">📁 Categories</button>' +
      '<button class="nl" onclick="go(\'downloads\',this)">📥 Downloads</button>' +
      '<button class="nl" onclick="go(\'glossary\',this)">📖 Glossary</button>' +
      '<button class="nl" onclick="go(\'faqs\',this)">❓ FAQs</button>' +
      '<button class="nl" onclick="go(\'about\',this)">ℹ️ About</button>' +
      '<button class="nl" onclick="go(\'messages\',this)">💬 Messages</button>' +
      '<button class="nl" onclick="go(\'subscribers\',this)">📧 Subscribers</button>' +
      '<button class="nl" onclick="go(\'changepass\',this)">🔒 Password</button>';
  } else {
    nav = '<button class="nl on" onclick="go(\'posts\',this)">📝 My Posts</button>' +
      '<button class="nl" onclick="go(\'myprofile\',this)">👤 My Profile</button>' +
      '<button class="nl" onclick="go(\'changepass\',this)">🔒 Password</button>';
  }
  document.getElementById('sidebar-nav').innerHTML = nav;
}

// NAVIGATION
function go(name, el) {
  document.querySelectorAll('.pg').forEach(p => p.classList.remove('on'));
  document.querySelectorAll('.nl').forEach(a => a.classList.remove('on'));
  const pg = document.getElementById('pg-' + name);
  if (pg) pg.classList.add('on');
  if (el) el.classList.add('on');
  document.getElementById('sb').classList.remove('on');
  document.getElementById('sb-ov').classList.remove('on');
  const L = { dashboard: dash, settings: loadSettings, posts: loadPosts, authors: loadAuthors, categories: loadCats, downloads: loadDls, glossary: loadGloss, faqs: loadFaqs, about: loadAbout, messages: loadMsgs, subscribers: loadSubs, myprofile: loadMyProfile, changepass: loadChangePass };
  if (L[name]) L[name]();
}

// DASHBOARD
async function dash() {
  await loadAll();
  const [ps, au, dl, gl, fa, msg, sub, cat] = await Promise.all([
    dbAll('posts'), dbAll('authors'), dbAll('downloads'), dbAll('glossary'),
    dbAll('faqs'), dbAll('contact_messages'), dbAll('newsletter_subscribers'), dbAll('categories')
  ]);
  document.getElementById('dash-stats').innerHTML = [
    { n: ps.length, l: 'Posts' }, { n: au.length, l: 'Authors' },
    { n: cat.length, l: 'Categories' }, { n: dl.length, l: 'Downloads' },
    { n: gl.length, l: 'Glossary' }, { n: fa.length, l: 'FAQs' },
    { n: msg.filter(m => !m.is_read).length, l: 'Unread Msgs' },
    { n: sub.length, l: 'Subscribers' }
  ].map(s => '<div class="st"><div class="n">' + s.n + '</div><div class="l">' + s.l + '</div></div>').join('');
}

// CHANGE PASSWORD
function loadChangePass() {
  document.getElementById('changepass-area').innerHTML =
    '<p style="color:var(--t2);margin-bottom:16px">Min 6 characters.</p>' +
    '<div class="fg"><label>New Password</label><div class="pw-field"><input class="fc" type="password" id="cp-pw"><button type="button" class="pw-toggle" onclick="tpv(\'cp-pw\',this)">👁</button></div></div>' +
    '<div class="fg"><label>Confirm</label><input class="fc" type="password" id="cp-pw2"></div>' +
    '<button class="btn btn-p" onclick="changeMyPw()">Update Password</button>';
}

async function changeMyPw() {
  const pw = document.getElementById('cp-pw').value;
  const pw2 = document.getElementById('cp-pw2').value;
  if (!pw || pw.length < 6) { toast('Min 6 characters', 'err'); return; }
  if (pw !== pw2) { toast('Passwords differ', 'err'); return; }
  const { error } = await Auth.updatePassword(pw);
  if (error) { toast('Error', 'err'); return; }
  toast('Password changed!');
  document.getElementById('cp-pw').value = '';
  document.getElementById('cp-pw2').value = '';
}

// MY PROFILE
async function loadMyProfile() {
  if (!S.profile) return;
  const a = S.profile;
  document.getElementById('profile-area').innerHTML =
    '<div class="fg"><label>Display Name</label><input class="fc" id="mp-name" value="' + a.name + '"></div>' +
    '<div class="fg"><label>Email</label><input class="fc" type="email" id="mp-email" value="' + (a.real_email || '') + '" placeholder="your@email.com"></div>' +
    uploadUI('mp-av', 'author-avatars', 'Avatar', a.avatar, 'image/*') +
    '<div class="fg"><label>Bio</label><textarea class="fc" id="mp-bio">' + (a.bio || '') + '</textarea></div>' +
    '<div class="ir"><div class="fg"><label>Role</label><input class="fc" id="mp-role" value="' + (a.role || '') + '"></div><div class="fg"><label>Specialization</label><input class="fc" id="mp-spec" value="' + (a.specialization || '') + '"></div></div>' +
    '<button class="btn btn-p" onclick="saveMyProfile()" style="margin-top:12px">Save Profile</button>';
}

async function saveMyProfile() {
  await dbUpdate('authors', S.userId, {
    name: v('mp-name'), avatar: getUploadUrl('mp-av'), real_email: v('mp-email'),
    bio: v('mp-bio'), role: v('mp-role'), specialization: v('mp-spec')
  });
  toast('Saved!');
  S.profile.name = v('mp-name');
  buildSidebar();
}
