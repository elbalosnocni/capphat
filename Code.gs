/**
 * PHÁT QUÀ CÔNG NHÂN - V4
 * - Khôi phục các hàm lõi bị mất ở v3 (rowToObj_, publicEmployee_, isDone_, norm_).
 * - Đăng nhập theo quầy: tab Users, mật khẩu băm SHA-256 + salt (nhiều vòng), phiên đăng nhập bằng token.
 * - Mọi API dữ liệu (list/lookup/claim/undo) đều yêu cầu token; quầy phát lấy từ tài khoản, không lấy từ trình duyệt.
 * Sheet DanhSachPhatQua A:I = ID_The_Tu, Ma_NV, So_Phu, Ho_Ten, Bo_Phan, Loai_Qua, Trang_Thai, Thoi_Gian_Nhan, Quay_Phat
 * Sheet Users A:G = Username, Mat_Khau_Moi, Salt, Password_Hash, Quay_Phat, Vai_Tro, Trang_Thai_TK
 */
const CFG = {
  SPREADSHEET_ID: '104qjjB2yDTrD6CJOGOxf-RmLnDDKZX4rlNGGnnq4swo',
  SHEET_NAME: 'DanhSachPhatQua',
  TIME_ZONE: 'Asia/Ho_Chi_Minh',
  HEADERS: ['ID_The_Tu','Ma_NV','So_Phu','Ho_Ten','Bo_Phan','Loai_Qua','Trang_Thai','Thoi_Gian_Nhan','Quay_Phat'],
  GIFT_SHEET_NAME: 'LoaiQua',
  GIFT_HEADERS: ['Loai_Qua','Mau_Ma'],
  GIFT_PALETTE: ['#dbeafe','#dcfce7','#ffedd5','#f3e8ff','#ffe4e6','#ccfbf1','#fef9c3','#e0e7ff','#fce7f3','#ecfccb','#cffafe','#f1f5f9'],
  USER_SHEET_NAME: 'Users',
  USER_HEADERS: ['Username','Mat_Khau_Moi','Salt','Password_Hash','Quay_Phat','Vai_Tro','Trang_Thai_TK'],
  HASH_ROUNDS: 1500,
  SESSION_TTL: 21600,   // 6 giờ (giới hạn tối đa của CacheService)
  MAX_FAIL: 5,          // sai quá số lần này sẽ bị khóa 10 phút
  MIN_PASSWORD: 8
};

/* ===================== ĐIỂM VÀO ===================== */
function doGet(e) {
  // Không còn trả dữ liệu nhân viên qua GET (trước đây ai biết URL cũng đọc được danh sách).
  return json_({success:true, message:'API Phát quà V4 hoạt động'});
}

function doPost(e) {
  try {
    const p = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (p.action === 'login') return json_(login_(p));
    const s = session_(p.token);
    if (!s) return json_({success:false, authRequired:true, message:'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'});
    switch (p.action) {
      case 'list':           return json_(listEmployees_(s));
      case 'lookup':         return json_(lookupEmployee_(p.q || ''));
      case 'claim':          return json_(claimGift_(p, s));
      case 'undo':           return json_(undoGift_(p, s));
      case 'changePassword': return json_(changePassword_(p, s));
      case 'logout':         CacheService.getScriptCache().remove('sess_' + p.token); return json_({success:true});
    }
    return json_({success:false, message:'Action không hợp lệ'});
  } catch (err) { return json_({success:false, message:err.message || String(err)}); }
}

/* ===================== TIỆN ÍCH CHUNG ===================== */
function db_() {
  const ss = CFG.SPREADSHEET_ID ? SpreadsheetApp.openById(CFG.SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Chưa cấu hình SPREADSHEET_ID trong CFG.');
  return ss;
}
function sheet_() {
  const ss = db_();
  let sh = ss.getSheetByName(CFG.SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(CFG.SHEET_NAME);
    sh.setFrozenRows(1);
    sh.getRange(1,1,1,CFG.HEADERS.length).setFontWeight('bold');
  }
  const first = sh.getRange(1,1,1,CFG.HEADERS.length).getDisplayValues()[0];
  if (first.every(v => !String(v).trim())) sh.getRange(1,1,1,CFG.HEADERS.length).setValues([CFG.HEADERS]);
  return sh;
}
function setupSheet() { return sheet_(); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function isDone_(s) { return /đã nhận|da nhan|đã phát|da phat/i.test(String(s||'')); }
function norm_(s) { return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toUpperCase().replace(/[^A-Z0-9]/g,''); }
function rowToObj_(r, rowIndex, stt) {
  return {rowIndex:rowIndex, stt:stt||0, idTheTu:String(r[0]||'').trim(), maNV:String(r[1]||'').trim(),
    soPhu:String(r[2]||'').trim(), hoTen:String(r[3]||'').trim(), boPhan:String(r[4]||'').trim(),
    loaiQua:String(r[5]||'').trim(), trangThai:String(r[6]||'').trim(),
    thoiGian:String(r[7]||'').trim(), quayPhat:String(r[8]||'').trim()};
}
// DTO công khai: tuyệt đối không trả ID thẻ về trình duyệt.
function publicEmployee_(e) {
  return {rowIndex:e.rowIndex, stt:e.stt, maNV:e.maNV, soPhu:e.soPhu, hoTen:e.hoTen,
    boPhan:e.boPhan, loaiQua:e.loaiQua, trangThai:e.trangThai, thoiGian:e.thoiGian, quayPhat:e.quayPhat};
}

/* ===================== XÁC THỰC / USERS ===================== */
function hex_(bytes) { return bytes.map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join(''); }
function sha_(str) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, str, Utilities.Charset.UTF_8)); }
function newSalt_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g,''); }
function hashPw_(pw, salt) {
  const seed = salt + '|' + pw;
  let h = sha_(seed);
  for (let i = 0; i < CFG.HASH_ROUNDS; i++) h = sha_(h + seed);
  return h;
}
function safeEq_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Tạo tab Users. Nếu là tab mới, tạo tài khoản admin với mật khẩu ngẫu nhiên (xem trong Executions log). */
function usersSheet_() {
  const ss = db_();
  let sh = ss.getSheetByName(CFG.USER_SHEET_NAME);
  if (sh) return sh;
  sh = ss.insertSheet(CFG.USER_SHEET_NAME);
  const n = CFG.USER_HEADERS.length;
  sh.getRange(1,1,1,n).setValues([CFG.USER_HEADERS]).setFontWeight('bold').setBackground('#173b73').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  sh.getRange(2,1,500,2).setNumberFormat('@');              // giữ nguyên số 0 đầu của mật khẩu
  sh.getRange('B1').setNote('Nhập mật khẩu mới vào cột này. Hệ thống tự mã hóa sang Salt/Password_Hash rồi xóa mật khẩu gốc.');
  sh.getRange('E1').setNote('Tên quầy ghi vào cột Quay_Phat khi phát quà. Để trống = dùng Username.');
  sh.getRange('F1').setNote('quay = nhân viên quầy; admin = được hoàn tác mọi giao dịch.');
  sh.getRange('G1').setNote('Hoạt động hoặc Khóa. Tài khoản Khóa không đăng nhập được (phiên đang mở hết hiệu lực sau tối đa 6 giờ).');
  sh.getRange(2,6,500,1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['quay','admin'], true).build());
  sh.getRange(2,7,500,1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Hoạt động','Khóa'], true).build());
  sh.setColumnWidths(1,1,150); sh.setColumnWidths(2,1,170); sh.setColumnWidths(5,3,130);
  sh.hideColumns(3,2);                                       // ẩn Salt và Password_Hash
  const pw = Utilities.getUuid().replace(/-/g,'').slice(0,10), salt = newSalt_();
  sh.getRange(2,1,1,7).setValues([['admin','',salt,hashPw_(pw,salt),'Quầy Admin','admin','Hoạt động']]);
  Logger.log('TÀI KHOẢN ADMIN BAN ĐẦU: admin / ' + pw + '  (hãy đăng nhập và đổi mật khẩu ngay)');
  return sh;
}

/** Mã hóa mọi mật khẩu gõ thô ở cột B rồi xóa bản gốc. Gọi tự động khi sửa tab Users và khi đăng nhập. */
function hashPlainPasswords_() {
  const sh = usersSheet_(), last = sh.getLastRow();
  if (last < 2) return 0;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return 0;
  try {
    const v = sh.getRange(2,1,last-1,4).getDisplayValues();
    let n = 0;
    v.forEach(r => {
      if (String(r[0]).trim() && String(r[1]).trim()) {
        r[2] = newSalt_(); r[3] = hashPw_(String(r[1]).trim(), r[2]); r[1] = ''; n++;
      }
    });
    if (n) sh.getRange(2,2,last-1,3).setValues(v.map(r => [r[1], r[2], r[3]]));
    return n;
  } finally { lock.releaseLock(); }
}
/** Chạy thủ công nếu cần: mã hóa ngay các mật khẩu vừa nhập. */
function maHoaMatKhau() { return 'Đã mã hóa ' + hashPlainPasswords_() + ' mật khẩu.'; }
/** Trigger cài đặt (xem installTriggers): tự mã hóa ngay khi sửa cột Mat_Khau_Moi. */
function onUsersEdit_(e) {
  try { if (e && e.range && e.range.getSheet().getName() === CFG.USER_SHEET_NAME && e.range.getColumn() <= 2) hashPlainPasswords_(); } catch (_) {}
}
function installTriggers() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'onUsersEdit_').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('onUsersEdit_').forSpreadsheet(db_()).onEdit().create();
}

function findUser_(username) {
  const sh = usersSheet_(), last = sh.getLastRow();
  if (last < 2) return null;
  const key = String(username).trim().toLowerCase();
  const v = sh.getRange(2,1,last-1,7).getDisplayValues();
  for (let i = 0; i < v.length; i++) {
    if (String(v[i][0]).trim().toLowerCase() === key) {
      const r = v[i];
      return {row:i+2, username:String(r[0]).trim(), salt:r[2], hash:r[3], desk:String(r[4]).trim(),
        role:/admin/i.test(r[5]) ? 'admin' : 'quay', active:!/khóa|khoa|lock|false|^0$/i.test(String(r[6]).trim())};
    }
  }
  return null;
}
function login_(p) {
  const u = String(p.username || '').trim(), pw = String(p.password || '');
  if (!u || !pw) return {success:false, message:'Vui lòng nhập tài khoản và mật khẩu.'};
  const cache = CacheService.getScriptCache(), key = ('fail_' + u.toLowerCase()).slice(0,100);
  if (Number(cache.get(key) || 0) >= CFG.MAX_FAIL) return {success:false, message:'Tài khoản tạm khóa 10 phút do nhập sai nhiều lần.'};
  hashPlainPasswords_();
  const acc = findUser_(u);
  const ok = acc && acc.active && acc.hash && safeEq_(hashPw_(pw, acc.salt), acc.hash);
  if (!ok) {
    cache.put(key, String(Number(cache.get(key) || 0) + 1), 600);
    return {success:false, message:'Sai tài khoản hoặc mật khẩu (hoặc tài khoản bị khóa).'};
  }
  cache.remove(key);
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g,'');
  const s = {u:acc.username, desk:acc.desk || acc.username, role:acc.role};
  cache.put('sess_' + token, JSON.stringify(s), CFG.SESSION_TTL);
  return {success:true, token:token, user:{username:s.u, desk:s.desk, role:s.role}};
}
function session_(token) {
  if (!token) return null;
  const raw = CacheService.getScriptCache().get('sess_' + token);
  return raw ? JSON.parse(raw) : null;
}
function changePassword_(p, s) {
  const np = String(p.newPassword || '');
  if (np.length < CFG.MIN_PASSWORD) return {success:false, message:'Mật khẩu mới phải từ ' + CFG.MIN_PASSWORD + ' ký tự.'};
  const acc = findUser_(s.u);
  if (!acc || !safeEq_(hashPw_(String(p.oldPassword || ''), acc.salt), acc.hash)) return {success:false, message:'Mật khẩu hiện tại không đúng.'};
  const salt = newSalt_();
  usersSheet_().getRange(acc.row,3,1,2).setValues([[salt, hashPw_(np, salt)]]);
  return {success:true, message:'Đã đổi mật khẩu.'};
}

/* ===================== DỮ LIỆU NHÂN VIÊN ===================== */
function readAllEmployees_() {
  const sh = sheet_(), last = sh.getLastRow(), data = [];
  if (last < 2) return data;
  sh.getRange(2,1,last-1,9).getDisplayValues().forEach((r,i) => {
    if (!r.slice(0,6).some(v => String(v).trim())) return;
    data.push(rowToObj_(r, i+2, data.length+1));
  });
  return data;
}
function listEmployees_(s) {
  const data = readAllEmployees_();
  const done = data.filter(x => isDone_(x.trangThai)).length;
  let giftTypes = [];
  try { giftTypes = syncGiftTypes_(data); } catch (err) { /* lỗi tab màu không được chặn danh sách */ }
  return {success:true, data:data.map(publicEmployee_), giftTypes:giftTypes,
    stats:{total:data.length, done:done, remain:data.length-done}, user:{username:s.u, desk:s.desk, role:s.role}};
}

function lookupEmployee_(q) {
  const query = String(q||'').trim();
  if (!query) return {success:false, found:false, message:'Vui lòng quét hoặc nhập mã thẻ.'};
  const n = norm_(query), digits = query.replace(/\D/g,'').replace(/^0+/,'');
  if (!n) return {success:true, found:false, candidates:[], message:'Mã quét không hợp lệ.'};
  const tokens = query.split(/[\s\r\n()[\]{}<>|,;:!?"'`~*_=+\\\/]+/).map(norm_).filter(t => t.length >= 3);
  const all = readAllEmployees_();
  const exact = all.filter(e => [e.idTheTu, e.maNV, e.soPhu].some(v => {
    const nv = norm_(v), dg = String(v||'').replace(/\D/g,'').replace(/^0+/,'');
    return (nv && nv === n) || (digits && dg === digits);
  }) || norm_(e.hoTen) === n);
  if (exact.length === 1) return {success:true, found:true, employee:publicEmployee_(exact[0])};
  if (exact.length > 1) return {success:true, found:false, multiple:true, candidates:exact.map(publicEmployee_), message:'Có nhiều nhân viên trùng thông tin. Vui lòng đối chiếu.'};

  const embedded = all.filter(e => [e.idTheTu, e.maNV, e.soPhu].some(v => { const id = norm_(v); return id.length >= 4 && n.indexOf(id) >= 0; }));
  if (embedded.length === 1) return {success:true, found:false, candidates:embedded.map(publicEmployee_), message:'Đọc được mã trên thẻ. Vui lòng xác nhận đúng nhân viên.'};

  const ranked = all.map(e => {
    const nw = String(e.hoTen||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toUpperCase().split(/[^A-Z0-9]+/).filter(w => w.length >= 2);
    const hit = nw.filter(w => tokens.some(t => t === w || (w.length >= 5 && (t.indexOf(w) >= 0 || w.indexOf(t) >= 0))));
    return {e:e, score:hit.length, ratio:nw.length ? hit.length/nw.length : 0};
  }).filter(x => x.score >= 2 && x.ratio >= 0.4).sort((a,b) => b.ratio-a.ratio || b.score-a.score);
  if (ranked.length) return {success:true, found:false, candidates:ranked.slice(0,6).map(x => publicEmployee_(x.e)), message:'Kết quả OCR chưa đủ chắc chắn. Vui lòng chọn và đối chiếu nhân viên.'};
  const fuzzy = all.filter(e => [e.idTheTu, e.maNV, e.soPhu, e.hoTen].some(v => norm_(v).includes(n))).slice(0,8);
  return {success:true, found:false, candidates:fuzzy.map(publicEmployee_), message:'Không khớp chính xác. Chọn đúng nhân viên từ gợi ý.'};
}

function sameRow_(p, cur) {
  return !((p.maNV && norm_(p.maNV) !== norm_(cur.maNV)) || (p.hoTen && norm_(p.hoTen) !== norm_(cur.hoTen)) || (p.soPhu && norm_(p.soPhu) !== norm_(cur.soPhu)));
}
function claimGift_(p, s) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return {success:false, message:'Hệ thống đang xử lý quầy khác. Vui lòng thử lại.'};
  try {
    const sh = sheet_(), row = Number(p.rowIndex);
    if (!Number.isInteger(row) || row < 2 || row > sh.getLastRow()) throw new Error('Dòng dữ liệu không hợp lệ. Vui lòng tải lại danh sách.');
    const cur = rowToObj_(sh.getRange(row,1,1,9).getDisplayValues()[0], row);
    if (!sameRow_(p, cur)) throw new Error('Dữ liệu nhân viên đã thay đổi. Vui lòng tải lại danh sách.');
    if (isDone_(cur.trangThai)) return {success:false, alreadyClaimed:true, message:'Nhân viên này đã nhận quà trước đó.', record:publicEmployee_(cur)};
    if (!cur.maNV && !cur.idTheTu && !cur.soPhu) throw new Error('Nhân viên chưa có mã định danh trong danh sách.');
    const now = Utilities.formatDate(new Date(), CFG.TIME_ZONE, 'dd/MM/yyyy HH:mm:ss');
    sh.getRange(row,7,1,3).setValues([['Đã nhận', now, s.desk]]);
    cur.trangThai = 'Đã nhận'; cur.thoiGian = now; cur.quayPhat = s.desk;
    return {success:true, message:'Xác nhận phát quà thành công.', record:publicEmployee_(cur)};  // stt do trình duyệt giữ
  } finally { lock.releaseLock(); }
}
function undoGift_(p, s) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return {success:false, message:'Hệ thống đang bận. Vui lòng thử lại.'};
  try {
    const sh = sheet_(), row = Number(p.rowIndex);
    if (!Number.isInteger(row) || row < 2 || row > sh.getLastRow()) throw new Error('Dòng dữ liệu không hợp lệ.');
    const cur = rowToObj_(sh.getRange(row,1,1,9).getDisplayValues()[0], row);
    if (!sameRow_(p, cur)) throw new Error('Dữ liệu đã thay đổi, không thể hoàn tác.');
    if (s.role !== 'admin' && norm_(cur.quayPhat) !== norm_(s.desk))
      return {success:false, message:'Chỉ quầy đã phát (' + cur.quayPhat + ') hoặc admin mới được hoàn tác.'};
    sh.getRange(row,7,1,3).clearContent();
    return {success:true, message:'Đã hoàn tác trạng thái phát quà.'};
  } finally { lock.releaseLock(); }
}

/* ===================== TAB LOẠI QUÀ & MÀU ===================== */
function giftSheet_() {
  const ss = db_();
  let sh = ss.getSheetByName(CFG.GIFT_SHEET_NAME);
  if (!sh) sh = ss.insertSheet(CFG.GIFT_SHEET_NAME);
  if (sh.getLastRow() === 0 || sh.getRange(1,1,1,2).getDisplayValues()[0].every(v => !String(v).trim())) {
    sh.getRange(1,1,1,2).setValues([CFG.GIFT_HEADERS]);
    sh.setFrozenRows(1);
    sh.getRange(1,1,1,2).setFontWeight('bold').setBackground('#173b73').setFontColor('#ffffff');
    sh.setColumnWidth(1,240); sh.setColumnWidth(2,120);
    sh.getRange('A1').setNote('Tên loại quà phải khớp với cột Loai_Qua trong tab DanhSachPhatQua.');
    sh.getRange('B1').setNote('Mã màu HEX, ví dụ #dbeafe. Có thể sửa màu tại đây.');
  }
  return sh;
}
function syncGiftTypes_(employees) {
  const sh = giftSheet_(), last = sh.getLastRow();
  const rows = last >= 2 ? sh.getRange(2,1,last-1,2).getDisplayValues() : [];
  const byName = Object.create(null), used = new Set(), colorWrites = [];
  rows.forEach((r,i) => {
    const name = String(r[0]||'').trim(), key = norm_(name);
    if (!name || !key || key in byName) return;
    const raw = String(r[1]||'').trim(), color = /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toLowerCase() : '';
    byName[key] = {name:name, color:color, row:i+2};
    if (color) used.add(color);
  });
  const pick = idx => CFG.GIFT_PALETTE.find(c => !used.has(c)) || CFG.GIFT_PALETTE[idx % CFG.GIFT_PALETTE.length];
  Object.keys(byName).forEach(key => {            // chỉ ghi màu thiếu/không hợp lệ
    const it = byName[key];
    if (!it.color) { it.color = pick(it.row-2); used.add(it.color); sh.getRange(it.row,2).setValue(it.color).setBackground(it.color).setFontColor('#172033'); }
  });
  const names = [...new Map((employees || readAllEmployees_()).map(e => [norm_(e.loaiQua), String(e.loaiQua||'').trim()]).filter(x => x[0] && x[1])).values()]
    .sort((a,b) => a.localeCompare(b,'vi')).filter(n => !(norm_(n) in byName));
  if (names.length) {
    const start = sh.getLastRow() + 1;
    const add = names.map((name,i) => { const c = pick(Object.keys(byName).length + i); used.add(c); byName[norm_(name)] = {name:name, color:c}; return [name, c]; });
    sh.getRange(start,1,add.length,2).setValues(add);
    add.forEach((r,i) => sh.getRange(start+i,2).setBackground(r[1]).setFontColor('#172033'));
  }
  return Object.keys(byName).map(k => ({name:byName[k].name, color:byName[k].color || '#e2e8f0'}));
}

/** Chạy thủ công MỘT LẦN: tạo các tab, tab Users (kèm admin), đồng bộ loại quà, cài trigger mã hóa mật khẩu. */
function setupPhatQua() {
  sheet_(); giftSheet_(); usersSheet_();
  const types = syncGiftTypes_();
  let t = 'đã cài trigger mã hóa mật khẩu';
  try { installTriggers(); } catch (err) { t = 'chưa cài được trigger (' + err.message + ') - mật khẩu vẫn được mã hóa khi đăng nhập hoặc chạy maHoaMatKhau()'; }
  const msg = 'Đã sẵn sàng 3 tab. ' + types.length + ' loại quà; ' + t + '. Xem mật khẩu admin ban đầu ở Executions/Logs nếu tab Users vừa được tạo.';
  Logger.log(msg); return msg;
}
