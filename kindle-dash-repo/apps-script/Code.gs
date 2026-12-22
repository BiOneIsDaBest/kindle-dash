// Google Apps Script: đọc Google Sheet và trả JSON cho GitHub Actions.
// Sheet cần 3 tab: todo, deadline, goal (dòng 1 là tiêu đề).
//   todo:     A = việc
//   deadline: A = tên, B = ngày (định dạng ngày)
//   goal:     A = tên, B = số hiện tại, C = mục tiêu
// Đặt khoá bí mật: Project Settings > Script properties > KEY = một chuỗi dài ngẫu nhiên.
function doGet(e) {
  var key = PropertiesService.getScriptProperties().getProperty('KEY');
  if (!key || !e || !e.parameter || e.parameter.key !== key) {
    return ContentService.createTextOutput('forbidden');
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone();
  function rows(name) {
    var sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) return [];
    return sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues();
  }
  var out = {
    todo: rows('todo').map(function (r) { return String(r[0]); }).filter(String),
    deadline: rows('deadline').filter(function (r) { return r[0] && r[1]; }).map(function (r) {
      var d = Object.prototype.toString.call(r[1]) === '[object Date]' ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd') : String(r[1]);
      return { name: String(r[0]), date: d };
    }),
    goal: rows('goal').filter(function (r) { return r[0]; }).map(function (r) {
      return { name: String(r[0]), cur: Number(r[1]) || 0, total: Number(r[2]) || 1 };
    })
  };
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
