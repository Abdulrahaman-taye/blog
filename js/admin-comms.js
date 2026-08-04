// =============================================
// admin-comms.js — Messages & Subscribers
// =============================================

let msgD = [], msgPage = 1;
async function loadMsgs() { msgD = await dbAll('contact_messages', 'created_at', false); msgPage = 1; renderMsgs(); }
function renderMsgs() {
  const p = paginate(msgD, msgPage);
  document.getElementById('tb-messages').innerHTML = p.items.length
    ? p.items.map(m => '<tr class="' + (m.is_read ? '' : 'b-new') + '"><td>' + m.name + '</td><td>' + m.email + '</td><td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + m.message + '</td><td style="white-space:nowrap">' + new Date(m.created_at).toLocaleString() + '</td><td>' + (m.is_read ? '<span class="tag">Read</span>' : '<span class="badge b-new">New</span>') + '</td><td>' + (m.is_read ? '' : '<button class="btn btn-s btn-o" onclick="markRead(' + m.id + ')">✓</button> ') + '<button class="btn btn-s btn-d" onclick="delMsg(' + m.id + ')">Del</button></td></tr>').join('')
    : '<tr><td colspan="6" style="text-align:center;color:var(--t2);padding:20px">No messages</td></tr>';
  renderPag('pag-messages', p.page, p.totalPages, 'gMs');
}
function gMs(n) { msgPage = n; renderMsgs(); }
async function markRead(id) { await dbUpdate('contact_messages', id, { is_read: true }); toast('Read'); loadMsgs(); }
async function delMsg(id) { if (!confirm('Delete?')) return; await dbDelete('contact_messages', id, 'id'); toast('Deleted'); loadMsgs(); }

let subD = [], subPage = 1;
async function loadSubs() { subD = await dbAll('newsletter_subscribers', 'created_at', false); subPage = 1; renderSubs(); }
function renderSubs() {
  const p = paginate(subD, subPage);
  document.getElementById('tb-subscribers').innerHTML = p.items.length
    ? p.items.map(s => '<tr><td>' + s.name + '</td><td>' + s.email + '</td><td>' + new Date(s.created_at).toLocaleDateString() + '</td><td><button class="btn btn-s btn-d" onclick="delSubscriber(' + s.id + ')">Del</button></td></tr>').join('')
    : '<tr><td colspan="4" style="text-align:center;color:var(--t2);padding:20px">No subscribers</td></tr>';
  renderPag('pag-subscribers', p.page, p.totalPages, 'gSb');
}
function gSb(n) { subPage = n; renderSubs(); }
async function delSubscriber(id) { if (!confirm('Delete?')) return; await dbDelete('newsletter_subscribers', id, 'id'); toast('Deleted'); loadSubs(); }
