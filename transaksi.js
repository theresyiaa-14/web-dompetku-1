// ----- Transaksi (pemasukan & pengeluaran dalam satu halaman) -----
// include: Mengelola Data Keuangan

const TX_PAGE_SIZE = 7;

const txState = {
    tab: "semua",          // semua | pemasukan | pengeluaran
    category: "",          // id kategori (string) atau "" = semua
    month: "",             // "YYYY-MM" atau "" = semua periode
    page: 1,
    formOpen: true,
    formType: "pengeluaran",
    formCat: null,         // id kategori yang dipilih di form
    flash: ""
};

const ICON_EDIT = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
const ICON_TRASH = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>`;

function formatDateShort(s) {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function currentEditing() {
    if (editingId === null) return null;
    const item = data.transactions.find(t => t.id === editingId) || null;
    if (!item) editingId = null;
    return item;
}

// ----- Rekomendasi deskripsi (menu dropdown) -----
// cats = nama kategori yang otomatis dipilih saat rekomendasi diklik
//        (dipakai yang pertama ditemukan di kategori pengguna)

const DESC_SUGGESTIONS = {
    pengeluaran: [
        { group: "Makan & Minum", icon: "🍽️", cats: ["Makanan"], items: [
            "Sarapan", "Makan siang", "Makan malam", "Makan di warteg", "Nasi padang", "Nasi goreng",
            "Bakso", "Mie ayam", "Soto", "Ayam geprek", "Sate", "Martabak", "Gorengan", "Jajan / camilan",
            "Kopi", "Es teh", "Jus buah", "Boba / minuman kekinian", "Air mineral",
            "GoFood / GrabFood / ShopeeFood", "Makan bareng teman", "Traktir teman", "Bekal makan"
        ] },
        { group: "Belanja Dapur", icon: "🛒", cats: ["Belanja Dapur", "Makanan", "Belanja"], items: [
            "Beras", "Telur", "Minyak goreng", "Gula", "Garam", "Bumbu dapur", "Bawang merah & putih",
            "Cabai", "Kecap & saus", "Tepung", "Sayur", "Buah", "Ayam", "Ikan", "Daging sapi",
            "Udang / seafood", "Tahu & tempe", "Mie instan", "Susu", "Roti", "Kopi bubuk / sachet", "Teh",
            "Frozen food", "Air galon", "Gas LPG", "Belanja pasar", "Belanja sembako bulanan",
            "Belanja supermarket / minimarket"
        ] },
        { group: "Transportasi", icon: "🛵", cats: ["Transportasi"], items: [
            "Bensin motor", "Bensin mobil", "Ojek online", "Taksi online", "Parkir", "Tol / e-toll",
            "Angkot", "Bus / TransJakarta", "KRL / MRT / LRT", "Tiket kereta", "Tiket pesawat",
            "Tiket bus antarkota", "Servis motor", "Servis mobil", "Ganti oli", "Tambal / ganti ban",
            "Isi angin ban", "Cuci motor / mobil", "Pajak kendaraan (STNK)", "Sewa kendaraan"
        ] },
        { group: "Tagihan & Cicilan", icon: "🧾", cats: ["Tagihan"], items: [
            "Token listrik PLN", "Tagihan listrik pascabayar", "Air PDAM", "Internet / WiFi", "Pulsa",
            "Paket data", "TV kabel", "Sewa kos", "Sewa kontrakan", "Cicilan rumah (KPR)", "Cicilan motor",
            "Cicilan mobil", "Cicilan HP / elektronik", "Paylater", "Kartu kredit", "Bayar pinjaman",
            "BPJS Kesehatan", "BPJS Ketenagakerjaan", "Asuransi jiwa", "Asuransi kendaraan", "PBB",
            "Netflix", "Spotify", "YouTube Premium", "Langganan aplikasi", "Penyimpanan cloud",
            "Iuran RT / kebersihan", "Iuran keamanan", "Iuran sampah"
        ] },
        { group: "Kebutuhan Rumah", icon: "🏠", cats: ["Kebutuhan Rumah", "Belanja"], items: [
            "Sabun mandi", "Sampo", "Pasta gigi", "Sikat gigi", "Deterjen", "Pewangi pakaian",
            "Sabun cuci piring", "Pembersih lantai", "Tisu", "Kantong sampah", "Obat nyamuk", "Lampu",
            "Baterai", "Perabot rumah", "Peralatan dapur", "Laundry", "Perbaikan rumah",
            "Jasa bersih-bersih / ART"
        ] },
        { group: "Perawatan Diri & Fashion", icon: "🧴", cats: ["Belanja"], items: [
            "Skincare", "Kosmetik", "Parfum", "Deodoran", "Pembalut", "Potong rambut", "Salon",
            "Pakaian", "Sepatu", "Sandal", "Tas", "Aksesoris"
        ] },
        { group: "Kesehatan", icon: "💊", cats: ["Kesehatan", "Belanja"], items: [
            "Obat-obatan", "Vitamin", "Periksa dokter", "Dokter gigi", "Rumah sakit", "Apotek",
            "Kacamata", "Tes laboratorium", "Masker"
        ] },
        { group: "Pendidikan", icon: "📚", cats: ["Pendidikan", "Tagihan"], items: [
            "SPP sekolah", "Uang kuliah (UKT)", "Uang gedung", "Buku", "Alat tulis", "Seragam",
            "Les / bimbel", "Kursus online", "Fotokopi / print", "Study tour"
        ] },
        { group: "Anak & Keluarga", icon: "👨‍👩‍👧", cats: ["Keluarga", "Belanja"], items: [
            "Susu formula", "Popok bayi", "Kebutuhan bayi", "Uang jajan anak", "Mainan anak",
            "Daycare / penitipan anak", "Kirim uang ke orang tua", "Nafkah keluarga"
        ] },
        { group: "Hiburan & Gaya Hidup", icon: "🎬", cats: ["Hiburan"], items: [
            "Nonton bioskop", "Nongkrong di kafe", "Liburan", "Hotel / penginapan", "Tiket wisata",
            "Konser / event", "Game / top up", "Hobi", "Olahraga / gym", "Futsal / badminton",
            "Belanja online", "Hewan peliharaan", "Makanan hewan"
        ] },
        { group: "Sosial & Ibadah", icon: "🤲", cats: ["Sosial", "Donasi"], items: [
            "Zakat", "Infaq / sedekah", "Donasi", "Persembahan / perpuluhan", "Kondangan", "Kado / hadiah",
            "Arisan", "Jenguk orang sakit", "Melayat", "Qurban"
        ] },
        { group: "Tabungan & Investasi", icon: "🏦", cats: ["Tabungan", "Investasi"], items: [
            "Menabung", "Dana darurat", "Deposito", "Reksa dana", "Saham", "Emas", "Kripto"
        ] },
        { group: "Lainnya", icon: "📌", cats: ["Lainnya"], items: [
            "Biaya admin bank", "Biaya transfer", "Pajak", "Denda", "Pinjamkan uang ke teman",
            "Bayar hutang", "Lain-lain"
        ] }
    ],
    pemasukan: [
        { group: "Gaji & Pekerjaan", icon: "💼", cats: ["Gaji"], items: [
            "Gaji bulanan", "Gaji mingguan", "Gaji harian", "Upah harian", "Uang lembur", "Tunjangan",
            "Uang makan", "Uang transport kantor", "Honor", "Gaji ke-13", "Pesangon", "Uang pensiun"
        ] },
        { group: "Bonus & Hadiah", icon: "🎁", cats: ["Bonus"], items: [
            "Bonus kinerja", "THR", "Komisi", "Insentif", "Hadiah", "Angpao", "Cashback",
            "Reward / poin", "Menang lomba", "Doorprize"
        ] },
        { group: "Usaha & Freelance", icon: "🏪", cats: ["Usaha", "Bisnis"], items: [
            "Hasil jualan", "Jualan online", "Usaha sampingan", "Freelance / proyek", "Jasa desain",
            "Les privat", "Endorse / konten", "Driver ojol", "Titip jual", "Jual barang bekas"
        ] },
        { group: "Investasi", icon: "📈", cats: ["Investasi"], items: [
            "Bunga tabungan", "Bunga deposito", "Dividen saham", "Keuntungan reksa dana", "Jual emas",
            "Sewa properti / kos", "Bagi hasil"
        ] },
        { group: "Keluarga & Lainnya", icon: "👪", cats: ["Lainnya"], items: [
            "Uang saku", "Kiriman orang tua", "Transfer dari pasangan", "Transfer dari keluarga",
            "Pengembalian pinjaman", "Refund", "Beasiswa", "Bantuan sosial", "Klaim asuransi", "Lain-lain"
        ] }
    ]
};

function findCategoryByNames(names, type) {
    for (const name of names || []) {
        const cat = data.categories.find(c => c.type === type && c.name.toLowerCase() === name.toLowerCase());
        if (cat) return cat;
    }
    return null;
}

// Deskripsi yang sering dipakai pengguna sendiri (tampil paling atas)
function txHistorySuggestions(type) {
    const freq = new Map();
    data.transactions.filter(t => t.type === type).forEach(t => {
        const key = t.description.trim();
        if (!key) return;
        const cur = freq.get(key.toLowerCase()) || { text: key, catId: t.category_id, count: 0 };
        cur.count++;
        freq.set(key.toLowerCase(), cur);
    });
    return [...freq.values()].sort((a, b) => b.count - a.count).slice(0, 8);
}

function suggestItemHTML(text, icon, cats, catId) {
    return `
        <button type="button" class="sg-item" data-action="tx-suggest" data-text="${escapeHTML(text)}"
            data-cats="${escapeHTML((cats || []).join("|"))}" data-catid="${catId || ""}">
            <span class="sg-icon">${icon}</span><span>${escapeHTML(text)}</span>
        </button>`;
}

function txSuggestMenuHTML(type, query) {
    const q = (query || "").trim().toLowerCase();
    const match = text => !q || text.toLowerCase().includes(q);

    // Kelompok yang sesuai kategori terpilih ditaruh paling atas
    const selected = data.categories.find(c => c.id === txState.formCat);
    const selName = selected ? selected.name.toLowerCase() : "";
    const groups = [...DESC_SUGGESTIONS[type]].sort((a, b) =>
        (b.cats[0].toLowerCase() === selName) - (a.cats[0].toLowerCase() === selName));

    const history = txHistorySuggestions(type).filter(h => match(h.text));
    let html = history.length
        ? `<div class="sg-head">Sering kamu pakai</div>` + history.map(h => suggestItemHTML(h.text, "★", [], h.catId)).join("")
        : "";

    groups.forEach(g => {
        const items = g.items.filter(match);
        if (!items.length) return;
        html += `<div class="sg-head">${g.icon} ${escapeHTML(g.group)}</div>` +
            items.map(text => suggestItemHTML(text, g.icon, g.cats)).join("");
    });

    return html || `<div class="sg-empty">Tidak ada rekomendasi untuk “${escapeHTML(query)}”.<br>Lanjutkan mengetik deskripsimu sendiri.</div>`;
}

function openSuggestMenu(useQuery) {
    const menu = $("txSuggestMenu");
    if (!menu) return;
    menu.innerHTML = txSuggestMenuHTML(txState.formType, useQuery ? $("txDescription").value : "");
    menu.hidden = false;
    menu.scrollTop = 0;
    $("descField").classList.add("open");
}

function closeSuggestMenu() {
    const menu = $("txSuggestMenu");
    if (!menu) return;
    menu.hidden = true;
    $("descField").classList.remove("open");
}

function toggleSuggestMenu() {
    const menu = $("txSuggestMenu");
    if (!menu) return;
    if (menu.hidden) openSuggestMenu(false);
    else closeSuggestMenu();
}

function txCategoryChips(type, selectedId) {
    const cats = data.categories.filter(c => c.type === type);
    return cats.map(c => `
        <button type="button" class="chip cat-chip ${c.id === selectedId ? "active" : ""}" data-action="tx-cat" data-id="${c.id}">${escapeHTML(c.name)}</button>
    `).join("") + `<button type="button" class="chip chip-add" data-action="tx-new-cat">+ Kategori baru</button>`;
}

function refreshTxCategoryChips() {
    const el = $("txCategoryChips");
    if (el) el.innerHTML = txCategoryChips(txState.formType, txState.formCat);
}

function selectTxCategory(id) {
    txState.formCat = id;
    document.querySelectorAll("#txCategoryChips .cat-chip").forEach(b => b.classList.toggle("active", b.dataset.id === id));
}

function pickTxSuggestion(el) {
    $("txDescription").value = el.dataset.text;
    const cat = el.dataset.catid
        ? data.categories.find(c => c.id === el.dataset.catid && c.type === txState.formType)
        : findCategoryByNames(el.dataset.cats.split("|").filter(Boolean), txState.formType);
    if (cat) selectTxCategory(cat.id);
    closeSuggestMenu();
    $("txAmount").focus();
}

function openNewCategoryFromForm() {
    const type = txState.formType;
    openDialog({
        icon: type === "pemasukan" ? "💰" : "💸",
        title: "Kategori Baru",
        description: `Tambahkan kategori ${type} pribadi. Kategori langsung terpilih di form.`,
        fields: [{ name: "name", label: "Nama Kategori", placeholder: type === "pemasukan" ? "Contoh: Usaha" : "Contoh: Hiburan" }],
        submitLabel: "Tambah Kategori",
        onSubmit: async v => {
            const name = v.name.trim();
            if (!name) return "Nama kategori wajib diisi.";
            if (categoryNameExists(name, type, currentUser.id)) return "Kategori dengan nama ini sudah ada.";

            const cat = await insertRow("categories", { user_id: currentUser.id, name, type });

            await reloadAll();
            txState.formCat = cat.id;
            refreshTxCategoryChips();
        }
    });
}

function txReportNote(dateStr) {
    return `Transaksi akan dicatat pada laporan ${monthLabel((dateStr || todayStr()).slice(0, 7))} setelah disimpan.`;
}

function pageNumbers(total, current) {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const set = new Set([1, total, current - 1, current, current + 1].filter(n => n >= 1 && n <= total));
    const sorted = [...set].sort((a, b) => a - b);
    const out = [];
    sorted.forEach((n, i) => {
        if (i > 0 && n - sorted[i - 1] > 1) out.push("…");
        out.push(n);
    });
    return out;
}

function txSummaryCards(items) {
    const totals = getTotals(items);
    const nIn = items.filter(t => t.type === "pemasukan").length;
    const nOut = items.length - nIn;
    const period = txState.month ? monthLabel(txState.month) : "keseluruhan";
    return `
        <div class="summary-grid">
            <div class="card summary-card"><span class="icon">◈</span><p>Total Saldo</p><h2>${money(totals.balance)}</h2>
                <small class="card-caption">Sisa pemasukan ${escapeHTML(period)}</small></div>
            <div class="card summary-card"><span class="icon">↙</span><p>Pemasukan</p><h2>${money(totals.income)}</h2>
                <small class="card-caption">${nIn} transaksi pemasukan</small></div>
            <div class="card summary-card"><span class="icon expense">↗</span><p>Pengeluaran</p><h2>${money(totals.expense)}</h2>
                <small class="card-caption">${nOut} transaksi pengeluaran</small></div>
        </div>
    `;
}

function renderTransactionsPage() {
    const editing = currentEditing();

    // Panel form tambah / ubah
    const formType = txState.formType;
    const dateValue = editing ? editing.date : todayStr();
    const descValue = editing ? editing.description : "";
    const typeLabel = formType === "pemasukan" ? "Pemasukan" : "Pengeluaran";

    const formPanel = `
        <aside class="panel tx-form-panel">
            <h3>${editing ? "Ubah Transaksi" : "Tambah Transaksi"}</h3>
            <p class="tx-form-sub">Pilih rekomendasi atau ketik sendiri, lalu isi nominal.</p>

            <form id="transactionForm" data-type="${formType}">
                <div class="type-toggle">
                    <button type="button" data-action="tx-type" data-type="pemasukan" class="${formType === "pemasukan" ? "active" : ""}">↙ Pemasukan</button>
                    <button type="button" data-action="tx-type" data-type="pengeluaran" class="${formType === "pengeluaran" ? "active" : ""}">↗ Pengeluaran</button>
                </div>

                <label for="txDescription">Untuk apa?</label>
                <div class="desc-field" id="descField">
                    <input id="txDescription" required autocomplete="off"
                        placeholder="${formType === "pemasukan" ? "Contoh: Gaji bulanan" : "Contoh: Makan siang"}"
                        value="${escapeHTML(descValue)}">
                    <button type="button" class="desc-toggle" data-action="tx-suggest-toggle" aria-label="Lihat rekomendasi" title="Lihat rekomendasi">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                    </button>
                    <div class="suggest-menu" id="txSuggestMenu" hidden></div>
                </div>

                <label>Kategori</label>
                <div class="chip-row" id="txCategoryChips">${txCategoryChips(formType, txState.formCat)}</div>

                <label for="txAmount">Nominal (Rp)</label>
                <input id="txAmount" type="number" min="1" inputmode="numeric" required placeholder="0" value="${editing ? editing.amount : ""}">

                <label for="txDate">Tanggal</label>
                <input type="date" id="txDate" required value="${dateValue}">

                <details class="tx-note" ${editing && editing.note ? "open" : ""}>
                    <summary>+ Tambah catatan (opsional)</summary>
                    <textarea id="txNote" placeholder="Misal: beli di pasar dekat rumah">${editing ? escapeHTML(editing.note || "") : ""}</textarea>
                </details>

                <div class="form-actions">
                    <button class="btn tx-save" type="submit" id="txSaveBtn">✓ Simpan ${typeLabel}</button>
                    ${editing ? '<button class="btn btn-light" type="button" data-action="tx-close-form">Batal</button>' : ""}
                </div>
                ${txState.flash ? `<p class="tx-flash">${escapeHTML(txState.flash)}</p>` : ""}
                <p class="tx-form-note" id="txReportNote">${escapeHTML(txReportNote(dateValue))}</p>
            </form>
        </aside>
    `;
    txState.flash = "";

    $("pageContent").innerHTML = `
        <div class="page-heading">
            <div><h2>Transaksi</h2><p>Catat pemasukan dan pengeluaranmu. Daftar transaksi dapat dilihat di menu Laporan Keuangan.</p></div>
        </div>

        ${txSummaryCards(data.transactions)}

        <div class="tx-layout form-closed">
            ${formPanel}
        </div>
    `;

    const form = $("transactionForm");
    if (form) {
        form.addEventListener("submit", saveTransaction);
        $("txDescription").addEventListener("input", () => openSuggestMenu(true));
        $("txDate").addEventListener("input", e => {
            $("txReportNote").textContent = txReportNote(e.target.value);
        });
    }
}

// Ganti jenis (Pemasukan/Pengeluaran) di form tanpa menghapus isian lain
function setTxFormType(type) {
    txState.formType = type;
    document.querySelectorAll("[data-action='tx-type']").forEach(b => b.classList.toggle("active", b.dataset.type === type));

    const editing = currentEditing();
    txState.formCat = editing && editing.type === type ? editing.category_id : null;

    $("transactionForm").dataset.type = type;
    $("txDescription").placeholder = type === "pemasukan" ? "Contoh: Gaji bulanan" : "Contoh: Makan siang";
    $("txSaveBtn").textContent = `✓ Simpan ${type === "pemasukan" ? "Pemasukan" : "Pengeluaran"}`;
    refreshTxCategoryChips();
    closeSuggestMenu();
}

async function saveTransaction(e) {
    e.preventDefault();
    const type = txState.formType;
    const description = $("txDescription").value.trim();
    const amount = Number($("txAmount").value);
    const category_id = txState.formCat;
    const date = $("txDate").value;
    const note = $("txNote").value.trim();

    if (!description) {
        alert("Isi deskripsi atau pilih salah satu rekomendasi.");
        return;
    }
    if (!data.categories.some(c => c.id === category_id && c.type === type)) {
        alert("Pilih kategori terlebih dahulu.");
        return;
    }
    if (!(amount > 0) || !date) {
        alert("Isi nominal dan tanggal dengan benar.");
        return;
    }

    const saveBtn = $("txSaveBtn");
    saveBtn.disabled = true;

    const payload = {
        category_id,
        description,
        amount,
        type,
        transaction_date: date,
        note: note || null
    };

    try {
        if (editingId !== null) {
            await updateRows("transactions", "id", editingId, payload);
            txState.flash = "Perubahan berhasil disimpan.";
        } else {
            await insertRow("transactions", { ...payload, user_id: currentUser.id });
            txState.flash = "Transaksi berhasil disimpan.";
        }
    } catch (err) {
        saveBtn.disabled = false;
        alert("Gagal menyimpan: " + friendlyError(err));
        return;
    }

    editingId = null;
    txState.formCat = null;

    // Pastikan transaksi yang baru disimpan terlihat di daftar
    txState.tab = "semua";
    txState.category = "";
    txState.page = 1;
    if (txState.month && !date.startsWith(txState.month)) txState.month = "";

    try {
        await reloadAll();
    } catch (err) {
        console.error(err);
        alert("Tersimpan, tetapi gagal memuat ulang data: " + err.message);
    }
    renderTransactionsPage();
}

function startEditTransaction(id) {
    const item = data.transactions.find(t => t.id === id);
    if (!item) return;
    editingId = id;
    txState.formOpen = true;
    txState.formType = item.type;
    txState.formCat = item.category_id;
    showPage("transaksi");
}

async function deleteTransaction(id) {
    if (!confirm("Hapus transaksi ini?")) return;
    await deleteRows("transactions", "id", id);
    if (editingId === id) editingId = null;
    await reloadAll();
    showPage(currentPage);
}

