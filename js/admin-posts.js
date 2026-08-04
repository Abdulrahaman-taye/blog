// =============================================
// admin-posts.js — Posts CRUD
// =============================================

function getVisiblePosts() { return isAdmin() ? S.posts : S.posts.filter(p => p.author === S.userId); }

async function loadPosts() {
  await loadAll();
  S.pages.posts = 1;
  renderPosts();
  const title = document.getElementById('posts-title');
  if (title) title.textContent = isAdmin() ? 'All Posts' : 'My Posts';
}

function renderPosts() {
  const vis = getVisiblePosts();
  const p = paginate(vis, S.pages.posts || 1);
  const nm = {}; S.authors.forEach(a => { nm[a.id] = a.name; });
  document.getElementById('tb-posts').innerHTML = p.items.length
    ? p.items.map(r => '<tr>' +
      '<td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + r.title + '</td>' +
      '<td>' + r.category + '</td><td>' + (r.subtopic || '-') + '</td>' +
      '<td>' + (nm[r.author] || '-') + '</td>' +
      '<td>' + (r.is_draft ? '<span class="badge b-draft">Draft</span>' : r.is_published ? '<span class="tag tag-vis">Visible</span>' : '<span class="tag tag-hid">Hidden</span>') + '</td>' +
      '<td><div style="display:flex;gap:4px;flex-wrap:wrap">' +
      '<button class="btn btn-s btn-o" onclick="editPost(\'' + r.id + '\')">Edit</button>' +
      (isAdmin() ? '<button class="btn btn-s btn-o" onclick="togFeat(\'' + r.id + '\',' + !r.is_featured + ')">' + (r.is_featured ? '⭐ Unfeat' : '☆ Feat') + '</button>' : '') +
      (isAdmin() ? '<button class="btn btn-s btn-o" onclick="togPub(\'' + r.id + '\',' + !r.is_published + ')">' + (r.is_published ? '👁 Hide' : '👁‍🗨 Show') + '</button>' : '') +
      '<button class="btn btn-s btn-d" onclick="delPost(\'' + r.id + '\')">Del</button></div></td></tr>'
    ).join('')
    : '<tr><td colspan="6" style="text-align:center;color:var(--t2);padding:20px">No posts yet</td></tr>';
  renderPag('pag-posts', p.page, p.totalPages, 'gPo');
}

function gPo(n) { S.pages.posts = n; renderPosts(); }

async function delPost(id) {
  if (!isAdmin() && S.posts.find(p => p.id === id)?.author !== S.userId) { toast('Not your post', 'err'); return; }
  if (!confirm('Delete?')) return;
  await dbDelete('posts', id); toast('Deleted'); loadAll().then(renderPosts);
}

async function togFeat(id, on) { await dbUpdate('posts', id, { is_featured: on }); toast(on ? 'Featured' : 'Unfeatured'); loadAll().then(renderPosts); }
async function togPub(id, on) { await dbUpdate('posts', id, { is_published: on }); toast(on ? 'Visible' : 'Hidden'); loadAll().then(renderPosts); }
async function editPost(id) { const p = await dbGet('posts', id); if (p) openPostForm(p); }
function newPost() { openPostForm(null); }

function openPostForm(p) {
  const post = p || {};
  const catOpts = S.cats.filter(c => !['downloads', 'glossary', 'faqs', 'about'].includes(c.type) && !c.hidden)
    .map(c => '<option value="' + c.id + '" ' + (post.category === c.id ? 'selected' : '') + '>' + c.title + '</option>').join('');
  const subOpts = S.subs.filter(s => s.category_id === (post.category || '') && !s.hidden)
    .map(s => '<option value="' + s.id + '" ' + (post.subtopic === s.id ? 'selected' : '') + '>' + s.title + '</option>').join('');
  const autOpts = isAdmin()
    ? S.authors.map(a => '<option value="' + a.id + '" ' + (post.author === a.id ? 'selected' : '') + '>' + a.name + '</option>').join('')
    : '<option value="' + S.userId + '" selected>' + (S.profile?.name || '') + '</option>';

  openModal('<h2>' + (p ? 'Edit' : 'New') + ' Post</h2>' +
    '<div class="ir"><div class="fg"><label>ID (slug) <span class="req">*</span></label><input class="fc" id="fp-id" value="' + (post.id || '') + '" ' + (p ? 'readonly' : '') + ' placeholder="my-post-slug"></div>' +
    '<div class="fg"><label>Date</label><input class="fc" type="date" id="fp-date" value="' + (post.published_date || new Date().toISOString().split('T')[0]) + '"></div></div>' +
    '<div class="fg"><label>Title <span class="req">*</span></label><input class="fc" id="fp-title" value="' + (post.title || '') + '"></div>' +
    '<div class="fg"><label>Excerpt</label><textarea class="fc" id="fp-excerpt">' + (post.excerpt || '') + '</textarea></div>' +
    '<div class="ir"><div class="fg"><label>Category <span class="req">*</span></label><select class="fc" id="fp-cat" onchange="onCatChange()"><option value="">Select</option>' + catOpts + '</select></div>' +
    '<div class="fg"><label>Subtopic</label><select class="fc" id="fp-sub"><option value="">Select</option>' + subOpts + '</select></div>' +
    '<div class="fg"><label>Author <span class="req">*</span></label><select class="fc" id="fp-auth" ' + (!isAdmin() ? 'disabled' : '') + '><option value="">Select</option>' + autOpts + '</select></div></div>' +
    '<div class="fg"><label>Tags</label><input class="fc" id="fp-tags" value="' + (post.tags || []).join(', ') + '"></div>' +
    uploadUI('fp-img', 'post-images', 'Featured Image', post.featured_image, 'image/*') +
    '<div class="fg"><label>Image Alt</label><input class="fc" id="fp-ialt" value="' + (post.featured_image_alt || '') + '"></div>' +
    '<div class="fg"><label>Content <span class="req">*</span></label><div id="fp-editor"></div></div>' +
    '<div class="m-act"><button class="btn btn-o" onclick="closeModal();loadAll()">Close</button>' +
    '<button class="btn btn-o" onclick="savePost(true)">Save Draft</button>' +
    '<button class="btn btn-p" onclick="savePost(false)">Publish</button></div>'
  );

  S.quill = new Quill('#fp-editor', {
    theme: 'snow', placeholder: 'Write here...',
    modules: { toolbar: [[{ header: [1, 2, 3, 4, 5, 6, false] }], ['bold', 'italic', 'underline', 'strike'], [{ color: [] }, { background: [] }], [{ align: [] }], [{ list: 'ordered' }, { list: 'bullet' }], ['blockquote', 'code-block'], ['link', 'image', 'video'], ['clean']] }
  });
  if (post.content) S.quill.root.innerHTML = post.content;
}

function onCatChange() {
  const catId = document.getElementById('fp-cat').value;
  document.getElementById('fp-sub').innerHTML = '<option value="">Select</option>' +
    S.subs.filter(x => x.category_id === catId && !x.hidden).map(x => '<option value="' + x.id + '">' + x.title + '</option>').join('');
}

async function savePost(asDraft) {
  const id = vR('fp-id', 'Post ID'); if (!id) return;
  const title = vR('fp-title', 'Title'); if (!title) return;
  const cat = vR('fp-cat', 'Category'); if (!cat) return;
  const authId = !isAdmin() ? S.userId : vR('fp-auth', 'Author'); if (!authId) return;
  const content = S.quill ? S.quill.root.innerHTML : '';
  if (!asDraft && (!content || content === '<p><br></p>')) { toast('Content required', 'err'); return; }
  const now = new Date().toISOString();
  const row = {
    id, title, excerpt: v('fp-excerpt'), content, category: cat,
    subtopic: v('fp-sub') || null, author: authId, published_date: v('fp-date'),
    tags: v('fp-tags').split(',').map(t => t.trim()).filter(Boolean),
    featured_image: getUploadUrl('fp-img'), featured_image_alt: v('fp-ialt'),
    is_draft: asDraft, is_published: !asDraft, updated_at: now
  };
  if (!document.getElementById('fp-id').readOnly) row.created_at = now;
  const { error } = await dbUpsert('posts', row);
  if (error) { toast('Error: ' + error.message, 'err'); return; }
  toast(asDraft ? 'Draft saved!' : 'Published!');
  document.getElementById('fp-id').readOnly = true;
  await loadAll();
}
