// =====================================================================
//                         FITUR PENGGUNA
// =====================================================================

// ----- Melihat Dashboard -----

function renderUserDashboard() {
    const recent = [...data.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    $("pageContent").innerHTML = `
        <div class="page-heading">
            <div><h2>Selamat datang, ${escapeHTML(data.name)}!</h2><p>Berikut ringkasan kondisi keuangan Anda.</p></div>
            <div class="no-print">
                <button class="btn" data-action="quick-add" data-type="pemasukan">+ Pemasukan</button>
                <button class="btn btn-light" data-action="quick-add" data-type="pengeluaran">+ Pengeluaran</button>
            </div>
        </div>
        ${summaryCards()}
        <div class="panel" style="margin-bottom:22px">
            <h3>Grafik 6 Bulan Terakhir</h3>
            ${renderChart()}
        </div>
        <div class="panel"><h3>Transaksi Terbaru</h3>${transactionTable(recent)}</div>
    `;
}

