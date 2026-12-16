/* =========================================================
 * ỨNG DỤNG DEMO – QUẢN LÝ HỒ SƠ ĐO ĐẠC (HTML + CSS + JS thuần)
 * Dữ liệu lưu ở localStorage của trình duyệt.
 * ========================================================= */
const LS_KEY = 'qlhs_demo_v1';
const state = {
  user: sessionStorage.getItem('qlhs_user') || null,
  view: 'dashboard',
  f: { q: '', step: '', owner: '', surveyor: '', pay: '', dv: '', sla: '' },
  finTab: 'do', finFilter: ''
};
let DB = loadDB();

function loadDB() {
  try { const d = JSON.parse(localStorage.getItem(LS_KEY)); if (d && d.version === 1) return d; } catch (e) { }
  const hoSo = seedData();
  const d = { version: 1, hoSo, seq: hoSo.length + 101 };
  localStorage.setItem(LS_KEY, JSON.stringify(d));
  return d;
}
function saveDB() { localStorage.setItem(LS_KEY, JSON.stringify(DB)); }
function resetDemo() {
  if (!confirm('Khôi phục toàn bộ dữ liệu mẫu ban đầu? Các thao tác đã làm sẽ bị xóa.')) return;
  localStorage.removeItem(LS_KEY); DB = loadDB(); render(); toast('Đã khôi phục dữ liệu mẫu');
}

/* ================= HELPERS ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const money = n => (n || 0).toLocaleString('vi-VN') + ' đ';
const shortMoney = n => n >= 1e6 ? (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + 'tr' : Math.round(n / 1000) + 'k';
const fmtDate = t => { const d = new Date(t); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); };
const fmtDT = t => { const d = new Date(t); return fmtDate(t) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const fmtDur = ms => { const h = Math.max(0, Math.round(ms / 3600000)); if (h < 24) return h + ' giờ'; const d = Math.floor(h / 24), r = h % 24; return d + ' ngày' + (r ? ' ' + r + ' giờ' : ''); };
const ago = t => { const d = Math.floor((Date.now() - t) / DAY); return d <= 0 ? 'hôm nay' : d + ' ngày trước'; };
const get = id => DB.hoSo.find(h => h.id === id);
const monthStart = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };

function ownerOf(h) { const o = STEPS[h.status].owner; return o === '@nguoiDo' ? h.nguoiDo : o; }
function ownerLabel(s) { const o = STEPS[s].owner; if (!o) return ''; return o === '@nguoiDo' ? SURVEYORS.map(u => USERS[u].name).join(' / ') : USERS[o].name; }
function enteredAt(h) { for (let i = h.history.length - 1; i >= 0; i--) if (h.history[i].to === h.status) return h.history[i].at; return h.ngayNhan; }
function completedAt(h) { const e = [...h.history].reverse().find(x => x.to === 'hoan_tat'); return e ? e.at : null; }
function slaOf(h, st) { return (h.sla && h.sla[st]) || STEPS[st].sla; }
function slaInfo(h) {
  if (h.status === 'hoan_tat') return { cls: 'done' };
  const el = (Date.now() - enteredAt(h)) / DAY, sla = slaOf(h, h.status), r = el / sla;
  return { el, sla, cls: r > 1 ? 'over' : r > 0.75 ? 'warn' : 'ok' };
}
const paid = fee => fee.thu.reduce((a, p) => a + p.soTien, 0);
const advance = fee => fee.thu.filter(p => p.loai === 'Tạm ứng').reduce((a, p) => a + p.soTien, 0);
const remain = fee => Math.max(0, fee.tong - paid(fee));
const reached = (h, st) => FLOW.indexOf(h.status) >= FLOW.indexOf(st);
function isDue(h, kind) { return kind === 'do' ? reached(h, 'cho_thu_tien') : (h.coDichVu && ['dv_tra_so', 'hoan_tat'].includes(h.status)); }
function debtDue(h) { return (isDue(h, 'do') ? remain(h.phiDo) : 0) + (h.coDichVu && isDue(h, 'dv') ? remain(h.phiDV) : 0); }

/* Mỗi lượt đi qua 1 công đoạn: {step,start,end,by} */
function segments(h) {
  const tr = h.history.filter(e => e.to), out = [];
  tr.forEach((e, i) => { if (e.to === 'hoan_tat') return; const nx = tr[i + 1]; out.push({ step: e.to, start: e.at, end: nx ? nx.at : null, by: nx ? nx.by : null }); });
  return out;
}
function seg(h, st) { const s = segments(h).filter(x => x.step === st); return s[s.length - 1] || {}; }

/* ---- Phân quyền xem dữ liệu ---- */
function visible(h, u) {
  switch (u) {
    case 'sep': case 'ngan': case 'hieu': return true;
    case 'huy': case 'thang': return h.nguoiDo === u;
    case 'truong': return h.nguoiDo === 'truong' || reached(h, 'cho_trinh_ky');
    case 'nhung': return h.coDichVu;
  }
  return false;
}
const SCOPE_TEXT = {
  sep: 'Xem toàn bộ hồ sơ, tiến độ, tài chính và hiệu suất của tất cả nhân sự.',
  ngan: 'Xem các hồ sơ do mình tiếp nhận; xử lý bước Tiếp nhận và Thu tiền đo đạc.',
  hieu: 'Xem toàn bộ hồ sơ đo để phân công & theo dõi tiến độ đội đo.',
  huy: 'Chỉ xem các hồ sơ được phân công cho mình đo.',
  thang: 'Chỉ xem các hồ sơ được phân công cho mình đo.',
  truong: 'Xem hồ sơ mình đo + các hồ sơ đến bước Trình ký.',
  nhung: 'Chỉ xem các hồ sơ có làm Dịch vụ ra sổ.'
};
const scoped = () => DB.hoSo.filter(h => visible(h, state.user));
const myTasks = () => DB.hoSo.filter(h => ownerOf(h) === state.user).sort((a, b) => enteredAt(a) - enteredAt(b));

/* ---- UI atoms ---- */
const avatar = (u, sm) => `<span class="av ${sm ? 'sm' : ''}" style="background:${USERS[u].color}" title="${USERS[u].fullName}">${USERS[u].name.replace('A ', '')[0]}</span>`;
const stepBadge = s => `<span class="step" style="--c:${STEPS[s].color}">${STEPS[s].short}</span>`;
function ownerCell(h) { const o = ownerOf(h); if (!o) return h.nguoiDo ? `<span class="muted">Đo: ${USERS[h.nguoiDo].name}</span>` : '—'; return `<span class="who">${avatar(o, 1)}${USERS[o].name}</span>`; }
function slaCell(h) {
  if (h.status === 'hoan_tat') return `<span class="muted">Xong ${fmtDate(completedAt(h))}</span><small>Tổng ${fmtDur(completedAt(h) - h.ngayNhan)}</small>`;
  const s = slaInfo(h), pct = Math.min(100, s.el / s.sla * 100);
  return `<div class="sla ${s.cls}"><span>${fmtDur(s.el * DAY)} <small>/ hạn ${s.sla} ngày</small></span><div class="bar"><i style="width:${pct}%"></i></div>${s.cls === 'over' ? '<em>⚠ Quá hạn ' + fmtDur((s.el - s.sla) * DAY) + '</em>' : ''}</div>`;
}
function feeBadge(h, kind) {
  const fee = kind === 'do' ? h.phiDo : h.phiDV, lbl = kind === 'do' ? 'Đo' : 'DV';
  if (kind === 'dv' && !fee.tong) return `<span class="badge gray">DV: chưa báo giá</span>`;
  const p = paid(fee), r = fee.tong - p;
  if (r <= 0) return `<span class="badge green">${lbl}: đã thu đủ</span>`;
  if (!isDue(h, kind)) return `<span class="badge gray">${lbl}: ${p ? 'ứng ' + shortMoney(p) + '/' + shortMoney(fee.tong) : 'chưa thu'}</span>`;
  return `<span class="badge red">${lbl}: nợ ${shortMoney(r)}</span>`;
}
const kpi = (ic, label, val, color, onclick, sub) => `<div class="kpi ${color} ${onclick ? 'click' : ''}" ${onclick ? `onclick="${onclick}"` : ''}><div class="kpi-ic">${ic}</div><div><small>${label}</small><b>${val}</b>${sub ? `<em>${sub}</em>` : ''}</div></div>`;
const opt = (v, l, cur) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`;

function toast(msg, type = 'ok') {
  const t = document.createElement('div'); t.className = 'toast ' + type; t.innerHTML = msg;
  $('#toasts').appendChild(t); setTimeout(() => t.classList.add('out'), 2800); setTimeout(() => t.remove(), 3200);
}
function openModal(html, wide, layer = 'modal') { const m = $('#' + layer); m.innerHTML = `<div class="mbox ${wide ? 'wide' : ''}">${html}</div>`; m.classList.add('show'); }
function closeModal(layer = 'modal') { const m = $('#' + layer); m.classList.remove('show'); m.innerHTML = ''; }

/* ================= ĐĂNG NHẬP ================= */
function loginHTML() {
  return `<div class="login-wrap"><div class="login-card">
    <div class="login-left">
      <div class="logo big">ĐĐ</div>
      <h1>Hệ thống Quản lý Hồ sơ Đo đạc</h1>
      <p>Theo dõi tiến độ từng hồ sơ từ lúc tiếp nhận đến khi hoàn tất. Mỗi người một tài khoản, chỉ thấy công việc của mình – Sếp xem toàn bộ.</p>
      <div class="mini-flow">${['Tiếp nhận', 'Phân công', 'Đo đạc', 'Trình ký', 'Thu tiền', 'DV ra sổ', 'Hoàn tất'].map(s => `<span>${s}</span>`).join('<i>→</i>')}</div>
      <div class="demo-note">⚠ Đây là <b>bản demo tĩnh</b> để xác nhận nghiệp vụ. Dữ liệu là giả lập, lưu trên trình duyệt.</div>
    </div>
    <div class="login-right">
      <h2>Đăng nhập</h2>
      <label>Tài khoản<input class="inp" id="lgUser" placeholder="vd: ngan, hieu, huy, sep..."></label>
      <label>Mật khẩu<input class="inp" id="lgPass" type="password" placeholder="Demo: 123456" onkeydown="if(event.key==='Enter')doLogin()"></label>
      <button class="btn primary block" onclick="doLogin()">Đăng nhập</button>
      <div class="divider"><span>Demo – chọn nhanh tài khoản</span></div>
      <div class="quick">${Object.values(USERS).map(u => `<button class="qu" onclick="quickLogin('${u.id}')">${avatar(u.id)}<span><b>${u.name}</b><small>${u.role}</small></span></button>`).join('')}</div>
    </div></div></div>`;
}
function doLogin() {
  const u = $('#lgUser').value.trim().toLowerCase(), p = $('#lgPass').value;
  if (!USERS[u] || p !== '123456') return toast('Sai tài khoản hoặc mật khẩu (demo: mật khẩu 123456)', 'err');
  quickLogin(u);
}
function quickLogin(u) { state.user = u; sessionStorage.setItem('qlhs_user', u); state.view = 'dashboard'; render(); toast('Xin chào ' + USERS[u].fullName + '!'); }
function logout() { state.user = null; sessionStorage.removeItem('qlhs_user'); render(); }

/* ================= KHUNG ỨNG DỤNG ================= */
function navItems() {
  const u = state.user, it = [['dashboard', '📊', 'Tổng quan']];
  if (u !== 'sep') it.push(['my', '📥', 'Việc của tôi', myTasks().length]);
  it.push(['list', '📁', 'Danh sách hồ sơ']);
  if (['sep', 'hieu'].includes(u)) it.push(['kanban', '🗂️', 'Bảng tiến độ']);
  if (['sep', 'ngan', 'nhung'].includes(u)) it.push(['finance', '💰', 'Thu tiền & công nợ']);
  if (u === 'sep') it.push(['report', '📈', 'Báo cáo hiệu suất']);
  it.push(['flow', '🔀', 'Quy trình nghiệp vụ']);
  return it;
}
const TITLES = { dashboard: 'Tổng quan', my: 'Việc của tôi', list: 'Danh sách hồ sơ', kanban: 'Bảng tiến độ theo công đoạn', finance: 'Thu tiền & công nợ', report: 'Báo cáo hiệu suất', flow: 'Quy trình nghiệp vụ' };

function render() {
  const app = $('#app');
  if (!state.user) { app.innerHTML = loginHTML(); return; }
  if (!navItems().some(n => n[0] === state.view)) state.view = 'dashboard';
  const u = USERS[state.user];
  app.innerHTML = `<div class="layout">
    <aside class="sidebar" id="sidebar">
      <div class="brand"><div class="logo">ĐĐ</div><div><b>QL Hồ sơ Đo đạc</b><small>Bản demo xác nhận yêu cầu</small></div></div>
      <nav>${navItems().map(([k, ic, lb, b]) => `<a class="nav ${state.view === k ? 'active' : ''}" onclick="go('${k}')"><span class="ic">${ic}</span><span class="lb">${lb}</span>${b ? `<span class="nbadge">${b}</span>` : ''}</a>`).join('')}</nav>
      <div class="sb-foot">
        <div class="me">${avatar(state.user)}<div><b>${u.fullName}</b><small>${u.role}</small></div></div>
        <div class="sb-btns"><button class="btn ghost sm" onclick="logout()">⎋ Đăng xuất</button><button class="btn ghost sm" onclick="resetDemo()" title="Khôi phục dữ liệu mẫu">↺ Dữ liệu mẫu</button></div>
      </div>
    </aside>
    <main class="main">
      <header class="topbar">
        <button class="btn ghost menu" onclick="document.getElementById('sidebar').classList.toggle('open')">☰</button>
        <h1>${TITLES[state.view]}</h1>
        <div class="tb-right"><span class="today">📅 ${fmtDate(Date.now())}</span>
          ${state.user === 'ngan' ? '<button class="btn primary" onclick="openIntake()">＋ Tiếp nhận hồ sơ</button>' : ''}
        </div>
      </header>
      <div class="scope">👤 Đang đăng nhập: <b>${u.fullName}</b> (${u.role}) — <i>Phạm vi dữ liệu:</i> ${SCOPE_TEXT[state.user]}</div>
      <section class="content">${({ dashboard: dashboardHTML, my: myHTML, list: listHTML, kanban: kanbanHTML, finance: financeHTML, report: reportHTML, flow: flowHTML })[state.view]()}</section>
    </main></div>`;
}
function go(v) { state.view = v; render(); window.scrollTo(0, 0); }
function filterGo(k, v) { state.f = { q: '', step: '', owner: '', surveyor: '', pay: '', dv: '', sla: '' }; state.f[k] = v; go('list'); }

/* ================= BẢNG HỒ SƠ DÙNG CHUNG ================= */
function rowsHTML(rows, o = {}) {
  if (!rows.length) return `<div class="empty">${o.empty || 'Không có hồ sơ nào'}</div>`;
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${o.fifo ? '<th>Thứ tự</th>' : ''}<th>Mã HS</th><th>Chủ hồ sơ</th><th>Thửa đất</th><th>Ngày nhận</th><th>Công đoạn</th><th>Người xử lý</th><th>Thời gian ở công đoạn</th><th>Thu tiền</th></tr></thead>
  <tbody>${rows.map((h, i) => `<tr class="${o.fifo && i === 0 ? 'next' : ''}" onclick="openDetail('${h.id}')">
    ${o.fifo ? `<td><span class="ord">${i + 1}</span>${i === 0 ? '<small class="t-blue">Làm tiếp theo</small>' : ''}</td>` : ''}
    <td><b class="code">${h.id}</b>${h.coDichVu ? '<span class="tag dv" title="Có làm dịch vụ ra sổ">DV</span>' : ''}<small>${esc(h.loai)}</small></td>
    <td><b>${esc(h.chuHo)}</b><small>${esc(h.sdt)}</small></td>
    <td>Thửa ${h.soThua}, tờ ${h.toBanDo}<small>${esc(h.xa)}</small></td>
    <td>${fmtDate(h.ngayNhan)}<small>${ago(h.ngayNhan)}</small></td>
    <td>${stepBadge(h.status)}</td><td>${ownerCell(h)}</td><td>${slaCell(h)}</td>
    <td class="pays">${feeBadge(h, 'do')}${h.coDichVu ? feeBadge(h, 'dv') : ''}</td></tr>`).join('')}</tbody></table></div>`;
}

/* ================= TỔNG QUAN ================= */
function finStats(kind) {
  const rows = scoped().filter(h => kind === 'do' || (h.coDichVu && h.phiDV.tong > 0));
  const st = { tong: 0, ung: 0, thu: 0, no: 0, soNo: 0, chuaDen: 0, n: rows.length };
  rows.forEach(h => {
    const fee = kind === 'do' ? h.phiDo : h.phiDV, r = remain(fee);
    st.tong += fee.tong; st.ung += advance(fee); st.thu += paid(fee);
    if (isDue(h, kind)) { st.no += r; if (r > 0) st.soNo++; } else st.chuaDen += r;
  });
  return st;
}
function dashboardHTML() {
  const u = state.user, list = scoped(), active = list.filter(h => h.status !== 'hoan_tat');
  const over = active.filter(h => slaInfo(h).cls === 'over'), warn = active.filter(h => slaInfo(h).cls === 'warn');
  const doneM = list.filter(h => h.status === 'hoan_tat' && completedAt(h) >= monthStart()), mine = myTasks();
  const k = [];
  if (u !== 'sep') k.push(kpi('📥', 'Việc đang chờ tôi xử lý', mine.length, 'blue', "go('my')", mine.filter(h => slaInfo(h).cls === 'over').length + ' việc quá hạn'));
  k.push(kpi('⏳', 'Hồ sơ đang xử lý', active.length, 'indigo', "go('list')", 'trong phạm vi của bạn'));
  k.push(kpi('🔥', 'Quá hạn', over.length, 'red', "filterGo('sla','over')", warn.length + ' hồ sơ sắp đến hạn'));
  k.push(kpi('✅', 'Hoàn tất tháng này', doneM.length, 'green', null, 'tổng ' + list.filter(h => h.status === 'hoan_tat').length + ' hồ sơ đã xong'));

  let fin = '';
  if (['sep', 'ngan', 'nhung'].includes(u)) {
    const kinds = u === 'ngan' ? ['do'] : u === 'nhung' ? ['dv'] : ['do', 'dv'];
    const s = kinds.map(finStats).reduce((a, b) => ({ tong: a.tong + b.tong, ung: a.ung + b.ung, thu: a.thu + b.thu, no: a.no + b.no, soNo: a.soNo + b.soNo, chuaDen: a.chuaDen + b.chuaDen }));
    const lbl = u === 'ngan' ? ' (phí đo)' : u === 'nhung' ? ' (phí dịch vụ)' : ' (đo + dịch vụ)';
    fin = `<h3 class="sec">💰 Tài chính${lbl}</h3><div class="kpis">
      ${kpi('💵', 'Đã thu', money(s.thu), 'green', "go('finance')")}
      ${kpi('🤝', 'Trong đó khách đã tạm ứng', money(s.ung), 'teal', "go('finance')")}
      ${kpi('📌', 'Còn nợ (đã đến hạn thu)', money(s.no), 'red', "filterGo('pay','no')", s.soNo + ' hồ sơ còn nợ')}
      ${kpi('🕒', 'Chưa đến bước thu', money(s.chuaDen), 'gray', null, 'sẽ thu khi ra sản phẩm')}</div>`;
  }

  const prio = u === 'sep'
    ? active.slice().sort((a, b) => (slaInfo(b).el / slaInfo(b).sla) - (slaInfo(a).el / slaInfo(a).sla)).slice(0, 8)
    : mine.slice(0, 8);
  const counts = FLOW.map(s => [s, list.filter(h => h.status === s).length]), mx = Math.max(1, ...counts.map(c => c[1]));
  let staff = '';
  if (['sep', 'hieu'].includes(u)) {
    const us = u === 'sep' ? Object.keys(USERS).filter(x => x !== 'sep') : SURVEYORS;
    const wl = us.map(x => [x, DB.hoSo.filter(h => ownerOf(h) === x).length, DB.hoSo.filter(h => ownerOf(h) === x && slaInfo(h).cls === 'over').length]);
    const m2 = Math.max(1, ...wl.map(w => w[1]));
    staff = `<div class="card"><h3>👥 Khối lượng việc đang giữ theo nhân sự</h3>${wl.map(([x, n, o]) => `<div class="hbar"><span class="who">${avatar(x, 1)}${USERS[x].name}</span><div class="track"><i style="width:${n / m2 * 100}%;background:${USERS[x].color}"></i></div><b>${n}</b>${o ? `<em class="t-red">${o} quá hạn</em>` : '<em></em>'}</div>`).join('')}</div>`;
  }
  return `<div class="hello">Xin chào <b>${USERS[u].fullName}</b> 👋 ${u === 'sep' ? `Hiện có <b>${active.length}</b> hồ sơ đang chạy, <b class="t-red">${over.length}</b> hồ sơ quá hạn cần chú ý.` : `Bạn có <b>${mine.length}</b> việc đang chờ xử lý${mine.length ? ', hãy làm theo thứ tự <b>nhận trước – làm trước</b>.' : '.'}`}</div>
    <div class="kpis">${k.join('')}</div>${fin}
    <div class="grid2">
      <div class="card span2"><div class="card-h"><h3>${u === 'sep' ? '🚨 Hồ sơ cần chú ý (theo mức độ trễ hạn)' : '📥 Việc cần làm (nhận trước – làm trước)'}</h3><a class="link" onclick="go('${u === 'sep' ? 'list' : 'my'}')">Xem tất cả →</a></div>${rowsHTML(prio, { fifo: u !== 'sep', empty: 'Không có việc nào đang chờ bạn 🎉' })}</div>
      <div class="card"><h3>📊 Hồ sơ theo công đoạn</h3>${counts.map(([s, n]) => `<div class="hbar click" onclick="filterGo('step','${s}')"><span>${STEPS[s].short}</span><div class="track"><i style="width:${n / mx * 100}%;background:${STEPS[s].color}"></i></div><b>${n}</b></div>`).join('')}</div>
      ${staff || `<div class="card"><h3>ℹ️ Gợi ý</h3><ul class="tips"><li>Vào <b>Việc của tôi</b> để xử lý theo đúng thứ tự.</li><li>Thanh màu thời gian: <span class="t-green">xanh</span> = trong hạn, <span class="t-amber">vàng</span> = sắp hạn, <span class="t-red">đỏ</span> = quá hạn.</li><li>Nếu xử lý hồ sơ nhận sau trước hồ sơ nhận trước, hệ thống sẽ yêu cầu ghi lý do và Sếp xem được.</li></ul></div>`}
    </div>`;
}

/* ================= VIỆC CỦA TÔI ================= */
function myHTML() {
  const u = state.user, mine = myTasks();
  let extra = '';
  if (u === 'ngan') {
    const no = DB.hoSo.filter(h => h.status === 'hoan_tat' && remain(h.phiDo) > 0);
    extra = `<div class="card"><h3>📌 Hồ sơ đã trả sản phẩm nhưng còn nợ phí đo (${no.length})</h3>${rowsHTML(no, { empty: 'Không có hồ sơ nợ' })}</div>`;
  }
  if (u === 'nhung') {
    const up = DB.hoSo.filter(h => h.coDichVu && !reached(h, 'dv_bao_gia')).sort((a, b) => a.ngayNhan - b.ngayNhan);
    const no = DB.hoSo.filter(h => h.coDichVu && h.status === 'hoan_tat' && remain(h.phiDV) > 0);
    extra = `<div class="card"><h3>🔜 Hồ sơ dịch vụ sắp chuyển đến (đang ở các bước trước) – ${up.length}</h3>${rowsHTML(up, { empty: 'Không có' })}</div>
      ${no.length ? `<div class="card"><h3>📌 Đã trả sổ nhưng còn nợ phí dịch vụ (${no.length})</h3>${rowsHTML(no)}</div>` : ''}`;
  }
  if (u === 'truong') {
    const mineDo = DB.hoSo.filter(h => h.status === 'dang_do' && h.nguoiDo === 'truong').length;
    extra = `<div class="note">ℹ️ A Trường vừa là người đo vừa là người trình ký: danh sách trên gồm cả <b>hồ sơ đang đo (${mineDo})</b> và <b>hồ sơ chờ trình ký</b>.</div>`;
  }
  return `<div class="note">🔢 Danh sách được sắp xếp theo thời điểm hồ sơ chuyển đến bạn — <b>nhận trước nằm trên, làm trước</b>. Nhấn vào hồ sơ để xử lý.</div>
    <div class="card">${rowsHTML(mine, { fifo: true, empty: 'Bạn không có việc nào đang chờ 🎉' })}</div>${extra}`;
}

/* ================= DANH SÁCH ================= */
function filtered() {
  const f = state.f, q = f.q.trim().toLowerCase();
  return scoped().filter(h => {
    if (q && !(h.id + ' ' + h.chuHo + ' ' + h.sdt + ' ' + h.xa + ' thửa ' + h.soThua + ' tờ ' + h.toBanDo).toLowerCase().includes(q)) return false;
    if (f.step && h.status !== f.step) return false;
    if (f.owner && ownerOf(h) !== f.owner) return false;
    if (f.surveyor && h.nguoiDo !== f.surveyor) return false;
    if (f.dv === 'yes' && !h.coDichVu) return false;
    if (f.dv === 'no' && h.coDichVu) return false;
    if (f.sla && slaInfo(h).cls !== f.sla) return false;
    if (f.pay === 'no' && !(debtDue(h) > 0)) return false;
    if (f.pay === 'du' && !(isDue(h, 'do') && remain(h.phiDo) === 0 && (!h.coDichVu || (h.phiDV.tong && remain(h.phiDV) === 0)))) return false;
    if (f.pay === 'chua' && isDue(h, 'do')) return false;
    return true;
  }).sort((a, b) => b.ngayNhan - a.ngayNhan);
}
function listHTML() {
  const f = state.f, u = state.user, wide = ['sep', 'hieu', 'ngan'].includes(u);
  return `<div class="toolbar">
    <input class="inp search" placeholder="🔍 Tìm mã HS, tên chủ, SĐT, xã, số thửa..." value="${esc(f.q)}" oninput="setF('q',this.value,true)">
    <select class="inp" onchange="setF('step',this.value)"><option value="">Tất cả công đoạn</option>${FLOW.map(s => opt(s, STEPS[s].label, f.step)).join('')}</select>
    ${wide ? `<select class="inp" onchange="setF('owner',this.value)"><option value="">Người đang xử lý: tất cả</option>${Object.keys(USERS).filter(x => x !== 'sep').map(x => opt(x, USERS[x].name, f.owner)).join('')}</select>
    <select class="inp" onchange="setF('surveyor',this.value)"><option value="">Người đo: tất cả</option>${SURVEYORS.map(x => opt(x, USERS[x].name, f.surveyor)).join('')}</select>` : ''}
    <select class="inp" onchange="setF('sla',this.value)"><option value="">Mọi tiến độ</option>${opt('over', 'Quá hạn', f.sla)}${opt('warn', 'Sắp đến hạn', f.sla)}${opt('ok', 'Trong hạn', f.sla)}${opt('done', 'Đã hoàn tất', f.sla)}</select>
    <select class="inp" onchange="setF('pay',this.value)"><option value="">Thu tiền: tất cả</option>${opt('no', 'Còn nợ', f.pay)}${opt('du', 'Đã thu đủ', f.pay)}${opt('chua', 'Chưa đến bước thu', f.pay)}</select>
    <select class="inp" onchange="setF('dv',this.value)"><option value="">Dịch vụ: tất cả</option>${opt('yes', 'Có làm DV ra sổ', f.dv)}${opt('no', 'Chỉ đo đạc', f.dv)}</select>
    <button class="btn ghost" onclick="filterGo('q','')">✕ Xóa lọc</button>
    <button class="btn ghost" onclick="toast('Bản chính thức sẽ hỗ trợ Xuất Excel / In danh sách','info')">⬇ Xuất Excel</button>
  </div><div id="listBox">${listBox()}</div>`;
}
function listBox() { const r = filtered(); return `<div class="muted mb">Tìm thấy <b>${r.length}</b> hồ sơ</div><div class="card p0">${rowsHTML(r)}</div>`; }
function setF(k, v, soft) { state.f[k] = v; if (soft) $('#listBox').innerHTML = listBox(); else render(); }

/* ================= KANBAN ================= */
function cardHTML(h) {
  const s = slaInfo(h), o = ownerOf(h);
  return `<div class="kcard ${s.cls}" onclick="openDetail('${h.id}')">
    <div class="kc-top"><b class="code">${h.id}</b>${h.coDichVu ? '<span class="tag dv">DV</span>' : ''}</div>
    <div class="kc-name">${esc(h.chuHo)}</div><small>Thửa ${h.soThua}, tờ ${h.toBanDo} · ${esc(h.xa)}</small>
    <div class="kc-foot">${o ? `<span class="who">${avatar(o, 1)}${USERS[o].name}</span>` : `<span class="muted">${fmtDate(completedAt(h))}</span>`}
    ${h.status !== 'hoan_tat' ? `<span class="kc-time ${s.cls}">${fmtDur(s.el * DAY)}</span>` : ''}</div></div>`;
}
function kanbanHTML() {
  const list = scoped();
  return `<div class="note">Mỗi cột là một công đoạn, thẻ trong cột xếp theo thứ tự đến trước. Viền <span class="t-red">đỏ</span> = quá hạn, <span class="t-amber">vàng</span> = sắp hạn.</div>
  <div class="kanban">${FLOW.map(s => {
    let items = list.filter(h => h.status === s).sort((a, b) => enteredAt(a) - enteredAt(b)); const total = items.length;
    if (s === 'hoan_tat') items = items.sort((a, b) => completedAt(b) - completedAt(a)).slice(0, 8);
    return `<div class="kcol"><div class="khead" style="--c:${STEPS[s].color}"><div><b>${STEPS[s].short}</b><span class="cnt">${total}</span></div><small>${s === 'hoan_tat' ? '8 hồ sơ gần nhất' : ownerLabel(s) + ' · hạn ' + STEPS[s].sla + ' ngày'}</small></div>
      <div class="kbody">${items.map(cardHTML).join('') || '<div class="kempty">Trống</div>'}</div></div>`;
  }).join('')}</div>`;
}

/* ================= TÀI CHÍNH ================= */
function financeHTML() {
  const u = state.user, tabs = u === 'ngan' ? ['do'] : u === 'nhung' ? ['dv'] : ['do', 'dv'];
  if (!tabs.includes(state.finTab)) state.finTab = tabs[0];
  const kind = state.finTab, st = finStats(kind), ff = state.finFilter;
  let rows = scoped().filter(h => kind === 'do' || (h.coDichVu && h.phiDV.tong > 0));
  const fee = h => kind === 'do' ? h.phiDo : h.phiDV;
  rows = rows.filter(h => { const r = remain(fee(h)), d = isDue(h, kind); return !ff || (ff === 'no' && d && r > 0) || (ff === 'du' && r === 0) || (ff === 'cho' && !d && r > 0); })
    .sort((a, b) => (isDue(b, kind) && remain(fee(b)) > 0) - (isDue(a, kind) && remain(fee(a)) > 0) || b.ngayNhan - a.ngayNhan);
  const tx = scoped().flatMap(h => fee(h).thu.map(p => ({ ...p, h }))).sort((a, b) => b.at - a.at).slice(0, 15);
  const status = h => { const r = remain(fee(h)); return r === 0 ? '<span class="badge green">Đã thu đủ</span>' : isDue(h, kind) ? '<span class="badge red">Còn nợ</span>' : '<span class="badge gray">Chưa đến bước thu</span>'; };
  return `${tabs.length > 1 ? `<div class="tabs">${tabs.map(t => `<button class="tab ${t === kind ? 'active' : ''}" onclick="state.finTab='${t}';render()">${t === 'do' ? '📐 Phí đo đạc (Ngân thu)' : '📜 Phí dịch vụ ra sổ (Nhung thu)'}</button>`).join('')}</div>` : ''}
  <div class="kpis">
    ${kpi('🧾', 'Tổng phải thu', money(st.tong), 'indigo', null, st.n + ' hồ sơ')}
    ${kpi('💵', 'Đã thu', money(st.thu), 'green', null, Math.round(st.thu / Math.max(1, st.tong) * 100) + '% tổng phải thu')}
    ${kpi('🤝', 'Khách đã tạm ứng', money(st.ung), 'teal')}
    ${kpi('📌', 'Còn nợ (đã đến hạn)', money(st.no), 'red', null, st.soNo + ' hồ sơ')}
    ${kpi('🕒', 'Chưa đến bước thu', money(st.chuaDen), 'gray')}
  </div>
  <div class="grid2">
    <div class="card span2 p0"><div class="card-h pad"><h3>Chi tiết theo hồ sơ</h3>
      <select class="inp" onchange="state.finFilter=this.value;render()"><option value="">Tất cả</option>${opt('no', 'Còn nợ', ff)}${opt('du', 'Đã thu đủ', ff)}${opt('cho', 'Chưa đến bước thu', ff)}</select></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Mã HS</th><th>Chủ hồ sơ</th><th>Công đoạn</th><th class="r">Tổng phí</th><th class="r">Đã tạm ứng</th><th class="r">Đã thu (tổng)</th><th class="r">Còn lại</th><th>Trạng thái</th></tr></thead>
      <tbody>${rows.map(h => { const f = fee(h); return `<tr onclick="openDetail('${h.id}')"><td><b class="code">${h.id}</b></td><td><b>${esc(h.chuHo)}</b><small>${h.sdt}</small></td><td>${stepBadge(h.status)}</td>
        <td class="r">${money(f.tong)}</td><td class="r">${money(advance(f))}</td><td class="r t-green">${money(paid(f))}</td><td class="r ${remain(f) && isDue(h, kind) ? 't-red b' : ''}">${money(remain(f))}</td><td>${status(h)}</td></tr>`; }).join('') || '<tr><td colspan="8" class="empty">Không có dữ liệu</td></tr>'}</tbody></table></div></div>
    <div class="card"><h3>🧾 Sổ thu tiền gần đây</h3><div class="txs">${tx.map(p => `<div class="tx" onclick="openDetail('${p.h.id}')"><div><b>${money(p.soTien)}</b><small>${p.h.id} · ${esc(p.h.chuHo)}</small></div><div class="r"><span class="badge ${p.loai === 'Tạm ứng' ? 'teal' : 'green'}">${p.loai}</span><small>${fmtDT(p.at)} · ${USERS[p.by].name}</small></div></div>`).join('') || '<div class="empty">Chưa có khoản thu</div>'}</div></div>
  </div>`;
}

/* ================= BÁO CÁO (SẾP) ================= */
function reportHTML() {
  const all = DB.hoSo, since = Date.now() - 30 * DAY, segs = all.flatMap(h => segments(h).map(s => ({ ...s, h })));
  const users = Object.keys(USERS).filter(u => u !== 'sep');
  const rows = users.map(u => {
    const hold = all.filter(h => ownerOf(h) === u), over = hold.filter(h => slaInfo(h).cls === 'over');
    const done = segs.filter(s => s.by === u && s.end), done30 = done.filter(s => s.end >= since);
    const ontime = done.filter(s => (s.end - s.start) / DAY <= slaOf(s.h, s.step));
    const avg = done.length ? done.reduce((a, s) => a + (s.end - s.start), 0) / done.length : 0;
    const fifo = all.flatMap(h => h.history).filter(e => e.by === u && e.fifo).length;
    return { u, hold: hold.length, over: over.length, done30: done30.length, avg, pct: done.length ? Math.round(ontime.length / done.length * 100) : 100, fifo };
  });
  const steps = FLOW.filter(s => s !== 'hoan_tat').map(s => { const d = segs.filter(x => x.step === s && x.end); return { s, n: d.length, avg: d.length ? d.reduce((a, x) => a + (x.end - x.start), 0) / d.length / DAY : 0, sla: STEPS[s].sla }; });
  const mx = Math.max(...steps.map(x => Math.max(x.avg, x.sla)));
  return `<div class="card p0"><div class="card-h pad"><h3>👥 Hiệu suất theo nhân sự</h3><span class="muted">Đếm theo các công đoạn mỗi người đã xử lý</span></div>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nhân sự</th><th class="r">Đang giữ</th><th class="r">Quá hạn</th><th class="r">Đã xử lý (30 ngày)</th><th class="r">TB thời gian / việc</th><th>Tỷ lệ đúng hạn</th><th class="r">Số lần làm "nhảy cóc"</th></tr></thead>
    <tbody>${rows.map(r => `<tr onclick="filterGo('owner','${r.u}')"><td><span class="who">${avatar(r.u, 1)}<span><b>${USERS[r.u].name}</b><small>${USERS[r.u].role}</small></span></span></td>
      <td class="r b">${r.hold}</td><td class="r ${r.over ? 't-red b' : ''}">${r.over}</td><td class="r">${r.done30}</td><td class="r">${r.avg ? fmtDur(r.avg) : '—'}</td>
      <td><div class="pbar ${r.pct < 70 ? 'red' : r.pct < 90 ? 'amber' : ''}"><i style="width:${r.pct}%"></i><span>${r.pct}%</span></div></td><td class="r ${r.fifo ? 't-amber b' : ''}">${r.fifo}</td></tr>`).join('')}</tbody></table></div></div>
  <div class="card"><h3>⏱️ Thời gian xử lý trung bình từng công đoạn so với hạn chuẩn (tìm điểm nghẽn)</h3>
    ${steps.map(x => `<div class="sbar"><span>${STEPS[x.s].label}<small>${x.n} lượt</small></span><div class="track"><i style="width:${x.avg / mx * 100}%;background:${x.avg > x.sla ? '#ef4444' : STEPS[x.s].color}"></i><u style="left:${x.sla / mx * 100}%" title="Hạn chuẩn"></u></div><b class="${x.avg > x.sla ? 't-red' : ''}">${x.avg.toFixed(1)} / ${x.sla} ngày</b></div>`).join('')}
    <div class="muted small">Vạch đen = hạn chuẩn của công đoạn. Thanh đỏ = trung bình đang vượt hạn.</div></div>`;
}

/* ================= QUY TRÌNH ================= */
function flowHTML() {
  const node = (s, act) => `<div class="fnode" style="--c:${STEPS[s] ? STEPS[s].color : '#64748b'}"><b>${STEPS[s] ? STEPS[s].label : 'Tiếp nhận hồ sơ'}</b><span class="who">${STEPS[s] ? (ownerLabel(s)) : 'Ngân'}</span><small>${act}</small>${STEPS[s] && STEPS[s].sla ? `<em>Hạn chuẩn: ${STEPS[s].sla} ngày</em>` : ''}</div>`;
  return `<div class="card"><h3>🔀 Sơ đồ quy trình xử lý hồ sơ</h3>
    <div class="flow">
      ${node('tiep', 'Dân đến đăng ký đo. Ngân nhập thông tin hồ sơ lên hệ thống, thu tạm ứng (nếu có), đánh dấu có làm dịch vụ ra sổ hay không.')}<i class="arr">➜</i>
      ${node('cho_phan_cong', 'A Hiệu nhận hồ sơ, phân công cho A Huy / A Thắng / A Trường, đặt hạn hoàn thành.')}<i class="arr">➜</i>
      ${node('dang_do', 'Người được giao đi đo, làm sản phẩm trích đo. Xong bấm chuyển trình ký.')}<i class="arr">➜</i>
      ${node('cho_trinh_ky', 'A Trường trình ký, ra sản phẩm. Có thể trả lại để sửa.')}<i class="arr">➜</i>
      ${node('cho_thu_tien', 'Ngân thu tiền đo, trả sản phẩm. Ghi nhận đã thu / còn nợ.')}
    </div>
    <div class="fbranch">
      <div class="fb-label">Hồ sơ <b>KHÔNG</b> làm dịch vụ ➜ ${node('hoan_tat', 'Kết thúc hồ sơ.')}</div>
      <div class="fb-label">Hồ sơ <b>CÓ</b> làm dịch vụ ➜ <div class="flow">${node('dv_bao_gia', 'Nhung báo giá dịch vụ, thu tạm ứng.')}<i class="arr">➜</i>${node('dv_dang_lam', 'Nhung làm hồ sơ ra sổ.')}<i class="arr">➜</i>${node('dv_tra_so', 'Trả sổ cho khách, thu nốt tiền.')}<i class="arr">➜</i>${node('hoan_tat', 'Kết thúc hồ sơ.')}</div></div>
    </div></div>
  <div class="grid2">
    <div class="card"><h3>🔐 Phân quyền theo tài khoản</h3><table class="tbl"><thead><tr><th>Tài khoản</th><th>Được xem</th><th>Được thao tác</th></tr></thead><tbody>
      <tr><td><b>Ngân</b></td><td>Hồ sơ mình tiếp nhận</td><td>Tiếp nhận hồ sơ, thu tiền đo, thu nợ phí đo</td></tr>
      <tr><td><b>A Hiệu</b></td><td>Toàn bộ hồ sơ đo</td><td>Phân công người đo, đặt hạn</td></tr>
      <tr><td><b>A Huy, A Thắng</b></td><td>Chỉ hồ sơ được giao</td><td>Báo hoàn thành đo, chuyển trình ký</td></tr>
      <tr><td><b>A Trường</b></td><td>Hồ sơ được giao + hồ sơ chờ trình ký</td><td>Đo + Trình ký / Trả lại sửa</td></tr>
      <tr><td><b>Nhung</b></td><td>Hồ sơ có làm dịch vụ</td><td>Báo giá, làm sổ, thu tiền dịch vụ</td></tr>
      <tr><td><b>Sếp</b></td><td>Toàn bộ</td><td>Xem báo cáo, tài chính, nhắc việc</td></tr></tbody></table></div>
    <div class="card"><h3>❓ Các điểm cần anh/chị xác nhận</h3><ol class="qs">
      <li>"Sếp" có phải là A Hiệu không, hay là một người khác?</li>
      <li>Ngân có cần kiểm tra/bổ sung giấy tờ trước khi chuyển A Hiệu không?</li>
      <li>Hạn xử lý chuẩn của từng công đoạn bao nhiêu ngày (số trên sơ đồ đang là giả định)?</li>
      <li>Chỉ A Trường trình ký, hay người khác cũng được trình ký?</li>
      <li>"Đã ứng" là khách tạm ứng trước, hay nhân viên ứng tiền đi làm (chi phí)?</li>
      <li>Có được trả sản phẩm khi khách còn nợ không?</li>
      <li>Khách quyết định làm dịch vụ từ lúc đăng ký hay sau khi có sản phẩm đo?</li>
      <li>Báo giá dịch vụ có bảng giá cố định hay tùy hồ sơ? Có cần in phiếu thu / báo giá?</li>
      <li>Có cần nhắn SMS/Zalo báo khách khi có sản phẩm / có sổ không?</li>
      <li>Có cần đính kèm file (bản vẽ, scan giấy tờ) vào hồ sơ không?</li>
    </ol></div></div>`;
}

/* ================= CHI TIẾT HỒ SƠ ================= */
function timelineHTML(h) {
  const path = pathFor(h), cur = path.indexOf(h.status);
  const first = `<div class="tl-item done"><div class="dot"></div><div><b>Tiếp nhận hồ sơ</b><div class="tl-meta">${fmtDT(h.ngayNhan)} · Ngân</div></div></div>`;
  return `<div class="tl">${first}${path.map((s, i) => {
    const sg = seg(h, s); let cls = i < cur ? 'done' : i === cur ? (s === 'hoan_tat' ? 'done' : 'cur') : 'todo', body;
    if (s === 'hoan_tat') body = cls === 'done' ? `${fmtDT(completedAt(h))} · Tổng thời gian: <b>${fmtDur(completedAt(h) - h.ngayNhan)}</b>` : 'Chưa hoàn tất';
    else if (cls === 'done' && sg.start) { const d = sg.end - sg.start, over = d / DAY > slaOf(h, s); body = `${fmtDT(sg.start)} → ${fmtDT(sg.end)}<br>Mất <b class="${over ? 't-red' : 't-green'}">${fmtDur(d)}</b> / hạn ${slaOf(h, s)} ngày ${over ? '⚠ trễ' : '✓'} · ${sg.by ? USERS[sg.by].name : ''}`; }
    else if (cls === 'cur') { const si = slaInfo(h); cls += ' ' + si.cls; body = `Bắt đầu ${fmtDT(sg.start)}<br>Đã <b>${fmtDur(si.el * DAY)}</b> / hạn ${si.sla} ngày · Đang chờ <b>${USERS[ownerOf(h)].name}</b>`; }
    else body = `Hạn chuẩn ${STEPS[s].sla} ngày · ${ownerLabel(s)}`;
    return `<div class="tl-item ${cls}"><div class="dot"></div><div><b>${STEPS[s].label}</b><div class="tl-meta">${body}</div></div></div>`;
  }).join('')}</div>`;
}
function feeBox(h, kind) {
  const f = kind === 'do' ? h.phiDo : h.phiDV;
  return `<div class="feebox"><h4>${kind === 'do' ? '📐 Phí đo đạc' : '📜 Phí dịch vụ ra sổ'}</h4>
    ${kind === 'dv' && !f.tong ? '<div class="muted">Chưa báo giá</div>' : `<div class="fgrid"><span>Tổng phí</span><b>${money(f.tong)}</b><span>Đã tạm ứng</span><b class="t-teal">${money(advance(f))}</b><span>Đã thu (tổng)</span><b class="t-green">${money(paid(f))}</b><span>Còn lại</span><b class="${remain(f) ? 't-red' : ''}">${money(remain(f))}</b></div>
    ${f.thu.length ? `<div class="plist">${f.thu.map(p => `<div><span>${fmtDT(p.at)} · ${p.loai}</span><b>${money(p.soTien)}</b><small>${USERS[p.by].name}</small></div>`).join('')}</div>` : ''}`}</div>`;
}
function payForm(h, kind) {
  const f = kind === 'do' ? h.phiDo : h.phiDV;
  return `<div class="payform"><span>Ghi nhận thu ${kind === 'do' ? 'phí đo' : 'phí dịch vụ'} – còn lại <b>${money(remain(f))}</b>:</span>
    <input class="inp" type="number" id="pay_${kind}" value="${remain(f)}" step="100000">
    <select class="inp" id="payType_${kind}"><option>Thanh toán</option><option>Tạm ứng</option></select>
    <button class="btn green" onclick="actPay('${h.id}','${kind}')">💵 Ghi nhận thu</button></div>`;
}
function actionHTML(h) {
  const u = state.user, o = ownerOf(h), id = h.id;
  if (h.status === 'hoan_tat') {
    let s = '';
    if (u === 'ngan' && remain(h.phiDo) > 0) s += payForm(h, 'do');
    if (u === 'nhung' && h.coDichVu && remain(h.phiDV) > 0) s += payForm(h, 'dv');
    return `<div class="action done"><b>✅ Hồ sơ đã hoàn tất</b>${debtDue(h) ? ` – <span class="t-red">còn nợ ${money(debtDue(h))}</span>` : ''}${s}</div>`;
  }
  if (u !== o) {
    return `<div class="action wait"><span>⏳ Hồ sơ đang ở bước <b>${STEPS[h.status].label}</b> – chờ <b>${USERS[o].name}</b> xử lý.</span>
      ${u === 'sep' || u === 'hieu' ? `<button class="btn ghost sm" onclick="toast('Đã gửi nhắc việc tới ${USERS[o].name}','info')">🔔 Nhắc việc</button>` : ''}</div>`;
  }
  const head = `<div class="act-h">👉 Việc của bạn: <b>${STEPS[h.status].label}</b></div>`;
  const note = `<input class="inp" id="actNote" placeholder="Ghi chú (không bắt buộc)">`;
  switch (h.status) {
    case 'cho_phan_cong': return `<div class="action">${head}<div class="frow">
        <select class="inp" id="asWho"><option value="">-- Chọn người đo --</option>${SURVEYORS.map(x => `<option value="${x}">${USERS[x].name} (đang giữ ${DB.hoSo.filter(k => ownerOf(k) === x).length} việc)</option>`).join('')}</select>
        <label class="inl">Hạn <input class="inp w70" type="number" id="asDays" value="5" min="1"> ngày</label>${note}
        <button class="btn primary" onclick="actAssign('${id}')">Phân công ➜</button></div></div>`;
    case 'dang_do': return `<div class="action">${head}<div class="frow">${note}<button class="btn primary" onclick="actSimple('${id}','cho_trinh_ky','Hoàn thành đo & SP trích đo – chuyển trình ký')">✔ Hoàn thành SP – chuyển trình ký ➜</button></div></div>`;
    case 'cho_trinh_ky': return `<div class="action">${head}<div class="frow">${note}<button class="btn primary" onclick="actSimple('${id}','cho_thu_tien','Đã trình ký, ra sản phẩm – chuyển Ngân thu tiền')">✍ Đã ký – chuyển Ngân thu tiền ➜</button><button class="btn danger" onclick="actReturn('${id}')">↩ Trả lại sửa</button></div></div>`;
    case 'cho_thu_tien': return `<div class="action">${head}
        <div class="frow"><label class="inl">Tổng phí đo <input class="inp w140" type="number" id="tongDo" value="${h.phiDo.tong}" step="100000"></label><button class="btn ghost sm" onclick="actSetTong('${id}')">Cập nhật</button></div>
        ${payForm(h, 'do')}
        <div class="frow">${note}<button class="btn primary" onclick="actFinishDo('${id}')">${h.coDichVu ? 'Trả SP – chuyển Nhung làm dịch vụ ➜' : 'Trả sản phẩm – hoàn tất hồ sơ ✔'}</button></div></div>`;
    case 'dv_bao_gia': return `<div class="action">${head}<div class="frow">
        <label class="inl">Giá dịch vụ <input class="inp w140" type="number" id="dvGia" value="10000000" step="500000"></label>
        <label class="inl">Khách tạm ứng <input class="inp w140" type="number" id="dvUng" value="5000000" step="500000"></label>
        <button class="btn ghost sm" onclick="toast('Bản chính thức: in / gửi phiếu báo giá cho khách','info')">🖨 In báo giá</button></div>
        <div class="frow">${note}<button class="btn primary" onclick="actQuote('${id}')">Khách đồng ý – bắt đầu làm hồ sơ ➜</button></div></div>`;
    case 'dv_dang_lam': return `<div class="action">${head}${payForm(h, 'dv')}<div class="frow">${note}<button class="btn primary" onclick="actSimple('${id}','dv_tra_so','Đã có sổ – chờ trả khách & thu tiền')">📗 Đã có sổ ➜</button></div></div>`;
    case 'dv_tra_so': return `<div class="action">${head}${payForm(h, 'dv')}<div class="frow">${note}<button class="btn primary" onclick="actFinishDV('${id}')">Trả sổ – hoàn tất ✔</button></div></div>`;
  }
  return '';
}
function openDetail(id) {
  const h = get(id); if (!h) return;
  const log = [...h.history].reverse().map(e => `<div class="log"><span class="lt">${fmtDT(e.at)}</span>${avatar(e.by, 1)}<div><b>${USERS[e.by].name}</b>: ${esc(e.action)}${e.note ? `<div class="muted">📝 ${esc(e.note)}</div>` : ''}${e.fifo ? `<div class="fifo">⚠ Xử lý trước hồ sơ nhận trước – lý do: ${esc(e.fifo)}</div>` : ''}</div></div>`).join('');
  openModal(`<div class="m-head"><div><h2>${h.id} · ${esc(h.chuHo)}</h2><div class="m-sub">${stepBadge(h.status)} ${h.coDichVu ? '<span class="tag dv">Có làm DV ra sổ</span>' : '<span class="tag">Chỉ đo đạc</span>'} <span class="muted">Nhận ${fmtDT(h.ngayNhan)} (${ago(h.ngayNhan)})</span></div></div><button class="x" onclick="closeModal()">✕</button></div>
    ${actionHTML(h)}
    <div class="m-grid">
      <div>
        <div class="sec-t">Thông tin hồ sơ</div>
        <div class="info"><span>Chủ hồ sơ</span><b>${esc(h.chuHo)}</b><span>Điện thoại</span><b>${esc(h.sdt)}</b><span>CCCD</span><b>${esc(h.cccd || '—')}</b>
          <span>Thửa đất</span><b>Thửa ${h.soThua}, tờ bản đồ ${h.toBanDo}</b><span>Địa chỉ</span><b>${esc(h.xa)}</b><span>Diện tích (ước)</span><b>${h.dienTich} m²</b>
          <span>Loại công việc</span><b>${esc(h.loai)}</b><span>Người đo</span><b>${h.nguoiDo ? USERS[h.nguoiDo].name : 'Chưa phân công'}</b><span>Hẹn trả khách</span><b>${fmtDate(h.hanTra)}</b>${h.ghiChu ? `<span>Ghi chú</span><b>${esc(h.ghiChu)}</b>` : ''}</div>
        <div class="sec-t">Tài chính</div>${feeBox(h, 'do')}${h.coDichVu ? feeBox(h, 'dv') : ''}
      </div>
      <div><div class="sec-t">Tiến độ từng công đoạn</div>${timelineHTML(h)}<div class="sec-t">Nhật ký thao tác</div><div class="logs">${log}</div></div>
    </div>`, true);
}

/* ================= THAO TÁC ================= */
function askReason(html) {
  return new Promise(res => {
    window._ar = v => { closeModal('modal2'); res(v); };
    openModal(`<div class="m-head"><h2>⚠ Làm không đúng thứ tự</h2></div><p>${html}</p><textarea class="inp" id="arText" rows="3" placeholder="VD: Khách ưu tiên, hồ sơ trước đang chờ bổ sung giấy tờ..."></textarea>
      <div class="m-foot"><button class="btn ghost" onclick="_ar(null)">Quay lại làm theo thứ tự</button><button class="btn primary" onclick="const v=document.getElementById('arText').value.trim(); if(!v){toast('Vui lòng ghi lý do','err');return;} _ar(v)">Xác nhận & tiếp tục</button></div>`, false, 'modal2');
  });
}
async function fifoGuard(h) {
  const o = ownerOf(h), ahead = DB.hoSo.filter(x => x !== h && x.status === h.status && ownerOf(x) === o && enteredAt(x) < enteredAt(h));
  if (!ahead.length) return '';
  return askReason(`Còn <b>${ahead.length}</b> hồ sơ đến trước đang chờ ở công đoạn này: <b>${ahead.map(x => x.id).join(', ')}</b>.<br>Bạn đang xử lý hồ sơ nhận sau trước. Hệ thống sẽ lưu lý do và Sếp có thể xem.`);
}
function move(h, to, action, fifo) {
  const note = ($('#actNote') || {}).value || '';
  h.history.push({ at: Date.now(), by: state.user, action, to, note: note.trim(), fifo: fifo || undefined });
  h.status = to; saveDB();
}
function after(msg) { closeModal(); render(); toast(msg); }

async function actAssign(id) {
  const h = get(id), who = $('#asWho').value, days = +$('#asDays').value || 5;
  if (!who) return toast('Vui lòng chọn người đo', 'err');
  const r = await fifoGuard(h); if (r === null) return;
  h.nguoiDo = who; h.sla.dang_do = days;
  move(h, 'dang_do', `Phân công đo cho ${USERS[who].name} (hạn ${days} ngày)`, r);
  after(`Đã phân công ${h.id} cho ${USERS[who].name}`);
}
async function actSimple(id, to, action) {
  const h = get(id), r = await fifoGuard(h); if (r === null) return;
  move(h, to, action, r); after(`${h.id}: ${action}`);
}
function actReturn(id) {
  const h = get(id), n = $('#actNote').value.trim();
  if (!n) return toast('Vui lòng ghi lý do trả lại vào ô ghi chú', 'err');
  move(h, 'dang_do', 'Trả lại để chỉnh sửa sản phẩm'); after(`Đã trả lại ${h.id} cho ${USERS[h.nguoiDo].name}`);
}
function actSetTong(id) {
  const h = get(id), v = +$('#tongDo').value; if (!(v > 0)) return toast('Số tiền không hợp lệ', 'err');
  h.history.push({ at: Date.now(), by: state.user, action: `Cập nhật tổng phí đo: ${money(h.phiDo.tong)} → ${money(v)}`, to: null });
  h.phiDo.tong = v; saveDB(); openDetail(id); toast('Đã cập nhật tổng phí đo');
}
function actPay(id, kind) {
  const h = get(id), fee = kind === 'do' ? h.phiDo : h.phiDV, v = +$('#pay_' + kind).value, type = $('#payType_' + kind).value;
  if (!(v > 0)) return toast('Số tiền không hợp lệ', 'err');
  if (v > remain(fee)) return toast('Số tiền vượt quá số còn phải thu', 'err');
  fee.thu.push({ at: Date.now(), soTien: v, loai: type, by: state.user });
  h.history.push({ at: Date.now(), by: state.user, action: `Thu ${kind === 'do' ? 'phí đo' : 'phí dịch vụ'} (${type}): ${money(v)}`, to: null });
  saveDB(); render(); openDetail(id); toast(`Đã ghi nhận thu ${money(v)}`);
}
async function actFinishDo(id) {
  const h = get(id), r0 = remain(h.phiDo);
  if (r0 > 0 && !confirm(`Khách còn nợ ${money(r0)} phí đo.\nVẫn trả sản phẩm và ghi nhận công nợ?`)) return;
  const r = await fifoGuard(h); if (r === null) return;
  const to = h.coDichVu ? 'dv_bao_gia' : 'hoan_tat';
  move(h, to, (r0 ? `Trả sản phẩm (còn nợ ${money(r0)})` : 'Đã thu đủ tiền đo, trả sản phẩm') + (h.coDichVu ? ' – chuyển Nhung làm dịch vụ ra sổ' : ' – hoàn tất'), r);
  after(h.coDichVu ? `Đã chuyển ${h.id} sang Nhung làm dịch vụ` : `Hồ sơ ${h.id} đã hoàn tất`);
}
async function actQuote(id) {
  const h = get(id), gia = +$('#dvGia').value, ung = +$('#dvUng').value || 0;
  if (!(gia > 0)) return toast('Nhập giá dịch vụ', 'err');
  if (ung > gia) return toast('Tạm ứng không được lớn hơn giá dịch vụ', 'err');
  const r = await fifoGuard(h); if (r === null) return;
  h.phiDV.tong = gia;
  if (ung > 0) h.phiDV.thu.push({ at: Date.now(), soTien: ung, loai: 'Tạm ứng', by: state.user });
  move(h, 'dv_dang_lam', `Báo giá dịch vụ ${money(gia)}${ung ? ', khách tạm ứng ' + money(ung) : ''} – bắt đầu làm hồ sơ`, r);
  after(`Đã lưu báo giá cho ${h.id}`);
}
async function actFinishDV(id) {
  const h = get(id), r0 = remain(h.phiDV);
  if (r0 > 0 && !confirm(`Khách còn nợ ${money(r0)} phí dịch vụ.\nVẫn trả sổ và ghi nhận công nợ?`)) return;
  const r = await fifoGuard(h); if (r === null) return;
  move(h, 'hoan_tat', r0 ? `Trả sổ cho khách (còn nợ ${money(r0)}) – hoàn tất` : 'Trả sổ cho khách, đã thu đủ – hoàn tất', r);
  after(`Hồ sơ ${h.id} đã hoàn tất`);
}

/* ================= TIẾP NHẬN HỒ SƠ (NGÂN) ================= */
function openIntake() {
  openModal(`<div class="m-head"><h2>＋ Tiếp nhận hồ sơ mới</h2><button class="x" onclick="closeModal()">✕</button></div>
    <div class="form">
      <label>Chủ hồ sơ *<input class="inp" id="iName" placeholder="Họ và tên"></label>
      <label>Số điện thoại *<input class="inp" id="iPhone" placeholder="09xxxxxxxx"></label>
      <label>CCCD<input class="inp" id="iCccd"></label>
      <label>Xã / Phường *<select class="inp" id="iXa">${XA.map(x => `<option>${x}</option>`).join('')}</select></label>
      <label>Số thửa *<input class="inp" id="iThua" type="number"></label>
      <label>Tờ bản đồ *<input class="inp" id="iTo" type="number"></label>
      <label>Diện tích ước (m²)<input class="inp" id="iDt" type="number"></label>
      <label>Loại công việc<select class="inp" id="iLoai">${LOAI_CV.map(x => `<option>${x}</option>`).join('')}</select></label>
      <label>Phí đo dự kiến (đ)<input class="inp" id="iPhi" type="number" value="2000000" step="100000"></label>
      <label>Khách tạm ứng (đ)<input class="inp" id="iUng" type="number" value="0" step="100000"></label>
      <label>Hẹn trả khách sau (ngày)<input class="inp" id="iHen" type="number" value="15"></label>
      <label class="chk"><input type="checkbox" id="iDv"> Khách có làm <b>dịch vụ hồ sơ ra sổ</b></label>
      <label class="full">Ghi chú<textarea class="inp" id="iNote" rows="2"></textarea></label>
    </div>
    <div class="m-foot"><button class="btn ghost" onclick="closeModal()">Hủy</button><button class="btn primary" onclick="saveIntake()">Lưu & chuyển A Hiệu phân công ➜</button></div>`, true);
}
function saveIntake() {
  const v = id => $('#' + id).value.trim();
  if (!v('iName') || !v('iPhone') || !v('iThua') || !v('iTo')) return toast('Vui lòng nhập đủ các trường có dấu *', 'err');
  const now = Date.now(), phi = +v('iPhi') || 0, ung = +v('iUng') || 0;
  if (ung > phi) return toast('Tạm ứng không được lớn hơn phí đo', 'err');
  const h = {
    id: 'HS26-' + String(DB.seq++).padStart(4, '0'), chuHo: v('iName'), sdt: v('iPhone'), cccd: v('iCccd'), xa: v('iXa'), soThua: +v('iThua'), toBanDo: +v('iTo'),
    dienTich: +v('iDt') || 0, loai: v('iLoai'), coDichVu: $('#iDv').checked, status: 'cho_phan_cong', nguoiDo: null, ngayNhan: now,
    hanTra: now + (+v('iHen') || 15) * DAY, ghiChu: v('iNote'), sla: {}, phiDo: { tong: phi, thu: [] }, phiDV: { tong: 0, thu: [] },
    history: [{ at: now, by: 'ngan', action: 'Tiếp nhận hồ sơ, đăng ký lên hệ thống – chuyển A Hiệu phân công', to: 'cho_phan_cong' }]
  };
  if (ung > 0) h.phiDo.thu.push({ at: now, soTien: ung, loai: 'Tạm ứng', by: 'ngan' });
  DB.hoSo.push(h); saveDB(); closeModal(); render();
  toast(`Đã tiếp nhận <b>${h.id}</b> và chuyển A Hiệu phân công`);
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#modal2').classList.contains('show')) window._ar && _ar(null); else closeModal(); } });
render();
