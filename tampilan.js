// =====================================
// KOMPONEN TAMPILAN BERSAMA
// =====================================

function getTotals(items = data.transactions) {
    const income = items.filter(t => t.type === "pemasukan").reduce((sum, t) => sum + Number(t.amount), 0);
    const expense = items.filter(t => t.type === "pengeluaran").reduce((sum, t) => sum + Number(t.amount), 0);
    return { income, expense, balance: income - expense };
}

function summaryCards(items = data.transactions) {
    const totals = getTotals(items);
    return `
        <div class="summary-grid">
            <div class="card summary-card"><span class="icon">◈</span><p>Total Saldo</p><h2>${money(totals.balance)}</h2></div>
            <div class="card summary-card"><span class="icon">↗</span><p>Total Pemasukan</p><h2 class="green-text">${money(totals.income)}</h2></div>
            <div class="card summary-card"><span class="icon">↘</span><p>Total Pengeluaran</p><h2 class="red-text">${money(totals.expense)}</h2></div>
        </div>
    `;
}

function transactionRows(items, withActions) {
    if (!items.length) return `<tr><td colspan="${withActions ? 6 : 5}" style="text-align:center">Belum ada transaksi.</td></tr>`;
    return items.map(t => `
        <tr>
            <td>${escapeHTML(t.date)}</td>
            <td>${escapeHTML(t.description)}</td>
            <td>${escapeHTML(t.category)}</td>
            <td><span class="badge ${t.type === "pemasukan" ? "badge-income" : "badge-expense"}">${t.type}</span></td>
            <td class="${t.type === "pemasukan" ? "green-text" : "red-text"}">${t.type === "pemasukan" ? "+" : "-"} ${money(t.amount)}</td>
            ${withActions ? `
            <td class="no-print">
                <button class="btn btn-light btn-small" data-action="edit-tx" data-id="${t.id}">Edit</button>
                <button class="btn btn-danger btn-small" data-action="delete-tx" data-id="${t.id}">Hapus</button>
            </td>` : ""}
        </tr>
    `).join("");
}

function transactionTable(items, withActions = false, withTotals = false) {
    const t = getTotals(items);
    const span = withActions ? 5 : 4;
    const totals = withTotals && items.length ? `
        <tfoot>
            <tr><td colspan="${span}">Total Pemasukan</td><td class="green-text">+ ${money(t.income)}</td></tr>
            <tr><td colspan="${span}">Total Pengeluaran</td><td class="red-text">- ${money(t.expense)}</td></tr>
            <tr class="total-balance"><td colspan="${span}">Saldo Akhir</td><td class="${t.balance < 0 ? "red-text" : "green-text"}">${money(t.balance)}</td></tr>
        </tfoot>` : "";
    return `
        <div class="panel table-wrap">
            <table>
                <thead><tr>
                    <th>Tanggal</th><th>Catatan</th><th>Kategori</th><th>Jenis</th><th>Jumlah</th>
                    ${withActions ? '<th class="no-print">Aksi</th>' : ""}
                </tr></thead>
                <tbody>${transactionRows(items, withActions)}</tbody>
                ${totals}
            </table>
        </div>
    `;
}

// =====================================
// GRAFIK GARIS (LINE CHART) - SVG
// Pemasukan = hijau, Pengeluaran = merah
// =====================================

const COLOR_INCOME = "#18884a";
const COLOR_EXPENSE = "#e45b5b";
let chartSeq = 0;

function shortMoney(v) {
    const fmt = (n, unit) => n.toFixed(1).replace(/\.0$/, "").replace(".", ",") + unit;
    if (v >= 1e9) return fmt(v / 1e9, " M");
    if (v >= 1e6) return fmt(v / 1e6, " jt");
    if (v >= 1e3) return fmt(v / 1e3, " rb");
    return String(Math.round(v));
}

function niceStep(raw) {
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

function monthKeyOf(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthlySeries(items, keys, withYear = false) {
    return keys.map(key => {
        const [y, m] = key.split("-").map(Number);
        const d = new Date(y, m - 1, 1);
        const inMonth = items.filter(t => t.date.startsWith(key));
        return {
            label: d.toLocaleDateString("id-ID", withYear ? { month: "short", year: "2-digit" } : { month: "short" }),
            title: monthLabel(key),
            items: inMonth,
            ...getTotals(inMonth)
        };
    });
}

function lastMonthKeys(n) {
    const now = new Date();
    return Array.from({ length: n }, (_, i) => monthKeyOf(new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1)));
}

// Data titik grafik disimpan per id agar tooltip bisa membaca daftar transaksinya
const chartStore = {};

function txOfType(items, type) {
    return (items || []).filter(t => t.type === type).sort((a, b) => b.amount - a.amount);
}

// Label singkat di atas titik: transaksi terbesar (+ jumlah transaksi lain)
function pointLabel(items, type) {
    const list = txOfType(items, type);
    if (!list.length) return "";
    let name = list[0].description;
    if (name.length > 16) name = name.slice(0, 15) + "…";
    return list.length > 1 ? `${name} +${list.length - 1}` : name;
}

function chartTipHTML(p) {
    const section = (type, label, cls) => {
        const list = txOfType(p.items, type);
        if (!list.length) return "";
        const total = list.reduce((s, t) => s + Number(t.amount), 0);
        const rows = list.slice(0, 8).map(t => `
            <li><span>${escapeHTML(t.description)}</span><b>${escapeHTML(money(t.amount))}</b></li>`).join("");
        const more = list.length > 8 ? `<li class="lc-more">+${list.length - 8} transaksi lainnya</li>` : "";
        return `
            <div class="lc-tip-sec ${cls}">
                <div class="lc-tip-head"><span><span class="dot ${cls}-dot"></span>${label}</span><b>${escapeHTML(money(total))}</b></div>
                <ul>${rows}${more}</ul>
            </div>`;
    };
    const body = section("pemasukan", "Pemasukan", "income") + section("pengeluaran", "Pengeluaran", "expense");
    return `<div class="lc-tip-title">${escapeHTML(p.title || p.label)}</div>${body || '<div class="lc-tip-empty">Tidak ada transaksi</div>'}`;
}

function showChartTip(hit) {
    const wrap = hit.closest(".lc-wrap");
    const points = wrap && chartStore[wrap.dataset.chart];
    if (!points) return;
    const p = points[Number(hit.dataset.i)];
    const tip = wrap.querySelector(".lc-tip");
    tip.innerHTML = chartTipHTML(p);
    tip.hidden = false;

    const guide = wrap.querySelector(".lc-guide");
    guide.setAttribute("x1", hit.dataset.x);
    guide.setAttribute("x2", hit.dataset.x);
    guide.style.visibility = "visible";

    const wr = wrap.getBoundingClientRect();
    const hr = hit.getBoundingClientRect();
    const cx = hr.left + hr.width / 2 - wr.left;
    const tw = tip.offsetWidth;
    let left = cx + 16;
    if (left + tw > wr.width) left = cx - tw - 16;
    if (left < 0) left = Math.max(0, (wr.width - tw) / 2);
    tip.style.left = left + "px";
}

function hideChartTip(wrap) {
    const tip = wrap.querySelector(".lc-tip");
    if (tip) tip.hidden = true;
    const guide = wrap.querySelector(".lc-guide");
    if (guide) guide.style.visibility = "hidden";
}

document.addEventListener("mouseover", e => {
    const hit = e.target.closest && e.target.closest(".lc-hit");
    if (hit) showChartTip(hit);
});

document.addEventListener("mouseout", e => {
    const wrap = e.target.closest && e.target.closest(".lc-wrap");
    if (wrap && !wrap.contains(e.relatedTarget)) hideChartTip(wrap);
});

function lineChart(points) {
    const W = 640, H = 260, L = 58, R = 18, T = 40, B = 34;
    const cw = W - L - R, ch = H - T - B, n = points.length;
    const max = Math.max(0, ...points.flatMap(p => [p.income, p.expense]));
    const step = max > 0 ? niceStep(max / 4) : 25000;
    const yMax = step * 4;
    const x = i => L + (n === 1 ? cw / 2 : (i * cw) / (n - 1));
    const y = v => T + ch - (v / yMax) * ch;
    const id = "lc" + (++chartSeq);

    const line = key => points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join(" ");
    const area = key => `${line(key)} L${x(n - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`;

    const grid = [0, 1, 2, 3, 4].map(k => {
        const yy = y(step * k).toFixed(1);
        return `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="#e7eee9" stroke-dasharray="${k ? "4 4" : "0"}"/>
            <text x="${L - 8}" y="${yy}" text-anchor="end" dominant-baseline="middle" class="lc-label">${shortMoney(step * k)}</text>`;
    }).join("");

    const every = Math.ceil(n / 8);
    const xLabels = points.map((p, i) => i % every === 0
        ? `<text x="${x(i).toFixed(1)}" y="${H - 10}" text-anchor="middle" class="lc-label">${escapeHTML(p.label)}</text>` : "").join("");

    const r = n <= 12 ? 4 : 2.5;
    const dots = (key, color) => points.map((p, i) => p[key] > 0 || n <= 12 ? `
        <circle cx="${x(i).toFixed(1)}" cy="${y(p[key]).toFixed(1)}" r="${p[key] > 0 ? r + 0.5 : r}" fill="#fff" stroke="${color}" stroke-width="2"/>` : "").join("");

    // Nama transaksi di setiap titik yang punya transaksi
    const labels = points.map((p, i) => {
        const inc = p.income > 0 ? pointLabel(p.items, "pemasukan") : "";
        const exp = p.expense > 0 ? pointLabel(p.items, "pengeluaran") : "";
        if (!inc && !exp) return "";
        const yi = y(p.income), ye = y(p.expense);
        const anchor = i === 0 && n > 1 ? "start" : i === n - 1 && n > 1 ? "end" : "middle";
        const xx = x(i).toFixed(1);
        const text = (t, yy, color) => `<text x="${xx}" y="${yy.toFixed(1)}" text-anchor="${anchor}" class="lc-point-label" fill="${color}">${escapeHTML(t)}</text>`;

        if (inc && exp && Math.abs(yi - ye) < 16) {
            // Titik berdekatan: label ditumpuk agar tidak bertabrakan
            const top = Math.min(yi, ye) - 10;
            const [first, second] = yi <= ye ? [[inc, COLOR_INCOME], [exp, COLOR_EXPENSE]] : [[exp, COLOR_EXPENSE], [inc, COLOR_INCOME]];
            return text(first[0], top - 13, first[1]) + text(second[0], top, second[1]);
        }
        return (inc ? text(inc, yi - 10, COLOR_INCOME) : "") + (exp ? text(exp, ye - 10, COLOR_EXPENSE) : "");
    }).join("");

    // Area sorot per titik (hover / ketuk) untuk menampilkan detail transaksi
    const half = n > 1 ? cw / (n - 1) / 2 : cw / 2;
    const hits = points.map((p, i) => `
        <rect class="lc-hit" data-i="${i}" data-x="${x(i).toFixed(1)}" x="${Math.max(L - 10, x(i) - half).toFixed(1)}" y="${T - 30}"
            width="${(Math.min(W - R + 10, x(i) + half) - Math.max(L - 10, x(i) - half)).toFixed(1)}" height="${ch + 30}" fill="#000" fill-opacity="0"/>`).join("");

    chartStore[id] = points;

    return `
        <div class="lc-wrap" data-chart="${id}">
        <svg class="line-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik garis pemasukan dan pengeluaran">
            <defs>
                <linearGradient id="${id}i" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="${COLOR_INCOME}" stop-opacity="0.18"/><stop offset="1" stop-color="${COLOR_INCOME}" stop-opacity="0"/>
                </linearGradient>
                <linearGradient id="${id}e" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="${COLOR_EXPENSE}" stop-opacity="0.15"/><stop offset="1" stop-color="${COLOR_EXPENSE}" stop-opacity="0"/>
                </linearGradient>
            </defs>
            ${grid}
            <line class="lc-guide" x1="0" x2="0" y1="${T - 30}" y2="${T + ch}" style="visibility:hidden"/>
            <path d="${area("income")}" fill="url(#${id}i)"/>
            <path d="${area("expense")}" fill="url(#${id}e)"/>
            <path d="${line("income")}" fill="none" stroke="${COLOR_INCOME}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
            <path d="${line("expense")}" fill="none" stroke="${COLOR_EXPENSE}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
            ${dots("income", COLOR_INCOME)}
            ${dots("expense", COLOR_EXPENSE)}
            ${labels}
            ${xLabels}
            ${hits}
        </svg>
        <div class="lc-tip" hidden></div>
        </div>
        <p class="lc-hint no-print">Arahkan kursor atau ketuk titik pada grafik untuk melihat rincian transaksi.</p>
    `;
}

function chartLegend(items) {
    const t = getTotals(items);
    return `
        <div class="legend">
            <span><span class="dot income-dot"></span>Pemasukan <b class="green-text">${money(t.income)}</b></span>
            <span><span class="dot expense-dot"></span>Pengeluaran <b class="red-text">${money(t.expense)}</b></span>
        </div>
    `;
}

function renderChart() {
    const keys = lastMonthKeys(6);
    const items = data.transactions.filter(t => keys.some(k => t.date.startsWith(k)));
    return lineChart(monthlySeries(data.transactions, keys)) + chartLegend(items);
}

