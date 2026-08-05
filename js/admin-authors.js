// =============================================
// admin-authors.js — Author management
// =============================================

async function loadAuthors() { S.authors = await dbAll('authors', 'name'); S.pages.authors = 1; renderAuthors(); }

function renderAuthors() {
  const p = paginate(S.authors, S.pages.authors || 1);
  document.getElementById('tb-authors').innerHTML = p.items.length
    ? p.items.map(a => '<tr>' +
      '<td><strong>' + a.username + '</strong></td><td>' + a.name + '</td><td>' + (a.real_email || '-') + '</td>' +
      '<td><span class="tag">' + a.account_type + '</span></td>' +
      '<td>' + (a.is_active ? '<span class="tag tag-vis">Active</span>' : '<span class="tag tag-hid">Disabled</span>') + '</td>' +
      '<td>' + (a.password_hash ? '<span class="tag tag-vis">Set</span>' : '<span class="tag tag-hid">None</span>') + '</td>' +
      '<td><div style="display:flex;gap:4px;flex-wrap:wrap">' +
      '<button class="btn btn-s btn-o" onclick="editAuthor(\'' + a.id + '\')">Edit</button>' +
      (a.account_type !== 'admin' ? '<button class="btn btn-s btn-o" onclick="togActive(\'' + a.id + '\',' + !a.is_active + ')">' + (a.is_active ? 'Disable' : 'Enable') + '</button>' : '') +
      '<button class="btn btn-s btn-o" onclick="showResetPw(\'' + a.id + '\',\'' + a.username + '\')">Reset PW</button>' +
      '</div></td></tr>').join('')
    : '<tr><td colspan="7" style="text-align:center;color:var(--t2);padding:20px">No authors yet</td></tr>';
  renderPag('pag-authors', p.page, p.totalPages, 'gAu');
}

function gAu(n) { S.pages.authors = n; renderAuthors(); }

async function editAuthor(id) { const a = await dbGet('authors', id); if (a) openEditForm(a); }
function newAuthor() { openNewForm(); }

// CREATE — only username + name
function openNewForm() {
  openModal('<h2>New Author</h2>' +
    '<p style="font-size:.75rem;color:var(--t2);margin-bottom:16px">Enter a username and name. The author can log in without a password and set one later.</p>' +
    '<div class="fg"><label>Username <span class="req">*</span></label><input class="fc" id="fa-username" placeholder="e.g. john-doe"></div>' +
    '<div class="fg"><label>Display Name <span class="req">*</span></label><input class="fc" id="fa-name" placeholder="e.g. John Doe"></div>' +
    '<div class="m-act"><button class="btn btn-o" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="saveNewAuthor()">Create</button></div>');
}

async function saveNewAuthor() {
  const username = vR('fa-username', 'Username'); if (!username) return;
  const name = vR('fa-name', 'Display Name'); if (!name) return;
  const uname = username.toLowerCase().replace(/[^a-z0-9-_]/g, '-');

  if (S.authors.find(a => a.username === uname)) { toast('Username already exists', 'err'); return; }

  const { data, error } = await Auth.createAuthor(uname);
  if (error) { toast('Error: ' + error.message, 'err'); return; }

  if (data?.user) {
    await dbUpdate('authors', data.user.id, { name: name });
  }

  toast('Author created! Username: ' + uname);
  closeModal(); loadAuthors();
}

// EDIT — all fields
async function openEditForm(a) {
  const acctOpts = '<option value="author"' + (a.account_type === 'author' ? ' selected' : '') + '>Author</option>' +
    '<option value="admin"' + (a.account_type === 'admin' ? ' selected' : '') + '>Admin</option>';
  openModal('<h2>Edit Author</h2>' +
    '<div class="fg"><label>Username</label><input class="fc" value="' + a.username + '" readonly style="background:#f1f5f9"></div>' +
    '<div class="fg"><label>Display Name</label><input class="fc" id="fa-name" value="' + a.name + '"></div>' +
    '<div class="fg"><label>Email</label><input class="fc" type="email" id="fa-email" value="' + (a.real_email || '') + '" placeholder="Optional"></div>' +
    '<div class="ir"><div class="fg"><label>Account Type</label><select class="fc" id="fa-acct">' + acctOpts + '</select></div>' +
    '<div class="fg"><label>Status</label><select class="fc" id="fa-active"><option value="true"' + (a.is_active !== false ? ' selected' : '') + '>Active</option><option value="false"' + (a.is_active === false ? ' selected' : '') + '>Disabled</option></select></div></div>' +
    uploadUI('fa-av', 'author-avatars', 'Avatar', a.avatar, 'image/*') +
    '<div class="fg"><label>Bio</label><textarea class="fc" id="fa-bio">' + (a.bio || '') + '</textarea></div>' +
    '<div class="ir"><div class="fg"><label>Role</label><input class="fc" id="fa-role" value="' + (a.role || '') + '"></div>' +
    '<div class="fg"><label>Specialization</label><input class="fc" id="fa-spec" value="' + (a.specialization || '') + '"></div></div>' +
    '<div class="m-act"><button class="btn btn-o" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="saveEditAuthor(\'' + a.id + '\')">Save</button></div>');
}

async function saveEditAuthor(id) {
  await dbUpdate('authors', id, {
    name: v('fa-name'), real_email: v('fa-email'), account_type: v('fa-acct'),
    is_active: v('fa-active') !== 'false', avatar: getUploadUrl('fa-av'),
    bio: v('fa-bio'), role: v('fa-role'), specialization: v('fa-spec')
  });
  toast('Author updated!');
  closeModal(); loadAuthors();
}

// RESET PASSWORD
function showResetPw(authorId, username) {
  openModal('<h2>Reset Password: ' + username + '</h2>' +
    '<p style="font-size:.75rem;color:var(--t2);margin-bottom:16px">Set a new password for this author.</p>' +
    '<div class="fg"><label>New Password <span class="req">*</span></label><div class="pw-field"><input class="fc" type="password" id="rp-pass" placeholder="Min 6 chars"><button type="button" class="pw-toggle" onclick="tpv(\'rp-pass\',this)">👁</button></div></div>' +
    '<div class="m-act"><button class="btn btn-o" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="doResetPw(\'' + authorId + '\',\'' + username + '\')">Reset</button></div>');
}

async function doResetPw(authorId, username) {
  const pw = document.getElementById('rp-pass')?.value;
  if (!pw || pw.length < 6) { toast('Min 6 chars', 'err'); return; }
  await Auth.adminResetPassword(authorId, pw);
  toast('Password reset!');
  alert('Password reset for ' + username + '\n\nNew password: ' + pw);
  closeModal(); loadAuthors();
}

async function togActive(id, on) { await dbUpdate('authors', id, { is_active: on }); toast(on ? 'Enabled' : 'Disabled'); loadAuthors(); }
