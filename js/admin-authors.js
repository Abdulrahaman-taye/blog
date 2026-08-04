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

async function editAuthor(id) { const a = await dbGet('authors', id); if (a) openAuthorForm(a); }
function newAuthor() { openAuthorForm(null); }

function openAuthorForm(a) {
  const au = a || {};
  const acctOpts = '<option value="author"' + ((au.account_type || 'author') === 'author' ? ' selected' : '') + '>Author</option>' +
    '<option value="admin"' + (au.account_type === 'admin' ? ' selected' : '') + '>Admin</option>';
  openModal('<h2>' + (a ? 'Edit' : 'New') + ' Author</h2>' +
    (a ? '' : '<p style="font-size:.75rem;color:var(--t2);margin-bottom:16px">Enter a username. The author can log in without a password and set one later.</p>') +
    '<div class="fg"><label>Username <span class="req">*</span></label><input class="fc" id="fa-username" value="' + (au.username || '') + '" ' + (a ? 'readonly style="background:#f1f5f9"' : '') + ' placeholder="e.g. john-doe"></div>' +
    '<div class="fg"><label>Display Name</label><input class="fc" id="fa-name" value="' + (au.name || '') + '" placeholder="Defaults to username"></div>' +
    '<div class="fg"><label>Email</label><input class="fc" type="email" id="fa-email" value="' + (au.real_email || '') + '" placeholder="Optional"></div>' +
    '<div class="ir"><div class="fg"><label>Account Type</label><select class="fc" id="fa-acct">' + acctOpts + '</select></div>' +
    '<div class="fg"><label>Status</label><select class="fc" id="fa-active"><option value="true"' + (au.is_active !== false ? ' selected' : '') + '>Active</option><option value="false"' + (au.is_active === false ? ' selected' : '') + '>Disabled</option></select></div></div>' +
    uploadUI('fa-av', 'author-avatars', 'Avatar', au.avatar, 'image/*') +
    '<div class="fg"><label>Bio</label><textarea class="fc" id="fa-bio">' + (au.bio || '') + '</textarea></div>' +
    '<div class="ir"><div class="fg"><label>Role</label><input class="fc" id="fa-role" value="' + (au.role || '') + '"></div>' +
    '<div class="fg"><label>Specialization</label><input class="fc" id="fa-spec" value="' + (au.specialization || '') + '"></div></div>' +
    '<div class="m-act"><button class="btn btn-o" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="saveAuthor()">Save</button></div>');
}

async function saveAuthor() {
  const username = vR('fa-username', 'Username'); if (!username) return;
  const existing = S.authors.find(a => a.username === username);

  if (!existing) {
    const { data, error } = await Auth.createAuthor(username);
    if (error) { toast('Error: ' + error.message, 'err'); return; }
    if (data?.user) {
      await dbUpdate('authors', data.user.id, {
        name: v('fa-name') || username, real_email: v('fa-email'), account_type: v('fa-acct'),
        is_active: v('fa-active') !== 'false', avatar: getUploadUrl('fa-av'),
        bio: v('fa-bio'), role: v('fa-role'), specialization: v('fa-spec')
      });
    }
    toast('Author created!');
  } else {
    await dbUpdate('authors', existing.id, {
      name: v('fa-name') || existing.name, real_email: v('fa-email'), account_type: v('fa-acct'),
      is_active: v('fa-active') !== 'false', avatar: getUploadUrl('fa-av'),
      bio: v('fa-bio'), role: v('fa-role'), specialization: v('fa-spec')
    });
    toast('Author updated!');
  }
  closeModal(); loadAuthors();
}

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
