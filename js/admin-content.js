// =============================================
// admin-content.js — Downloads, glossary, FAQs, about
// =============================================

// DOWNLOADS
let dlD = [], dlPage = 1;
async function loadDls() { dlD = await dbAll('downloads', 'sort_order'); dlPage = 1; renderDls(); }
function renderDls() {
  const p = paginate(dlD, dlPage);
  document.getElementById('tb-downloads').innerHTML = p.items.length
    ? p.items.map(d => '<tr><td>' + d.name + '</td><td>' + (d.file_format || '-') + '</td><td>' + (d.is_published ? '<span class="tag tag-vis">Visible</span>' : '<span class="tag tag-hid">Hidden</span>') + '</td><td><button class="btn btn-s btn-o" onclick="editDl(\'' + d.id + '\')">Edit</button> <button class="btn btn-s btn-o" onclick="togDlPub(\'' + d.id + '\',' + !d.is_published + ')">' + (d.is_published ? 'Hide' : 'Show') + '</button> <button class="btn btn-s btn-d" onclick="delDl(\'' + d.id + '\')">Del</button></td></tr>').join('')
    : '<tr><td colspan="4" style="text-align:center;color:var(--t2);padding:20px">No downloads</td></tr>';
  renderPag('pag-downloads', p.page, p.totalPages, 'gDl');
}
function gDl(n) { dlPage = n; renderDls(); }
async function delDl(id) { if (!confirm('Delete?')) return; await dbDelete('downloads', id); toast('Deleted'); loadDls(); }
async function togDlPub(id, on) { await dbUpdate('downloads', id, { is_published: on }); toast(on ? 'Published' : 'Hidden'); loadDls(); }
async function editDl(id) { const d = await dbGet('downloads', id); if (d) openDlForm(d); }
function newDl() { openDlForm(null); }
function openDlForm(d) {
  const dl = d || {};
  openModal('<h2>' + (d ? 'Edit' : 'New') + ' Download</h2>' +
    '<div class="fg"><label>ID <span class="req">*</span></label><input class="fc" id="fd-id" value="' + (dl.id || '') + '" ' + (d ? 'readonly' : '') + '></div>' +
    '<div class="fg"><label>Name <span class="req">*</span></label><input class="fc" id="fd-name" value="' + (dl.name || '') + '"></div>' +
    '<div class="fg"><label>Description</label><textarea class="fc" id="fd-desc">' + (dl.description || '') + '</textarea></div>' +
    '<div class="ir"><div class="fg"><label>Format</label><input class="fc" id="fd-fmt" value="' + (dl.file_format || '') + '" placeholder="pdf"></div><div class="fg"><label>Size</label><input class="fc" id="fd-size" value="' + (dl.file_size || '') + '"></div></div>' +
    uploadUI('fd-file', 'download-files', 'Upload File', dl.file_url, '*/*') + uploadUI('fd-thumb', 'download-files', 'Thumbnail', dl.thumbnail, 'image/*') +
    '<div class="fg"><label>Tags</label><input class="fc" id="fd-tags" value="' + (dl.tags || []).join(', ') + '"></div>' +
    '<div class="m-act"><button class="btn btn-o" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="saveDl()">Save</button></div>');
}
async function saveDl() {
  const id = vR('fd-id', 'ID'); if (!id) return;
  if (!v('fd-name')) { document.getElementById('fd-name').classList.add('fc-err'); toast('Name required', 'err'); return; }
  await dbUpsert('downloads', { id, name: v('fd-name'), description: v('fd-desc'), file_url: getUploadUrl('fd-file'), file_format: v('fd-fmt'), file_size: v('fd-size'), thumbnail: getUploadUrl('fd-thumb'), tags: v('fd-tags').split(',').map(t => t.trim()).filter(Boolean), sort_order: dlD.length + 1 });
  toast('Saved!'); closeModal(); loadDls();
}

// GLOSSARY
let glossD = [], glossPage = 1;
async function loadGloss() { glossD = await dbAll('glossary', 'word'); glossPage = 1; renderGloss(); }
function renderGloss() {
  const p = paginate(glossD, glossPage);
  document.getElementById('tb-glossary').innerHTML = p.items.length
    ? p.items.map(g => '<tr><td>' + g.word + '</td><td style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + g.definition + '</td><td><button class="btn btn-s btn-o" onclick="editGloss(' + g.id + ')">Edit</button>' + (g.system_locked ? '' : ' <button class="btn btn-s btn-d" onclick="delGloss(' + g.id + ')">Del</button>') + '</td></tr>').join('')
    : '<tr><td colspan="3" style="text-align:center;color:var(--t2);padding:20px">No terms</td></tr>';
  renderPag('pag-glossary', p.page, p.totalPages, 'gGl');
}
function gGl(n) { glossPage = n; renderGloss(); }
async function delGloss(id) { if (!confirm('Delete?')) return; await S.db.from('glossary').delete().eq('id', id); toast('Deleted'); loadGloss(); }
async function editGloss(id) { const { data } = await S.db.from('glossary').select('*').eq('id', id).single(); if (data) openGlossForm(data); }
function newGloss() { openGlossForm(null); }
function openGlossForm(g) {
  const gl = g || {};
  openModal('<h2>' + (g ? 'Edit' : 'New') + ' Term</h2><div class="fg"><label>Word <span class="req">*</span></label><input class="fc" id="fg-word" value="' + (gl.word || '') + '"></div><div class="fg"><label>Definition <span class="req">*</span></label><textarea class="fc" id="fg-def">' + (gl.definition || '') + '</textarea></div><div class="m-act"><button class="btn btn-o" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="saveGloss(' + (g ? g.id : 'null') + ')">Save</button></div>');
}
async function saveGloss(eid) {
  if (!v('fg-word')) { document.getElementById('fg-word').classList.add('fc-err'); toast('Word required', 'err'); return; }
  if (!v('fg-def')) { document.getElementById('fg-def').classList.add('fc-err'); toast('Definition required', 'err'); return; }
  const row = { word: v('fg-word'), definition: v('fg-def') };
  const r = eid ? await S.db.from('glossary').update(row).eq('id', eid) : await S.db.from('glossary').insert(row);
  if (r.error) { toast('Error'); return; }
  toast('Saved!'); closeModal(); loadGloss();
}

// FAQs
let faqD = [], faqPage = 1;
async function loadFaqs() { faqD = await dbAll('faqs', 'sort_order'); faqPage = 1; renderFaqs(); }
function renderFaqs() {
  const p = paginate(faqD, faqPage);
  document.getElementById('tb-faqs').innerHTML = p.items.length
    ? p.items.map(f => '<tr><td style="max-width:250px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + f.question + '</td><td style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + f.answer + '</td><td><button class="btn btn-s btn-o" onclick="editFaq(' + f.id + ')">Edit</button>' + (f.system_locked ? '' : ' <button class="btn btn-s btn-d" onclick="delFaq(' + f.id + ')">Del</button>') + '</td></tr>').join('')
    : '<tr><td colspan="3" style="text-align:center;color:var(--t2);padding:20px">No FAQs</td></tr>';
  renderPag('pag-faqs', p.page, p.totalPages, 'gFa');
}
function gFa(n) { faqPage = n; renderFaqs(); }
async function delFaq(id) { if (!confirm('Delete?')) return; await S.db.from('faqs').delete().eq('id', id); toast('Deleted'); loadFaqs(); }
async function editFaq(id) { const { data } = await S.db.from('faqs').select('*').eq('id', id).single(); if (data) openFaqForm(data); }
function newFaq() { openFaqForm(null); }
function openFaqForm(f) {
  const fa = f || {};
  openModal('<h2>' + (f ? 'Edit' : 'New') + ' FAQ</h2><div class="fg"><label>Question <span class="req">*</span></label><input class="fc" id="ff-q" value="' + (fa.question || '') + '"></div><div class="fg"><label>Answer <span class="req">*</span></label><textarea class="fc" id="ff-a" style="min-height:100px">' + (fa.answer || '') + '</textarea></div><div class="m-act"><button class="btn btn-o" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="saveFaq(' + (f ? f.id : 'null') + ')">Save</button></div>');
}
async function saveFaq(eid) {
  if (!v('ff-q')) { document.getElementById('ff-q').classList.add('fc-err'); toast('Question required', 'err'); return; }
  if (!v('ff-a')) { document.getElementById('ff-a').classList.add('fc-err'); toast('Answer required', 'err'); return; }
  const row = { question: v('ff-q'), answer: v('ff-a'), sort_order: faqD.length + 1 };
  const r = eid ? await S.db.from('faqs').update(row).eq('id', eid) : await S.db.from('faqs').insert(row);
  if (r.error) { toast('Error'); return; }
  toast('Saved!'); closeModal(); loadFaqs();
}
function newFaqCat() { openModal('<h2>New FAQ Category</h2><div class="fg"><label>Category Name</label><input class="fc" id="fc-name"></div><div class="m-act"><button class="btn btn-o" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="saveFaqCat()">Create</button></div>'); }
async function saveFaqCat() { const n = v('fc-name'); if (!n) { toast('Name required', 'err'); return; } await S.db.from('faq_categories').insert({ category: n, sort_order: 0 }); toast('Created!'); closeModal(); }

// ABOUT
async function loadAbout() {
  const { data } = await S.db.from('about').select('*').eq('id', 1).single();
  if (!data) return;
  document.getElementById('about-area').innerHTML =
    '<div class="fg"><label>Title</label><input class="fc" id="ab-title" value="' + (data.title || '') + '"></div>' +
    '<div class="fg"><label>Subtitle</label><input class="fc" id="ab-sub" value="' + (data.subtitle || '') + '"></div>' +
    '<div class="fg"><label>Content</label><div id="ab-editor"></div></div>' +
    '<button class="btn btn-p" onclick="saveAbout()" style="margin-top:12px">Save</button>';
  S.quill = new Quill('#ab-editor', { theme: 'snow', modules: { toolbar: [[{ header: [1, 2, 3] }], ['bold', 'italic', 'underline'], [{ list: 'ordered' }, { list: 'bullet' }], ['link', 'image'], ['clean']] } });
  if (data.body) S.quill.root.innerHTML = data.body;
}
async function saveAbout() { await dbUpsert('about', { id: 1, title: v('ab-title'), subtitle: v('ab-sub'), body: S.quill ? S.quill.root.innerHTML : '' }); toast('Saved!'); }
