/* =========================================================
 * CẤU HÌNH & DỮ LIỆU MẪU – BẢN DEMO XÁC NHẬN YÊU CẦU
 * (Tên đầy đủ, số liệu, hạn xử lý chỉ là giả định để demo)
 * ========================================================= */
const DAY = 86400000;

/* ---- Tài khoản người dùng ---- */
const USERS = {
  ngan:   { id: 'ngan',   name: 'Ngân',   fullName: 'Ngân',   role: 'Tiếp nhận & Thu ngân',      color: '#e11d48' },
  hieu:   { id: 'hieu',   name: 'A Hiệu', fullName: 'Anh Hiệu',  role: 'Trưởng nhóm – Phân công', color: '#d97706' },
  huy:    { id: 'huy',    name: 'A Huy',  fullName: 'Anh Huy',   role: 'Kỹ thuật đo đạc',         color: '#2563eb' },
  thang:  { id: 'thang',  name: 'A Thắng',fullName: 'Anh Thắng', role: 'Kỹ thuật đo đạc',         color: '#7c3aed' },
  truong: { id: 'truong', name: 'A Trường',fullName: 'Anh Trường',role: 'Kỹ thuật đo & Trình ký', color: '#0891b2' },
  nhung:  { id: 'nhung',  name: 'Nhung',  fullName: 'Nhung',  role: 'Dịch vụ hồ sơ ra sổ',      color: '#059669' },
  sep:    { id: 'sep',    name: 'Sếp',    fullName: 'Giám đốc',  role: 'Quản lý – Xem toàn bộ',   color: '#111827' }
};
const SURVEYORS = ['huy', 'thang', 'truong'];

/* ---- Các công đoạn (owner '@nguoiDo' = người được phân công đo) ---- */
const STEPS = {
  cho_phan_cong: { label: 'Chờ phân công đo',          short: 'Chờ phân công', owner: 'hieu',     sla: 1,  color: '#f59e0b' },
  dang_do:       { label: 'Đo đạc & làm SP trích đo',  short: 'Đang đo',       owner: '@nguoiDo', sla: 5,  color: '#3b82f6' },
  cho_trinh_ky:  { label: 'Trình ký sản phẩm',         short: 'Trình ký',      owner: 'truong',   sla: 2,  color: '#8b5cf6' },
  cho_thu_tien:  { label: 'Thu tiền đo đạc',           short: 'Thu tiền đo',   owner: 'ngan',     sla: 3,  color: '#ec4899' },
  dv_bao_gia:    { label: 'DV: Báo giá dịch vụ ra sổ', short: 'DV báo giá',    owner: 'nhung',    sla: 2,  color: '#14b8a6' },
  dv_dang_lam:   { label: 'DV: Làm hồ sơ ra sổ',       short: 'DV làm sổ',     owner: 'nhung',    sla: 20, color: '#0ea5e9' },
  dv_tra_so:     { label: 'DV: Trả sổ & thu tiền',     short: 'DV trả sổ',     owner: 'nhung',    sla: 5,  color: '#10b981' },
  hoan_tat:      { label: 'Hoàn tất',                  short: 'Hoàn tất',      owner: null,       sla: 0,  color: '#16a34a' }
};
const FLOW = ['cho_phan_cong', 'dang_do', 'cho_trinh_ky', 'cho_thu_tien', 'dv_bao_gia', 'dv_dang_lam', 'dv_tra_so', 'hoan_tat'];

const LOAI_CV = ['Trích đo địa chính', 'Đo tách thửa', 'Đo hợp thửa', 'Đo cắm mốc ranh giới', 'Đo hiện trạng'];
const XA = ['Xã An Phú', 'Xã Hòa Bình', 'Xã Tân Lập', 'Xã Đông Hưng', 'Thị trấn Phú Minh', 'Xã Thanh Xuân'];

function pathFor(h) { return h.coDichVu ? FLOW : FLOW.filter(s => !s.startsWith('dv_')); }

/* ---- Sinh dữ liệu mẫu (tương đối theo ngày hiện tại) ---- */
function seedData() {
  const now = Date.now();
  let s = 20261211;
  const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const names = ['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Văn Cường', 'Phạm Thị Dung', 'Hoàng Văn Em', 'Vũ Thị Hoa', 'Đặng Văn Hùng',
    'Bùi Thị Lan', 'Đỗ Văn Long', 'Ngô Thị Mai', 'Dương Văn Nam', 'Lý Thị Oanh', 'Phan Văn Phúc', 'Trịnh Thị Quyên', 'Mai Văn Sơn',
    'Đinh Thị Thảo', 'Tạ Văn Tuấn', 'Lương Thị Uyên', 'Hồ Văn Vinh', 'Cao Thị Xuân', 'Chu Văn Yên', 'Kiều Thị Ánh', 'Lâm Văn Bảo', 'Tô Thị Chi'];

  // [trạng thái, số ngày trước khi nhận, có dịch vụ, người đo, còn nợ]
  const specs = [
    ['cho_phan_cong', 0.2, false, null], ['cho_phan_cong', 1.8, false, null], ['cho_phan_cong', 0.6, true, null],
    ['dang_do', 3, false, 'huy'], ['dang_do', 8, false, 'thang'], ['dang_do', 2, true, 'truong'], ['dang_do', 6, true, 'huy'],
    ['dang_do', 1.5, false, 'thang'], ['dang_do', 4, false, 'truong'],
    ['cho_trinh_ky', 6, false, 'huy'], ['cho_trinh_ky', 9, true, 'thang'], ['cho_trinh_ky', 5, false, 'truong'],
    ['cho_thu_tien', 10, false, 'huy'], ['cho_thu_tien', 14, true, 'thang'], ['cho_thu_tien', 8, false, 'truong'],
    ['dv_bao_gia', 12, true, 'huy'], ['dv_dang_lam', 25, true, 'thang'], ['dv_dang_lam', 40, true, 'truong'],
    ['dv_tra_so', 45, true, 'huy', true],
    ['hoan_tat', 20, false, 'thang'], ['hoan_tat', 30, false, 'huy', true], ['hoan_tat', 55, true, 'truong'],
    ['hoan_tat', 15, false, 'truong'], ['hoan_tat', 9, false, 'huy']
  ];
  const base = { cho_phan_cong: 0.4, dang_do: 4, cho_trinh_ky: 1.5, cho_thu_tien: 1.5, dv_bao_gia: 1, dv_dang_lam: 18, dv_tra_so: 3 };
  const leave = (st, h) => ({
    cho_phan_cong: 'Phân công đo cho ' + USERS[h.nguoiDo].name,
    dang_do: 'Hoàn thành đo & SP trích đo – chuyển trình ký',
    cho_trinh_ky: 'Đã trình ký, ra sản phẩm – chuyển Ngân thu tiền',
    cho_thu_tien: h.coDichVu ? 'Đã thu tiền đo – chuyển Nhung làm dịch vụ ra sổ' : 'Đã thu tiền, trả sản phẩm – hoàn tất',
    dv_bao_gia: 'Báo giá dịch vụ – khách đồng ý, bắt đầu làm hồ sơ',
    dv_dang_lam: 'Đã có sổ – chờ trả khách & thu tiền',
    dv_tra_so: 'Trả sổ cho khách – hoàn tất'
  }[st]);

  const list = specs.map((sp, i) => {
    const [status, daysAgo, coDV, nguoiDo, debt] = sp;
    const d0 = now - daysAgo * DAY;
    const h = {
      id: '', chuHo: names[i], sdt: '09' + Math.floor(10000000 + rnd() * 89999999), cccd: '0' + Math.floor(10000000000 + rnd() * 89999999999),
      xa: pick(XA), soThua: 50 + Math.floor(rnd() * 900), toBanDo: 1 + Math.floor(rnd() * 40), dienTich: 80 + Math.floor(rnd() * 900),
      loai: pick(LOAI_CV), coDichVu: coDV, status, nguoiDo, ngayNhan: d0, hanTra: d0 + 15 * DAY, ghiChu: '', sla: {},
      phiDo: { tong: pick([1500000, 2000000, 2500000, 3000000, 3500000]), thu: [] },
      phiDV: { tong: 0, thu: [] }, history: []
    };
    if (rnd() < 0.5) h.phiDo.thu.push({ at: d0, soTien: pick([500000, 1000000]), loai: 'Tạm ứng', by: 'ngan' });
    h.history.push({ at: d0, by: 'ngan', action: 'Tiếp nhận hồ sơ, đăng ký lên hệ thống – chuyển A Hiệu phân công', to: 'cho_phan_cong' });

    const path = pathFor(h), idx = path.indexOf(status), done = path.slice(0, idx);
    let durs = done.map(st => base[st] * (0.6 + rnd() * 0.9));
    const total = durs.reduce((a, b) => a + b, 0), avail = daysAgo * (status === 'hoan_tat' ? 0.97 : 0.8);
    if (total > avail) durs = durs.map(d => d * avail / total);
    let t = d0;
    done.forEach((st, k) => {
      t += durs[k] * DAY;
      const by = st === 'dang_do' ? nguoiDo : STEPS[st].owner;
      h.history.push({ at: t, by, action: leave(st, h), to: path[k + 1] });
      if (st === 'cho_thu_tien') {
        const paid = h.phiDo.thu.reduce((a, p) => a + p.soTien, 0);
        const amt = h.phiDo.tong - paid - (debt ? 1000000 : 0);
        if (amt > 0) h.phiDo.thu.push({ at: t, soTien: amt, loai: 'Thanh toán', by: 'ngan' });
      }
      if (st === 'dv_bao_gia') {
        h.phiDV.tong = pick([8000000, 10000000, 12000000, 15000000]);
        h.phiDV.thu.push({ at: t, soTien: h.phiDV.tong / 2, loai: 'Tạm ứng', by: 'nhung' });
      }
      if (st === 'dv_tra_so' && !debt) h.phiDV.thu.push({ at: t, soTien: h.phiDV.tong / 2, loai: 'Thanh toán', by: 'nhung' });
    });
    return h;
  });
  list.sort((a, b) => a.ngayNhan - b.ngayNhan);
  list.forEach((h, i) => h.id = 'HS26-' + String(i + 101).padStart(4, '0'));
  return list;
}
