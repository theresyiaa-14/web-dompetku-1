// ----- Melihat Laporan Keuangan (extend: Cetak/Unduh) -----

function reportItems() {
    return data.transactions
        .filter(t => !reportMonth || t.date.startsWith(reportMonth))
        .sort((a, b) => b.date.localeCompare(a.date));
}

// Bulan dipilih -> grafik harian; "Semua" -> grafik bulanan
function reportSeries(items) {
    if (reportMonth) {
        const [y, m] = reportMonth.split("-").map(Number);
        const days = new Date(y, m, 0).getDate();
        return Array.from({ length: days }, (_, i) => {
            const key = `${reportMonth}-${String(i + 1).padStart(2, "0")}`;
            const inDay = items.filter(t => t.date === key);
            return { label: String(i + 1), title: formatDateShort(key), items: inDay, ...getTotals(inDay) };
        });
    }
    if (!items.length) return monthlySeries(items, lastMonthKeys(6), true);

    const sorted = items.map(t => t.date.slice(0, 7)).sort();
    const [fy, fm] = sorted[0].split("-").map(Number);
    const last = sorted[sorted.length - 1];
    const keys = [];
    for (let d = new Date(fy, fm - 1, 1); monthKeyOf(d) <= last; d.setMonth(d.getMonth() + 1)) keys.push(monthKeyOf(d));
    if (keys.length === 1) keys.unshift(monthKeyOf(new Date(fy, fm - 2, 1)));
    return monthlySeries(items, keys.slice(-24), true);
}

// ----- Daftar Transaksi (ditampilkan di Laporan Keuangan) -----

const rpState = { tab: "semua", category: "", page: 1 };

function reportListHTML(periodItems) {
    const scoped = periodItems.filter(t => !rpState.category || String(t.category_id) === rpState.category);
    const counts = {
        semua: scoped.length,
        pemasukan: scoped.filter(t => t.type === "pemasukan").length,
        pengeluaran: scoped.filter(t => t.type === "pengeluaran").length
    };
    const list = scoped
        .filter(t => rpState.tab === "semua" || t.type === rpState.tab)
        .sort((a, b) => b.date.localeCompare(a.date) || (b.created_at || "").localeCompare(a.created_at || ""));

    const totalPages = Math.max(1, Math.ceil(list.length / TX_PAGE_SIZE));
    rpState.page = Math.min(Math.max(1, rpState.page), totalPages);
    const start = (rpState.page - 1) * TX_PAGE_SIZE;
    const pageItems = list.slice(start, start + TX_PAGE_SIZE);

    const rows = pageItems.length ? pageItems.map(t => `
        <tr>
            <td>${escapeHTML(formatDateShort(t.date))}</td>
            <td><b title="${escapeHTML(t.note || "")}">${escapeHTML(t.description)}</b></td>
            <td>${escapeHTML(t.category)}</td>
            <td><span class="badge ${t.type === "pemasukan" ? "badge-income" : "badge-expense"}">${t.type === "pemasukan" ? "Pemasukan" : "Pengeluaran"}</span></td>
            <td class="amount-cell ${t.type === "pemasukan" ? "green-text" : "red-text"}">${t.type === "pemasukan" ? "+" : "−"} ${money(t.amount)}</td>
            <td class="action-cell no-print">
                <button class="icon-btn" data-action="edit-tx" data-id="${t.id}" title="Ubah" aria-label="Ubah transaksi">${ICON_EDIT}</button>
                <button class="icon-btn danger" data-action="delete-tx" data-id="${t.id}" title="Hapus" aria-label="Hapus transaksi">${ICON_TRASH}</button>
            </td>
        </tr>
    `).join("") : `<tr><td colspan="6" style="text-align:center">Belum ada transaksi.</td></tr>`;

    const showing = list.length
        ? `Menampilkan ${start + 1}–${start + pageItems.length} dari ${list.length} transaksi`
        : "Menampilkan 0 transaksi";

    const pager = pageNumbers(totalPages, rpState.page).map(n =>
        n === "…"
            ? `<span class="page-gap">…</span>`
            : `<button class="page-btn ${n === rpState.page ? "active" : ""}" data-action="rp-page" data-pg="${n}">${n}</button>`
    ).join("");

    return `
        <div class="panel tx-list-panel no-print" style="margin-top:22px">
            <h3>Daftar Transaksi</h3>

            <div class="tx-tabs">
                <button class="tx-tab ${rpState.tab === "semua" ? "active" : ""}" data-action="rp-tab" data-tab="semua">Semua (${counts.semua})</button>
                <button class="tx-tab ${rpState.tab === "pemasukan" ? "active" : ""}" data-action="rp-tab" data-tab="pemasukan">Pemasukan (${counts.pemasukan})</button>
                <button class="tx-tab ${rpState.tab === "pengeluaran" ? "active" : ""}" data-action="rp-tab" data-tab="pengeluaran">Pengeluaran (${counts.pengeluaran})</button>
            </div>

            <div class="tx-filters">
                <div>
                    <label for="rpCategoryFilter">Kategori</label>
                    <select id="rpCategoryFilter">
                        <option value="">Semua kategori</option>
                        ${data.categories.map(c => `<option value="${c.id}" ${String(c.id) === rpState.category ? "selected" : ""}>${escapeHTML(c.name)}</option>`).join("")}
                    </select>
                </div>
            </div>

            <div class="table-wrap tx-table-wrap">
                <table>
                    <thead><tr>
                        <th>Tanggal</th><th>Deskripsi</th><th>Kategori</th><th>Jenis</th>
                        <th class="amount-cell">Nominal</th><th class="no-print">Aksi</th>
                    </tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>

            <div class="pagination">
                <span>${showing}</span>
                <div class="page-buttons">
                    <button class="page-btn" data-action="rp-page" data-pg="${rpState.page - 1}" ${rpState.page <= 1 ? "disabled" : ""} aria-label="Sebelumnya">‹</button>
                    ${pager}
                    <button class="page-btn" data-action="rp-page" data-pg="${rpState.page + 1}" ${rpState.page >= totalPages ? "disabled" : ""} aria-label="Berikutnya">›</button>
                </div>
            </div>
        </div>

        <!-- Saat dicetak: seluruh transaksi periode ini -->
        <div class="print-only" style="margin-top:22px">
            <h3>Daftar Transaksi</h3>
            ${transactionTable(periodItems, false, true)}
        </div>
    `;
}

function renderReport() {
    const items = reportItems();
    $("pageContent").innerHTML = `
        <div class="page-heading">
            <div><h2>Laporan Keuangan</h2><p>Periode: ${escapeHTML(monthLabel(reportMonth))} • ${escapeHTML(data.name)}</p></div>
            <div class="no-print">
                <button class="btn" data-action="print">🖨 Cetak</button>
                <button class="btn btn-light" data-action="download-csv">⬇ Unduh (CSV)</button>
            </div>
        </div>
        <div class="report-filter no-print">
            <div><label for="reportMonthInput">Bulan</label><input type="month" id="reportMonthInput" value="${reportMonth}"></div>
            <button class="btn" id="applyReport">Tampilkan</button>
            <button class="btn btn-light" id="allReport">Semua</button>
        </div>
        ${summaryCards(items)}
        <div class="panel report-chart" style="margin-bottom:22px">
            <h3>Statistik Pemasukan & Pengeluaran ${reportMonth ? "(harian)" : "(bulanan)"}</h3>
            ${lineChart(reportSeries(items))}
            ${chartLegend(items)}
        </div>
        ${reportListHTML(items)}
    `;
    $("applyReport").addEventListener("click", () => {
        reportMonth = $("reportMonthInput").value;
        rpState.page = 1;
        renderReport();
    });
    const rpCat = $("rpCategoryFilter");
    if (rpCat) rpCat.addEventListener("change", e => {
        rpState.category = e.target.value;
        rpState.page = 1;
        renderReport();
    });
    $("allReport").addEventListener("click", () => {
        reportMonth = "";
        rpState.page = 1;
        renderReport();
    });
}

function csvCell(value) {
    let s = String(value ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s; // cegah formula injection di Excel
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadReportCSV() {
    const items = reportItems();
    const rows = [
        ["Tanggal", "Catatan", "Kategori", "Jenis", "Jumlah"],
        ...items.map(t => [t.date, t.description, t.category, t.type, t.amount])
    ];
    const csv = "\uFEFF" + rows.map(r => r.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-keuangan-${reportMonth || "semua"}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

