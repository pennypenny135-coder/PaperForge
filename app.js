/* PaperForge MVP — 純前端 PARAMETRIC SVG 紙張產生器
 * 零依賴（PDF 用 CDN 的 jsPDF + svg2pdf.js）。
 * 所有 SVG 元素用 inline attribute，確保 svg2pdf.js 可正確解析。
 */
'use strict';

/* ---------- 設定資料 ---------- */
const SIZES = {
  A4:     { label: 'A4',     w: 210, h: 297 },
  A5:     { label: 'A5',     w: 148, h: 210 },
  Letter: { label: 'Letter', w: 216, h: 279 },
};

const THEMES = {
  classic: { label: '經典', bg: '#ffffff', line: '#2f3640', accent: '#c0392b' },
  dark:    { label: '夜間', bg: '#22252b', line: '#d8dee9', accent: '#e07070' },
  retro:   { label: '復古', bg: '#f6efdc', line: '#6b5535', accent: '#a8603a' },
};

const TEMPLATES = [
  { id: 'lined',   label: '橫線紙',    icon: '▤' },
  { id: 'grid',    label: '方格紙',    icon: '⊞' },
  { id: 'dot',     label: '點陣紙',    icon: '⠿' },
  { id: 'blank',   label: '空白紙',    icon: '□' },
  { id: 'cornell', label: '康奈爾筆記', icon: '▥' },
  { id: 'music',   label: '五線譜',    icon: '𝄞' },
  { id: 'task',    label: '任務計劃表', icon: '☑' },
  { id: 'weekly',  label: '週計畫表',  icon: '▦' },
  { id: 'clock',   label: '空白鐘面練習紙', icon: '◷' },
  { id: 'tianzi',  label: '中國田字格', icon: '田' },
];

const state = {
  template: 'lined',
  size: 'A4',
  theme: 'classic',
  spacing: 7,
  stroke: 0.3,
  margin: 12,
  pages: 1,
  dateLine: false,
  pageNum: true,
  holes: 'none',
  clockDia: 40,   // 空白鐘面練習紙：鐘面直徑 (mm)
  tianzi: 20,     // 中國田字格：格子邊長 (mm)
};

/* ---------- 工具函式 ---------- */
const n = (v) => Number(Number(v).toFixed(3));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function line(x1, y1, x2, y2, color, w) {
  return `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${color}" stroke-width="${n(w)}" stroke-linecap="round"/>`;
}
function rect(x, y, w, h, fill, stroke, sw) {
  const s = stroke ? ` stroke="${stroke}" stroke-width="${n(sw || 0.2)}"` : '';
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${s}/>`;
}
function dot(cx, cy, r, fill) {
  return `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${fill}"/>`;
}
function text(x, y, str, size, color, anchor) {
  return `<text x="${n(x)}" y="${n(y)}" font-family="Helvetica, Arial, sans-serif" font-size="${n(size)}" fill="${color}" text-anchor="${anchor || 'start'}">${esc(str)}</text>`;
}

/* ---------- 紙型繪製（回傳 svg 片段） ---------- */
// ctx: { w, h, m, iw, ih, sp, sw, line, accent, page, pages }
const DRAW = {
  lined(ctx) {
    const out = [];
    for (let y = ctx.m + ctx.sp; y <= ctx.h - ctx.m + 0.01; y += ctx.sp) {
      out.push(line(ctx.m, y, ctx.w - ctx.m, y, ctx.line, ctx.sw));
    }
    return out.join('');
  },

  grid(ctx) {
    const out = [];
    for (let y = ctx.m + ctx.sp; y <= ctx.h - ctx.m + 0.01; y += ctx.sp)
      out.push(line(ctx.m, y, ctx.w - ctx.m, y, ctx.line, ctx.sw));
    for (let x = ctx.m + ctx.sp; x <= ctx.w - ctx.m + 0.01; x += ctx.sp)
      out.push(line(x, ctx.m, x, ctx.h - ctx.m, ctx.line, ctx.sw));
    return out.join('');
  },

  dot(ctx) {
    const out = [];
    const r = Math.max(0.35, ctx.sw * 0.9);
    for (let y = ctx.m + ctx.sp; y <= ctx.h - ctx.m + 0.01; y += ctx.sp)
      for (let x = ctx.m + ctx.sp; x <= ctx.w - ctx.m + 0.01; x += ctx.sp)
        out.push(dot(x, y, r, ctx.line));
    return out.join('');
  },

  blank(ctx) {
    // 只畫一個極淡的內框作對齊參考
    return rect(ctx.m, ctx.m, ctx.iw, ctx.ih, 'none', ctx.line, 0.15);
  },

  cornell(ctx) {
    const out = [];
    const colX = ctx.m + ctx.iw * 0.33;
    const headY = ctx.m + 10;
    const bodyTop = headY + ctx.sp;
    const footY = ctx.h - ctx.m - ctx.sp * 3.2;
    // 標題/日期線
    out.push(line(ctx.m, headY, ctx.w - ctx.m, headY, ctx.line, ctx.sw));
    // 提示欄分隔線
    out.push(line(colX, bodyTop, colX, footY, ctx.line, ctx.sw));
    // 筆記區橫線
    for (let y = bodyTop + ctx.sp; y <= footY + 0.01; y += ctx.sp)
      out.push(line(ctx.m, y, ctx.w - ctx.m, y, ctx.line, ctx.sw));
    // 底部摘要框
    out.push(line(ctx.m, footY, ctx.w - ctx.m, footY, ctx.accent, ctx.sw));
    out.push(text(ctx.m + 1, footY - 2, 'SUMMARY', 3.2, ctx.accent));
    return out.join('');
  },

  music(ctx) {
    const out = [];
    const gap = Math.max(1.6, Math.min(ctx.sp * 0.28, 2.6)); // 五線間距
    const staffH = gap * 4;
    const blockH = staffH + ctx.sp * 1.4;
    let top = ctx.m + 2;
    while (top + staffH <= ctx.h - ctx.m) {
      for (let k = 0; k < 5; k++) {
        const y = top + k * gap;
        out.push(line(ctx.m, y, ctx.w - ctx.m, y, ctx.line, ctx.sw));
      }
      top += blockH;
    }
    return out.join('');
  },

  task(ctx) {
    const out = [];
    const box = Math.min(5, ctx.sp * 0.75);
    let y = ctx.m + ctx.sp;
    while (y + box <= ctx.h - ctx.m) {
      out.push(rect(ctx.m, y - box, box, box, 'none', ctx.line, ctx.sw));
      out.push(line(ctx.m + box + 3, y, ctx.w - ctx.m, y, ctx.line, ctx.sw));
      y += ctx.sp;
    }
    return out.join('');
  },

  weekly(ctx) {
    const out = [];
    const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    const colW = ctx.iw / 7;
    const headY = ctx.m + 9;
    // 表頭
    days.forEach((d, k) => {
      const cx = ctx.m + colW * k + colW / 2;
      out.push(text(cx, headY - 3, d, 3.4, ctx.accent, 'middle'));
      out.push(line(ctx.m + colW * k, headY, ctx.m + colW * (k + 1), headY, ctx.line, ctx.sw));
    });
    // 欄分隔
    for (let k = 0; k <= 7; k++)
      out.push(line(ctx.m + colW * k, headY, ctx.m + colW * k, ctx.h - ctx.m, ctx.line, ctx.sw));
    // 橫線
    for (let y = headY + ctx.sp; y <= ctx.h - ctx.m + 0.01; y += ctx.sp)
      out.push(line(ctx.m, y, ctx.w - ctx.m, y, ctx.line, ctx.sw));
    return out.join('');
  },

  clock(ctx) {
    // 空白鐘面練習紙：3 欄排列，每個鐘面可寫時間，下面有日期框
    const out = [];
    const dia = state.clockDia;
    const r = dia / 2;
    const gapX = 6;
    const cols = 3;
    const colW = ctx.iw / cols;
    const cx0 = ctx.m + colW / 2;
    const rowH = dia + 14;
    let top = ctx.m + 2;
    let idx = 0;
    while (top + dia + 12 <= ctx.h - ctx.m) {
      const cx = cx0 + (idx % cols) * colW;
      const cy = top + r;
      // 外圈
      out.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="none" stroke="${ctx.line}" stroke-width="${n(ctx.sw)}"/>`);
      // 60 分鐘刻度
      for (let k = 0; k < 60; k++) {
        const a = (k * 6 - 90) * Math.PI / 180;
        const major = k % 5 === 0;
        const inner = r * (major ? 0.90 : 0.95);
        out.push(line(cx + inner * Math.cos(a), cy + inner * Math.sin(a),
                      cx + r * Math.cos(a), cy + r * Math.sin(a),
                      ctx.line, major ? ctx.sw * 1.5 : ctx.sw * 0.7));
      }
      // 數字 1–12
      const numR = r * 0.78;
      for (let num = 1; num <= 12; num++) {
        const a = (num * 30 - 90) * Math.PI / 180;
        out.push(text(cx + numR * Math.cos(a), cy + numR * Math.sin(a) + r * 0.045,
                      String(num), Math.max(2.2, r * 0.14), ctx.line, 'middle'));
      }
      // 中心點
      out.push(dot(cx, cy, Math.max(0.5, ctx.sw * 1.8), ctx.line));
      // 日期框
      const bw = Math.min(colW - gapX, dia);
      out.push(rect(cx - bw / 2, top + dia + 2, bw, 6, 'none', ctx.line, ctx.sw * 0.8));
      idx++;
      if (idx % cols === 0) top += rowH;
    }
    return out.join('');
  },

  tianzi(ctx) {
    // 中國田字格：方格 + 十字虛線 + 對角虛線（米字格）
    const out = [];
    const s = state.tianzi;              // 格子邊長 mm
    const dash = `${n(s * 0.09)} ${n(s * 0.07)}`;
    const cols = Math.floor(ctx.iw / s);
    const rows = Math.floor(ctx.ih / s);
    const startX = ctx.m + (ctx.iw - cols * s) / 2;
    const startY = ctx.m + (ctx.ih - rows * s) / 2;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = startX + col * s;
        const y = startY + row * s;
        // 外框
        out.push(rect(x, y, s, s, 'none', ctx.line, ctx.sw));
        // 十字虛線
        out.push(`<line x1="${n(x + s / 2)}" y1="${n(y)}" x2="${n(x + s / 2)}" y2="${n(y + s)}" stroke="${ctx.line}" stroke-width="${n(ctx.sw * 0.6)}" stroke-dasharray="${dash}"/>`);
        out.push(`<line x1="${n(x)}" y1="${n(y + s / 2)}" x2="${n(x + s)}" y2="${n(y + s / 2)}" stroke="${ctx.line}" stroke-width="${n(ctx.sw * 0.6)}" stroke-dasharray="${dash}"/>`);
        // 對角虛線（米字）
        out.push(`<line x1="${n(x)}" y1="${n(y)}" x2="${n(x + s)}" y2="${n(y + s)}" stroke="${ctx.line}" stroke-width="${n(ctx.sw * 0.5)}" stroke-dasharray="${dash}"/>`);
        out.push(`<line x1="${n(x + s)}" y1="${n(y)}" x2="${n(x)}" y2="${n(y + s)}" stroke="${ctx.line}" stroke-width="${n(ctx.sw * 0.5)}" stroke-dasharray="${dash}"/>`);
      }
    }
    return out.join('');
  },
};

/* ---------- 建立單頁 SVG ---------- */
function buildPageSVG(pageIndex) {
  const sz = SIZES[state.size];
  const th = THEMES[state.theme];
  const { w, h } = sz;
  const m = state.margin;
  const ctx = {
    w, h, m,
    iw: w - 2 * m,
    ih: h - 2 * m,
    sp: state.spacing,
    sw: state.stroke,
    line: th.line,
    accent: th.accent,
    page: pageIndex + 1,
    pages: state.pages,
  };

  const parts = [];
  parts.push(rect(0, 0, w, h, th.bg)); // 背景

  // 打孔定位標記（黑色實心圓）
  if (state.holes !== 'none') {
    const count = state.holes === '3' ? 3 : 2;
    const hx = Math.min(m / 2, 9);
    const positions = count === 3
      ? [h / 6, h / 2, h * 5 / 6]
      : [h * 0.3, h * 0.7];
    positions.forEach((py) => parts.push(dot(hx, py, 1.6, '#111')));
  }

  // 主紙型
  parts.push(DRAW[state.template](ctx));

  // 右上角日期線
  if (state.dateLine) {
    const dy = m + 4;
    parts.push(text(w - m, dy, 'Date:', 3.2, th.line, 'end'));
    parts.push(line(w - m - 2, dy + 1.5, w - m - 14, dy + 1.5, th.line, 0.2));
  }

  // 頁碼
  if (state.pageNum) {
    parts.push(text(w / 2, h - m + 4, `${pageIndex + 1} / ${state.pages}`, 3, th.line, 'middle'));
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
    `width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">` +
    parts.join('') + `</svg>`;
}

/* ---------- 渲染預覽 ---------- */
function render() {
  const preview = document.getElementById('preview');
  preview.innerHTML = '';
  for (let i = 0; i < state.pages; i++) {
    const wrap = document.createElement('div');
    wrap.className = 'paper';
    wrap.innerHTML = buildPageSVG(i);
    preview.appendChild(wrap);
  }
  const sz = SIZES[state.size];
  document.getElementById('preview-hint').textContent =
    `${sz.label} · ${sz.w} × ${sz.h} mm · ${state.pages} 頁`;
}

/* ---------- 下載工具 ---------- */
function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function baseName() {
  return `paperforge_${state.template}_${state.size.toLowerCase()}`;
}
let toastTimer;
function toast(msg, isError) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast show' + (isError ? ' error' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 2600);
}

/* ---------- 匯出：SVG ---------- */
function exportSVG() {
  const svg = buildPageSVG(0);
  download(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), baseName() + '.svg');
  toast('已匯出 SVG（向量）');
}

/* ---------- 匯出：PNG ---------- */
function exportPNG() {
  const svg = buildPageSVG(0);
  const sz = SIZES[state.size];
  const scale = 3; // 約 288 dpi
  const pxW = Math.round(sz.w / 25.4 * 96 * scale);
  const pxH = Math.round(sz.h / 25.4 * 96 * scale);
  const svgWithPx = svg.replace(/width="[^"]+" height="[^"]+"/,
    `width="${pxW}" height="${pxH}"`);

  const blob = new Blob([svgWithPx], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = pxW;
    canvas.height = pxH;
    const ctx2d = canvas.getContext('2d');
    ctx2d.drawImage(img, 0, 0, pxW, pxH);
    canvas.toBlob((b) => {
      download(b, baseName() + '.png');
      URL.revokeObjectURL(url);
      toast(`已匯出 PNG（${pxW} × ${pxH} px）`);
    }, 'image/png');
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    toast('PNG 匯出失敗', true);
  };
  img.src = url;
}

/* ---------- 匯出：PDF（jsPDF + svg2pdf.js） ---------- */
async function exportPDF() {
  if (!window.jspdf || !window.svg2pdf || !window.svg2pdf.svg2pdf) {
    toast('PDF 元件載入失敗，請檢查網路後重試', true);
    return;
  }
  try {
    toast('正在產生 PDF…');
    const { jsPDF } = window.jspdf;
    const sz = SIZES[state.size];
    const pdf = new jsPDF({
      unit: 'mm',
      format: [sz.w, sz.h],
      orientation: 'portrait',
      compress: true,
    });
    for (let i = 0; i < state.pages; i++) {
      if (i > 0) pdf.addPage([sz.w, sz.h], 'portrait');
      const svg = buildPageSVG(i);
      const node = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
      await window.svg2pdf.svg2pdf(node, pdf, { x: 0, y: 0, width: sz.w, height: sz.h });
    }
    pdf.save(baseName() + '.pdf');
    toast(`已匯出 PDF（${state.pages} 頁，向量）`);
  } catch (err) {
    console.error(err);
    toast('PDF 匯出失敗：' + (err && err.message ? err.message : '未知錯誤'), true);
  }
}

/* ---------- 綁定 UI ---------- */
function buildControls() {
  // 紙型
  const tplGrid = document.getElementById('tpl-grid');
  TEMPLATES.forEach((t) => {
    const b = document.createElement('button');
    b.className = 'tpl-btn' + (t.id === state.template ? ' active' : '');
    b.dataset.id = t.id;
    b.innerHTML = `<span class="ico">${t.icon}</span><span>${t.label}</span>`;
    b.addEventListener('click', () => {
      state.template = t.id;
      tplGrid.querySelectorAll('.tpl-btn').forEach((x) => x.classList.toggle('active', x.dataset.id === t.id));
      toggleSpecial();
      render();
    });
    tplGrid.appendChild(b);
  });

  // 尺寸
  const sizeSeg = document.getElementById('size-seg');
  Object.keys(SIZES).forEach((k) => {
    const b = document.createElement('button');
    b.textContent = SIZES[k].label;
    b.dataset.id = k;
    if (k === state.size) b.classList.add('active');
    b.addEventListener('click', () => {
      state.size = k;
      sizeSeg.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x.dataset.id === k));
      render();
    });
    sizeSeg.appendChild(b);
  });

  // 主題
  const themeSeg = document.getElementById('theme-seg');
  Object.keys(THEMES).forEach((k) => {
    const b = document.createElement('button');
    b.textContent = THEMES[k].label;
    b.dataset.id = k;
    if (k === state.theme) b.classList.add('active');
    b.addEventListener('click', () => {
      state.theme = k;
      themeSeg.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x.dataset.id === k));
      render();
    });
    themeSeg.appendChild(b);
  });
}

function bindRanges() {
  const map = [
    ['spacing', 'spacing-val', (v) => v.toFixed(1) + ' mm'],
    ['stroke', 'stroke-val', (v) => v.toFixed(2) + ' mm'],
    ['margin', 'margin-val', (v) => v + ' mm'],
    ['pages', 'pages-val', (v) => String(v)],
  ];
  map.forEach(([id, labelId, fmt]) => {
    const input = document.getElementById(id);
    const label = document.getElementById(labelId);
    input.addEventListener('input', () => {
      state[id] = Number(input.value);
      label.textContent = fmt(state[id]);
      render();
    });
  });

  // 紙型專用設定
  const clockInput = document.getElementById('clock');
  clockInput.addEventListener('input', () => {
    state.clockDia = Number(clockInput.value);
    document.getElementById('clock-val').textContent = state.clockDia + ' mm';
    render();
  });
  const tianziInput = document.getElementById('tianzi');
  tianziInput.addEventListener('input', () => {
    state.tianzi = Number(tianziInput.value);
    document.getElementById('tianzi-val').textContent = state.tianzi + ' mm';
    render();
  });

  document.getElementById('date-line').addEventListener('change', (e) => {
    state.dateLine = e.target.checked; render();
  });
  document.getElementById('page-num').addEventListener('change', (e) => {
    state.pageNum = e.target.checked; render();
  });
  document.getElementById('holes').addEventListener('change', (e) => {
    state.holes = e.target.value; render();
  });
}

function toggleSpecial() {
  const group = document.getElementById('special-group');
  const isClock = state.template === 'clock';
  const isTianzi = state.template === 'tianzi';
  group.hidden = !(isClock || isTianzi);
  document.getElementById('field-clock').hidden = !isClock;
  document.getElementById('field-tianzi').hidden = !isTianzi;
}

document.addEventListener('DOMContentLoaded', () => {
  buildControls();
  bindRanges();
  toggleSpecial();
  document.getElementById('btn-pdf').addEventListener('click', exportPDF);
  document.getElementById('btn-svg').addEventListener('click', exportSVG);
  document.getElementById('btn-png').addEventListener('click', exportPNG);
  render();
});
