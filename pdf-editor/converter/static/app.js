"use strict";

const $ = id => document.getElementById(id);
const state = {key:null, doc:null, quality:null, page:0, edits:{}, applied:{}, undo:[], redo:[], busy:false, run:0};
const image = (value,format="jpeg") => "data:image/"+format+";base64,"+value;
const clone = value => structuredClone(value);
const wait = () => new Promise(resolve => setTimeout(resolve,650));

function el(tag,text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}
function notify(value,error=false) {
  $("message").hidden = !value && !state.busy;
  $("message").classList.toggle("error",error);
  $("status").textContent = value;
}
function dirty() {
  return JSON.stringify(state.edits) !== JSON.stringify(state.applied);
}
function busy(value) {
  state.busy = value;
  $("cancel").hidden = !value;
  $("convert").disabled = $("export").disabled = $("new").disabled = value;
  $("undo").disabled = value || !state.undo.length;
  $("redo").disabled = value || !state.redo.length;
  for (const id of ["docx","pdf"]) $(id).setAttribute("aria-disabled",String(value || dirty()));
}
function path() {
  return "/api/jobs/"+state.key;
}
async function api(endpoint,options) {
  const response = await fetch(endpoint,options);
  if (response.ok) return response.status === 204 ? null : response.json();
  const body = await response.json().catch(() => ({}));
  throw new Error(typeof body.detail === "string" ? body.detail : "Сервер не смог выполнить операцию.");
}
function range(value) {
  const pages = new Set();
  if (!value.trim()) return [];
  for (const item of value.split(/[,;]/)) {
    const parsed = item.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
    if (!parsed) throw new Error("Укажите страницы в формате 1–5, 8.");
    const first = Number(parsed[1]), last = Number(parsed[2] || first);
    if (first < 1 || last < first || last-first >= 60 || last > 100000) throw new Error("Проверьте диапазон страниц.");
    for (let i=first;i<=last;i++) pages.add(i);
  }
  if (pages.size > 60) throw new Error("Выберите не более 60 страниц.");
  return [...pages].sort((a,b) => a-b);
}
async function poll(run) {
  while (run === state.run) {
    const status = await api(path());
    if (run !== state.run) return null;
    if (status.error) throw new Error(status.error);
    if (status.state === "ready") return api(path()+"/result");
    notify(status.stage);
    await wait();
  }
  return null;
}
async function removeSession() {
  if (state.key) {
    await api(path(),{method:"DELETE"});
    state.key = null;
  }
}
function clear() {
  Object.assign(state,{doc:null,quality:null,edits:{},applied:{},undo:[],redo:[],page:0});
  $("work").hidden = $("new").hidden = true;
  $("start").hidden = false;
  $("file").value = "";
  $("password").value = "";
  $("file").onchange();
}
$("upload").onsubmit = async event => {
  event.preventDefault();
  if (state.busy || !$("file").files.length) return;
  const input = $("file").files[0];
  if (input.size > 40*1024*1024) return notify("Размер PDF превышает 40 МБ.",true);
  const run = ++state.run;
  state.controller = new AbortController();
  busy(true);
  try {
    const settings = {mode:$("mode").value,lang:$("lang").value,ocr:$("ocr").checked,
      borderless:$("borderless").checked,password:$("password").value,pages:range($("range").value)};
    await removeSession();
    if (run !== state.run) return;
    const options = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(settings))));
    notify("Загрузка PDF");
    const job = await api("/api/jobs",{method:"POST",body:input,signal:state.controller.signal,
      headers:{"Content-Type":"application/pdf","X-Conversion-Options":options,
        "X-File-Name":encodeURIComponent(input.name)}});
    if (run !== state.run) {
      await api("/api/jobs/"+job.id,{method:"DELETE"});
      return;
    }
    state.key = job.id;
    const output = await poll(run);
    if (!output || run !== state.run) return;
    Object.assign(state,{doc:output.document,quality:output.quality,edits:{},applied:{},undo:[],redo:[],page:0});
    $("password").value = "";
    $("start").hidden = true;
    $("work").hidden = $("new").hidden = false;
    busy(false);
    notify("");
    render(true);
  } catch (error) {
    if (run === state.run) notify(error.message,true);
  } finally {
    if (run === state.run) busy(false);
  }
};
$("file").onchange = () => {
  $("filename").textContent = $("file").files[0]?.name || "До 40 МБ · до 60 выбранных страниц";
};
for (const name of ["dragover","dragleave","drop"]) $("drop").addEventListener(name,event => {
  event.preventDefault();
  $("drop").classList.toggle("drag",name === "dragover");
  if (name === "drop" && event.dataTransfer.files.length) {
    const files = new DataTransfer();
    files.items.add(event.dataTransfer.files[0]);
    $("file").files = files.files;
    $("file").onchange();
  }
});
$("new").onclick = async () => {
  if (state.busy || (dirty() && !confirm("Открыть новый PDF и удалить текущие правки?"))) return;
  try { await removeSession(); clear(); notify(""); }
  catch (error) { notify(error.message,true); }
};
$("cancel").onclick = async () => {
  ++state.run;
  state.controller?.abort();
  try { await removeSession(); clear(); busy(false); notify("Обработка отменена."); }
  catch (error) { notify(error.message,true); }
  finally { busy(false); }
};
$("theme").onclick = () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("theme").setAttribute("aria-pressed",String(dark));
  $("theme").textContent = dark ? "Светлая тема" : "Тёмная тема";
};

const page = () => state.doc.pages[state.page];
const revision = () => state.edits[page().number] || {};
const report = () => state.quality.pages.find(item => item.number === page().number);
function commit(update) {
  if (state.busy) return;
  state.undo.push(clone(state.edits));
  if (state.undo.length > 40) state.undo.shift();
  state.redo = [];
  update();
  updateDirty();
}
function pageField(key,value) {
  commit(() => { (state.edits[page().number] ||= {})[key] = value; });
}
function blockField(key,value) {
  commit(() => {
    const change = state.edits[page().number] ||= {};
    const block = (change.blocks ||= {})[$("block").value] ||= {};
    block[key] = value;
  });
}
function history(from,to) {
  if (state.busy || !state[from].length) return;
  state[to].push(clone(state.edits));
  state.edits = state[from].pop();
  render(false);
}
$("undo").onclick = () => history("undo","redo");
$("redo").onclick = () => history("redo","undo");
$("reset").onclick = () => { commit(() => { state.edits = {}; }); render(false); };
document.addEventListener("keydown",event => {
  if (!state.doc || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z" ||
      event.target.closest("input,textarea,select")) return;
  event.preventDefault();
  history(event.shiftKey ? "redo" : "undo",event.shiftKey ? "undo" : "redo");
});
function field(label,node,value,callback) {
  const host = el("label",label);
  node.value = value;
  node.onchange = callback;
  host.append(node);
  return host;
}
function renderEditor() {
  const i = $("block").value;
  const item = page().blocks[Number(i)];
  const custom = revision().blocks?.[i] || {};
  $("fields").replaceChildren();
  if (i === "" || !item) return;
  if (item.type === "text") {
    const text = el("textarea"), font = el("input"), size = el("input"), color = el("input");
    text.maxLength = 24000;
    font.maxLength = 80;
    size.type = "number"; size.min = 4; size.max = 100; size.step = "0.1";
    color.type = "color";
    $("fields").append(field("Текст",text,custom.text ?? item.text,() => blockField("text",text.value)),
      field("Шрифт",font,custom.font ?? item.font,() => blockField("font",font.value)),
      field("Размер, pt",size,custom.size ?? item.size,() => {
        if (size.value && size.checkValidity()) blockField("size",Number(size.value));
      }),
      field("Цвет",color,"#"+(custom.color ?? item.color),() => blockField("color",color.value.slice(1))));
    if (item.confidence !== undefined) $("fields").append(el("p","Уверенность OCR "+item.confidence+"%"));
  }
  if (item.type === "table") {
    const select = el("select"), text = el("textarea");
    text.maxLength = 24000;
    for (const cell of item.cells) {
      const option = el("option","Строка "+(cell.row+1)+" · столбец "+(cell.col+1));
      option.value = cell.row+":"+cell.col;
      if (cell.confidence < 80) option.textContent += " · OCR "+Math.round(cell.confidence)+"%";
      select.append(option);
    }
    if (Array.from(select.options).some(option => option.value === state.cell)) select.value = state.cell;
    const update = () => {
      state.cell = select.value;
      const cell = item.cells.find(value => value.row+":"+value.col === select.value);
      text.value = custom.cells?.[select.value] ?? cell?.text ?? "";
    };
    update();
    $("fields").append(field("Ячейка",select,select.value,update),
      field("Содержимое",text,text.value,() => blockField("cells",{...custom.cells,[select.value]:text.value})));
  }
  const check = el("input"), row = el("label","Исключить элемент из Word");
  check.type = "checkbox";
  check.checked = !!custom.remove;
  check.onchange = () => blockField("remove",check.checked);
  row.prepend(check); row.className = "check";
  $("fields").append(row);
}
$("block").onchange = () => { state.cell = null; renderEditor(); };
$("append").onchange = event => pageField("append",event.target.value);
$("orientation").onchange = event => pageField("landscape",event.target.value === "" ? null : event.target.value === "true");
$("remove").onchange = event => pageField("remove",event.target.checked);

function renderView() {
  const mode = $("view").value, row = report();
  $("split").hidden = mode !== "split";
  $("overlay").hidden = mode === "split";
  $("no-diff").hidden = mode !== "diff" || !!row?.diff;
  $("layer").hidden = mode !== "overlay" || !row?.word;
  $("base").hidden = mode === "diff" && !row?.diff;
  if (mode === "diff" && row?.diff) $("base").src = image(row.diff,"png");
  if (mode === "overlay") {
    $("base").src = image(page().source);
    if (row?.word) $("layer").src = image(row.word);
  }
}
$("view").onchange = renderView;
$("zoom").onchange = event => $("work").style.setProperty("--zoom",event.target.value);
$("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.querySelector(".comparison").requestFullscreen();
  } catch { notify("Полноэкранный режим недоступен в этом браузере.",true); }
};
let sync = false;
for (const [from,to] of [["scroll-a","scroll-b"],["scroll-b","scroll-a"]]) {
  $(from).addEventListener("scroll",() => {
    if (sync) return;
    sync = true;
    $(to).scrollTop = $(from).scrollTop;
    $(to).scrollLeft = $(from).scrollLeft;
    requestAnimationFrame(() => { sync = false; });
  },{passive:true});
}
function updateDirty() {
  $("edit-note").hidden = !dirty();
  busy(state.busy);
}
function render(reset) {
  const current = page(), changes = revision(), row = report(), quality = state.quality;
  $("pages").replaceChildren(...state.doc.pages.map((p,index) => {
    const button = el("button");
    button.setAttribute("aria-current",String(index === state.page));
    const preview = el("img");
    preview.src = image(p.source); preview.alt = ""; preview.loading = "lazy";
    const metrics = quality.pages.find(value => value.number === p.number);
    button.append(preview,"Стр. "+p.number+(p.warnings.length || (metrics?.score ?? 100) < 92 ? " •" : ""));
    button.onclick = () => { state.page = index; state.cell = null; render(true); };
    return button;
  }));
  $("source").src = image(current.source);
  $("word").hidden = !row?.word;
  $("no-word").hidden = !!row?.word;
  if (row?.word) $("word").src = image(row.word);
  const low = current.blocks.reduce((count,b) => count + Number(b.confidence < 80) +
    (b.cells || []).filter(cell => cell.confidence < 80).length,0);
  const values = [
    ["Страниц PDF / Word",state.doc.pages.length+" / "+(quality.wordPages ?? "—")],
    ["SSIM",quality.ssim === null ? "—" : quality.ssim+"%"],
    ["Токены модели",quality.coverage === null ? "—" : quality.coverage+"%"],
    ["Числовые токены модели",quality.numbersMatch === null ? "—" : quality.numbersMatch ? "Совпали" : "Расхождения"],
    ["Таблицы Word",quality.tables],["Изображения Word",quality.images],["Участков с низким OCR",low],
    ["Замены шрифтов",state.doc.fonts.length]
  ];
  $("metrics").replaceChildren(...values.flatMap(([label,value]) => [el("dt",label),el("dd",String(value))]));
  const warnings = [...current.warnings];

  if (quality.ssim === null) warnings.push("LibreOffice не подготовил PDF для сравнения.");
  if (row?.score !== null && row?.score !== undefined && row.score < 92) warnings.push("Выявлены визуальные расхождения.");
  if (state.doc.fonts.length) warnings.push(state.doc.fonts.join(", "));
  $("warnings").replaceChildren(...warnings.map(value => el("li",value)));
  const previous = reset ? "0" : $("block").value;
  $("block").replaceChildren(...current.blocks.map((item,index) => {
    const label = item.type === "text" ? item.text.slice(0,44) : item.type === "table" ? "Таблица" : "Изображение";
    const option = el("option",(index+1)+". "+label+(item.confidence < 80 ? " · OCR" : ""));
    option.value = index;
    return option;
  }));
  $("block").value = previous;
  $("block").disabled = !current.blocks.length;
  $("append").value = changes.append || "";
  $("orientation").value = changes.landscape == null ? "" : String(changes.landscape);
  $("remove").checked = !!changes.remove;
  $("docx").href = path()+"/download/docx";
  $("pdf").href = path()+"/download/pdf";
  $("pdf").hidden = quality.wordPages === null;
  updateDirty();
  renderView();
  renderEditor();
}
$("export").onclick = async () => {
  if (state.busy) return;
  const run = ++state.run;
  busy(true);
  notify("Формирование Word с правками");
  try {
    await api(path()+"/export",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({pages:state.edits})});
    const output = await poll(run);
    if (!output || run !== state.run) return;
    state.quality = output.quality;
    state.applied = clone(state.edits);
    notify("Word обновлён. Можно скачать файл.");
    render(false);
  } catch (error) {
    if (run === state.run) notify(error.message,true);
  } finally {
    if (run === state.run) busy(false);
  }
};
for (const id of ["docx","pdf"]) $(id).onclick = event => {
  if (state.busy || dirty()) event.preventDefault();
};
