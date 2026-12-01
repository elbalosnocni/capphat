/**
 * PHAT QUA CONG NHAN - FINAL
 * Google Apps Script backend. ID thẻ chỉ được xử lý nội bộ, không trả về client.
 * Sheet: DanhSachPhatQua
 * A:I = ID_The_Tu, Ma_NV, So_Phu, Ho_Ten, Bo_Phan, Loai_Qua,
 *       Trang_Thai, Thoi_Gian_Nhan, Quay_Phat
 */
const CFG = {
  SPREADSHEET_ID: '104qjjB2yDTrD6CJOGOxf-RmLnDDKZX4rlNGGnnq4swo', // Khuyen nghi dien ID Google Sheet de Web App mo dung file
  SHEET_NAME: 'DanhSachPhatQua',
  TIME_ZONE: 'Asia/Ho_Chi_Minh',
  HEADERS: ['ID_The_Tu','Ma_NV','So_Phu','Ho_Ten','Bo_Phan','Loai_Qua','Trang_Thai','Thoi_Gian_Nhan','Quay_Phat'],
  GIFT_SHEET_NAME: 'LoaiQua',
  GIFT_HEADERS: ['Loai_Qua','Mau_Ma'],
  GIFT_PALETTE: ['#dbeafe','#dcfce7','#ffedd5','#f3e8ff','#ffe4e6','#ccfbf1','#fef9c3','#e0e7ff','#fce7f3','#ecfccb','#cffafe','#f1f5f9']
};

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'list';
  try {
    if (action === 'health') return json_({success:true, message:'API Phát quà FINAL hoạt động', spreadsheet: db_().getName()});
    if (action === 'list') return json_(listEmployees_());
    if (action === 'lookup') return json_(lookupEmployee_((e.parameter && e.parameter.q) || ''));
    return json_({success:false,message:'Action không hợp lệ'});
  } catch (err) { return json_({success:false,message:err.message || String(err)}); }
}

function doPost(e) {
  try {
    const p = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (p.action === 'claim') return json_(claimGift_(p));
    if (p.action === 'undo') return json_(undoGift_(p));
    if (p.action === 'lookup') return json_(lookupEmployee_(p.q || ''));
    return json_({success:false,message:'Action không hợp lệ'});
  } catch (err) { return json_({success:false,message:err.message || String(err)}); }
}

function db_() {
  const ss = CFG.SPREADSHEET_ID
    ? SpreadsheetApp.openById(CFG.SPREADSHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Chưa cấu hình SPREADSHEET_ID. Hãy dán ID Google Sheet vào CFG.SPREADSHEET_ID trong Code.gs.');
  return ss;
}
function sheet_() {
  const ss = db_();
  let sh = ss.getSheetByName(CFG.SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(CFG.SHEET_NAME);
    sh.getRange(1,1,1,CFG.HEADERS.length).setValues([CFG.HEADERS]);
    sh.setFrozenRows(1);
    sh.getRange(1,1,1,CFG.HEADERS.length).setFontWeight('bold');
  }
  const first = sh.getRange(1,1,1,CFG.HEADERS.length).getDisplayValues()[0];
  if (first.every(v => !String(v).trim())) sh.getRange(1,1,1,CFG.HEADERS.length).setValues([CFG.HEADERS]);
  return sh;
}
function setupSheet() { return sheet_(); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function readAllEmployees_() {
  const sh=sheet_(), last=sh.getLastRow(), data=[];
  if(last<2) return data;
  const values=sh.getRange(2,1,last-1,9).getDisplayValues();
  values.forEach((r,i)=>{
    if(!r.slice(0,6).some(v=>String(v).trim())) return;
    data.push(rowToObj_(r,i+2,data.length+1));
  });
  return data;
}
function listEmployees_() {
  // Danh sách nhân viên là chức năng cốt lõi: lỗi cấu hình màu không được làm hỏng API list.
  const data=readAllEmployees_();
  const done=data.filter(x=>isDone_(x.trangThai)).length;
  let giftTypes=[], giftConfigWarning='';
  try {
    giftTypes=syncGiftTypes_(data);
  } catch (err) {
    // Vẫn trả danh sách và cho phép quét/phát/hoàn tác khi tab LoaiQua gặp sự cố.
    giftConfigWarning='Không tải được cấu hình màu loại quà: '+(err.message||String(err));
  }
  return {
    success:true,
    data:data.map(publicEmployee_),
    giftTypes:giftTypes,
    giftConfigWarning:giftConfigWarning,
    stats:{total:data.length,done:done,remain:data.length-done}
  };
}
function rowToObj_(r,rowIndex,stt) {
  return {rowIndex:rowIndex,stt:stt||0,idTheTu:String(r[0]||'').trim(),maNV:String(r[1]||'').trim(),
    soPhu:String(r[2]||'').trim(),hoTen:String(r[3]||'').trim(),boPhan:String(r[4]||'').trim(),
    loaiQua:String(r[5]||'').trim(),trangThai:String(r[6]||'').trim(),
    thoiGian:String(r[7]||'').trim(),quayPhat:String(r[8]||'').trim()};
}
// DTO công khai: tuyệt đối không trả ID thẻ từ máy chủ về trình duyệt.
function publicEmployee_(e) {
  return {rowIndex:e.rowIndex,stt:e.stt,maNV:e.maNV,soPhu:e.soPhu,hoTen:e.hoTen,
    boPhan:e.boPhan,loaiQua:e.loaiQua,trangThai:e.trangThai,thoiGian:e.thoiGian,quayPhat:e.quayPhat};
}
function withPosition_(employee) {
  const all=readAllEmployees_();
  const found=all.find(x=>x.rowIndex===employee.rowIndex);
  employee.stt=found?found.stt:0;
  return employee;
}
function isDone_(s) { return /đã nhận|da nhan|đã phát|da phat/i.test(String(s||'')); }
function norm_(s) { return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toUpperCase().replace(/[^A-Z0-9]/g,''); }
function lookupEmployee_(q) {
  const query=String(q||'').trim();
  if (!query) return {success:false,found:false,message:'Vui lòng quét hoặc nhập mã thẻ.'};
  const n=norm_(query), digits=query.replace(/\D/g,'').replace(/^0+/,'');
  const tokens=query.split(/[\s\r\n()[\]{}<>|,;:!?"'`~*_=+\\\/]+/).map(norm_).filter(t=>t.length>=3);
  const all=readAllEmployees_();
  const exact=all.filter(e=>{
    const ids=[e.idTheTu,e.maNV,e.soPhu];
    return ids.some(v=>{
      const nv=norm_(v), dg=String(v||'').replace(/\D/g,'').replace(/^0+/,'');
      return (nv && nv===n) || (digits && dg===digits);
    }) || norm_(e.hoTen)===n;
  });
  if (exact.length===1) return {success:true,found:true,employee:publicEmployee_(exact[0])};
  if (exact.length>1) return {success:true,found:false,multiple:true,candidates:exact.map(publicEmployee_),message:'Có nhiều nhân viên trùng thông tin. Vui lòng đối chiếu.'};

  // OCR: nếu văn bản chứa trọn một mã định danh thì đưa ra đúng người dưới dạng gợi ý.
  const embedded=all.filter(e=>[e.idTheTu,e.maNV,e.soPhu].some(v=>{
    const id=norm_(v); return id.length>=4 && n.indexOf(id)>=0;
  }));
  if (embedded.length===1) return {success:true,found:false,candidates:embedded.map(publicEmployee_),message:'Đọc được mã trên thẻ. Vui lòng xác nhận đúng nhân viên.'};

  // Tên trong OCR có thể bị lẫn dòng/chữ; chỉ dùng để tạo gợi ý, không tự xác nhận.
  const ranked=all.map(e=>{
    const nw=String(e.hoTen||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toUpperCase().split(/[^A-Z0-9]+/).filter(w=>w.length>=2);
    const hit=nw.filter(w=>tokens.some(t=>t===w || (w.length>=5 && (t.indexOf(w)>=0 || w.indexOf(t)>=0))));
    return {e:e,score:hit.length,ratio:nw.length?hit.length/nw.length:0};
  }).filter(x=>x.score>=2 && x.ratio>=0.4).sort((a,b)=>b.ratio-a.ratio||b.score-a.score);
  const candidates=ranked.slice(0,6).map(x=>publicEmployee_(x.e));
  if (!candidates.length) {
    const fuzzy=all.filter(e=>[e.idTheTu,e.maNV,e.soPhu,e.hoTen].some(v=>norm_(v).includes(n))).slice(0,8);
    return {success:true,found:false,candidates:fuzzy.map(publicEmployee_),message:'Không khớp chính xác. Chọn đúng nhân viên từ gợi ý.'};
  }
  return {success:true,found:false,candidates:candidates,message:'Kết quả OCR chưa đủ chắc chắn. Vui lòng chọn và đối chiếu nhân viên.'};
}
function claimGift_(p) {
  const lock=LockService.getScriptLock();
  if (!lock.tryLock(15000)) return {success:false,message:'Hệ thống đang xử lý quầy khác. Vui lòng quét lại.'};
  try {
    const sh=sheet_(), row=Number(p.rowIndex);
    if (!Number.isInteger(row)||row<2||row>sh.getLastRow()) throw new Error('Dòng dữ liệu không hợp lệ. Vui lòng tải lại danh sách.');
    const current=rowToObj_(sh.getRange(row,1,1,9).getDisplayValues()[0],row);
    // Chống trường hợp trình duyệt giữ rowIndex cũ sau khi dữ liệu thay đổi
    if ((p.maNV && norm_(p.maNV)!==norm_(current.maNV)) ||
        (p.hoTen && norm_(p.hoTen)!==norm_(current.hoTen)) ||
        (p.soPhu && norm_(p.soPhu)!==norm_(current.soPhu))) {
      throw new Error('Dữ liệu nhân viên đã thay đổi. Vui lòng tải lại danh sách.');
    }
    if (isDone_(current.trangThai)) return {success:false,alreadyClaimed:true,message:'Nhân viên này đã nhận quà trước đó.',record:publicEmployee_(withPosition_(current))};
    if (!current.maNV && !current.idTheTu && !current.soPhu) throw new Error('Nhân viên chưa có mã định danh trong danh sách.');
    const now=Utilities.formatDate(new Date(),CFG.TIME_ZONE,'dd/MM/yyyy HH:mm:ss');
    const desk=String(p.quayPhat||'Quầy 1').trim().slice(0,80);
    sh.getRange(row,7,1,3).setValues([['Đã nhận',now,desk]]);
    SpreadsheetApp.flush();
    current.trangThai='Đã nhận'; current.thoiGian=now; current.quayPhat=desk;
    return {success:true,message:'Xác nhận phát quà thành công.',record:publicEmployee_(withPosition_(current))};
  } finally { lock.releaseLock(); }
}
function undoGift_(p) {
  const lock=LockService.getScriptLock();
  if (!lock.tryLock(15000)) return {success:false,message:'Hệ thống đang bận. Vui lòng thử lại.'};
  try {
    const sh=sheet_(), row=Number(p.rowIndex);
    if (!Number.isInteger(row)||row<2||row>sh.getLastRow()) throw new Error('Dòng dữ liệu không hợp lệ.');
    const current=rowToObj_(sh.getRange(row,1,1,9).getDisplayValues()[0],row);
    if ((p.maNV && norm_(p.maNV)!==norm_(current.maNV)) ||
        (p.hoTen && norm_(p.hoTen)!==norm_(current.hoTen)) ||
        (p.soPhu && norm_(p.soPhu)!==norm_(current.soPhu))) {
      throw new Error('Dữ liệu đã thay đổi, không thể hoàn tác.');
    }
    sh.getRange(row,7,1,3).clearContent();
    return {success:true,message:'Đã hoàn tác trạng thái phát quà.'};
  } finally { lock.releaseLock(); }
}

/** Tạo/đọc tab cấu hình loại quà. Màu đã lưu sẽ không tự thay đổi. */
function giftSheet_() {
  const ss=db_();
  let sh=ss.getSheetByName(CFG.GIFT_SHEET_NAME);
  if (!sh) sh=ss.insertSheet(CFG.GIFT_SHEET_NAME);
  if (sh.getLastRow()===0 || sh.getRange(1,1,1,2).getDisplayValues()[0].every(v=>!String(v).trim())) {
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
  const sh=giftSheet_();
  const last=sh.getLastRow();
  const rows=last>=2?sh.getRange(2,1,last-1,2).getDisplayValues():[];
  const byName=Object.create(null);
  const usedColors=new Set();

  // Giữ cấu hình đầu tiên cho mỗi tên sau chuẩn hóa.
  rows.forEach((r,i)=>{
    const name=String(r[0]||'').trim(), key=norm_(name);
    if(!name || !key || Object.prototype.hasOwnProperty.call(byName,key)) return;
    const rawColor=String(r[1]||'').trim();
    const color=/^#[0-9a-fA-F]{6}$/.test(rawColor)?rawColor.toLowerCase():'';
    byName[key]={name:name,color:color,row:i+2};
    if(color) usedColors.add(color);
  });

  // Chỉ ghi màu thiếu/không hợp lệ, tránh ghi lại toàn bộ sheet mỗi lần tải trang.
  Object.keys(byName).forEach(key=>{
    const item=byName[key];
    if(!item.color){
      item.color=CFG.GIFT_PALETTE.find(c=>!usedColors.has(c))
        || CFG.GIFT_PALETTE[(item.row-2)%CFG.GIFT_PALETTE.length];
      usedColors.add(item.color);
      sh.getRange(item.row,2).setValue(item.color).setBackground(item.color).setFontColor('#172033');
    }
  });

  const employeeRows=Array.isArray(employees)?employees:readAllEmployees_();
  const names=[...new Map(employeeRows
    .map(e=>[norm_(e.loaiQua),String(e.loaiQua||'').trim()])
    .filter(([key,name])=>key && name)).values()]
    .sort((a,b)=>a.localeCompare(b,'vi'));
  const missing=names.filter(name=>!Object.prototype.hasOwnProperty.call(byName,norm_(name)));

  if(missing.length) {
    const startRow=sh.getLastRow()+1;
    const additions=missing.map((name,i)=>{
      const color=CFG.GIFT_PALETTE.find(c=>!usedColors.has(c))
        || CFG.GIFT_PALETTE[(Object.keys(byName).length+i)%CFG.GIFT_PALETTE.length];
      usedColors.add(color);
      byName[norm_(name)]={name:name,color:color,row:startRow+i};
      return [name,color];
    });
    sh.getRange(startRow,1,additions.length,2).setValues(additions);
    additions.forEach((r,i)=>{
      sh.getRange(startRow+i,2).setBackground(r[1]).setFontColor('#172033');
    });
  }

  return Object.keys(byName).map(key=>({name:byName[key].name,color:byName[key].color||'#e2e8f0'}));
}

/** Chạy thủ công một lần để tạo hai tab và đồng bộ loại quà hiện có. */
function setupPhatQua() {
  const sh=sheet_();
  const gift=giftSheet_();
  const types=syncGiftTypes_();
  return 'Đã sẵn sàng tab '+sh.getName()+' và '+gift.getName()+'. Đã đồng bộ '+types.length+' loại quà.';
}
