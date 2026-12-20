// Mở index.html trên trình duyệt kiểm thử, không cần Internet:
// JSZip lấy từ node_modules thay cho cdnjs; pdf.js và phông chữ bị chặn (không cần cho các phép thử này).
const path = require("path");
const fs = require("fs");

const APP = "file://" + path.resolve(__dirname, "..", "index.html");
const JSZIP = fs.readFileSync(require.resolve("jszip/dist/jszip.min.js"));

async function openApp(page, hash = "") {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", route => {
    const url = route.request().url();
    if (url.startsWith("file:")) return route.continue();
    if (url.includes("jszip")) return route.fulfill({ body: JSZIP, contentType: "application/javascript" });
    return route.abort();
  });
  await page.goto(APP + (hash ? "#" + hash : ""));
  await page.waitForFunction(() => typeof S !== "undefined" && Array.isArray(S.subs) && S.subs.length > 0);
  return errors;
}

// Hồ sơ TTN giả lập, dựng từ hồ sơ mẫu số 1 của ứng dụng (khai báo đầy đủ, trùng lặp và nguồn ở mức đạt).
async function addTtnSub(page, { id, name = "Nguyễn Văn Thử", mssv = "2251020001", stages = null, spaces = null, sample = false } = {}) {
  return page.evaluate(({ id, name, mssv, stages, spaces, sample }) => {
    const base = S.subs.find(s => s.id === "mau-ttn-1");
    const s = structuredClone(base);
    s.id = id; s.sample = sample; s.student = { name, mssv, lop: "NT22" };
    if (spaces) s.decl.spaces = spaces;
    if (stages) {
      const all = ["g1", "g2", "g3"].every(k => typeof stages[k] === "number");
      s.council = { stages, score: all ? Math.round((stages.g1 + stages.g2 + stages.g3) * 100) / 100 : null, concl: "", note: "", by: "", vote: null, at: Date.now() };
    } else s.council = null;
    S.subs = S.subs.filter(x => x.id !== id).concat(s);
    return s.id;
  }, { id, name, mssv, stages, spaces, sample });
}

module.exports = { APP, openApp, addTtnSub };
