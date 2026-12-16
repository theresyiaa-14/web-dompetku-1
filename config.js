/* =====================================
   DOMPETKU - APLIKASI PENGELOLAAN KEUANGAN BERBASIS WEB
   Data disimpan di database Supabase (login, kategori, transaksi).

   PENGGUNA : Registrasi, Login, Dashboard, Kelola Pemasukan,
              Kelola Pengeluaran, Laporan (Cetak/Unduh),
              Atur Kategori, Ubah Profil, Logout
   ADMIN    : Aktivitas Transaksi, Kelola Data Pengguna,
              Kelola Kategori, Hapus Data
===================================== */

// =====================================
// KONFIGURASI SUPABASE
// Isi dari: Supabase Dashboard > Project Settings > API
// (pakai "Project URL" dan kunci "anon public" / "publishable")
// =====================================

const URL : NEXT_PUBLIC_SUPABASE_URL=https://ptjykvhwtjhhggskoene.supabase.co
const SUPABASE_ANON_KEY : NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_nmPpppzhPHADT0Cx-OE-EA_VOBskT82
// Dibaca sebelum Supabase memproses URL (link reset password membawa token di #hash)
const IS_RECOVERY_LINK = /type=recovery/.test(window.location.hash);
const URL_AUTH_ERROR = /error_description=([^&]+)/.exec(window.location.hash);
const REDIRECT_URL = window.location.href.split("#")[0].split("?")[0];

const SB_READY = !SUPABASE_URL.includes("GANTI") && !SUPABASE_ANON_KEY.includes("GANTI") && !!window.supabase;

// Sesi login disimpan per tab (sessionStorage): menutup tab = kembali ke halaman login
const sb = SB_READY
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
            storage: window.sessionStorage,
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            flowType: "implicit"
        }
    })
    : null;

function friendlyError(err) {
    const m = (err && err.message) || String(err);
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Tidak dapat terhubung ke server. Periksa koneksi internet.";
    if (/rate limit/i.test(m)) return "Terlalu banyak email yang dikirim dalam waktu singkat. Tunggu sekitar satu jam, atau minta admin mematikan konfirmasi email di Supabase.";
    if (/row-level security|permission denied/i.test(m)) return "Kamu tidak memiliki izin untuk tindakan ini.";
    return m;
}

function must(res) {
    if (res.error) throw new Error(friendlyError(res.error));
    return res.data;
}

// Ambil semua baris (Supabase membatasi 1000 baris per permintaan)
async function fetchAll(table, orderCol, ascending) {
    const size = 1000;
    const out = [];
    for (let from = 0; ; from += size) {
        const rows = must(await sb.from(table).select("*")
            .order(orderCol, { ascending }).order("id")
            .range(from, from + size - 1));
        out.push(...rows);
        if (rows.length < size) break;
    }
    return out;
}

async function insertRow(table, row) {
    return must(await sb.from(table).insert(row).select().single());
}

async function updateRows(table, field, value, changes) {
    must(await sb.from(table).update(changes).eq(field, value));
}

async function deleteRows(table, field, value) {
    must(await sb.from(table).delete().eq(field, value));
}

window.addEventListener("unhandledrejection", e => {
    e.preventDefault();
    console.error(e.reason);
    alert("Terjadi kesalahan: " + friendlyError(e.reason));
});

const $ = id => document.getElementById(id);

// =====================================
// DATA (salinan di memori)
// =====================================

const cache = { users: [], categories: [], transactions: [] };

const db = {
    users: () => cache.users,
    categories: () => cache.categories,
    transactions: () => cache.transactions
};

async function refreshCache() {
    const [categories, transactions, users] = await Promise.all([
        fetchAll("categories", "created_at", true),
        fetchAll("transactions", "created_at", false),
        fetchAll("profiles", "created_at", true)
    ]);
    cache.categories = categories;
    cache.transactions = transactions;   // terbaru di atas
    cache.users = users;
}

// =====================================
// STATE & UTILITAS
// =====================================

let currentUser = null;
let currentPage = "dashboard";
let data = { transactions: [], categories: [], name: "" };
let authMode = "login";
let editingId = null;
let adminTxFilter = "all";

function todayStr() {
    return new Date().toLocaleDateString("en-CA");
}

let reportMonth = todayStr().slice(0, 7);

function money(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency", currency: "IDR", maximumFractionDigits: 0
    }).format(Number(value) || 0);
}

function displayNameFromEmail(email) {
    const prefix = (email || "Pengguna").split("@")[0];
    return prefix.replace(/[._-]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]);
}

function monthLabel(ym) {
    if (!ym) return "Semua periode";
    const [y, m] = ym.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
}

function findUser(id) {
    return db.users().find(u => u.id === id);
}

function setMessage(el, text, ok = false) {
    el.textContent = text;
    el.style.color = ok ? "#18884a" : "";
}

// =====================================
// DIALOG (POPUP) UMUM - memakai style modal yang sudah ada
// =====================================

function closeDialog() {
    const old = $("appDialog");
    if (old) old.remove();
}

function openDialog({ icon, title, description, fields, submitLabel, onSubmit }) {
    closeDialog();

    const fieldsHTML = fields.map(f => {
        const attrs = `id="dlg_${f.name}" name="${f.name}"`;
        if (f.type === "select") {
            return `
                <label for="dlg_${f.name}">${escapeHTML(f.label)}</label>
                <select ${attrs}>
                    ${f.options.map(o => `<option value="${escapeHTML(o.value)}" ${o.value === f.value ? "selected" : ""}>${escapeHTML(o.label)}</option>`).join("")}
                </select>`;
        }
        return `
            <label for="dlg_${f.name}">${escapeHTML(f.label)}</label>
            <input ${attrs} type="${f.type || "text"}" value="${escapeHTML(f.value ?? "")}"
                placeholder="${escapeHTML(f.placeholder ?? "")}" ${f.minlength ? `minlength="${f.minlength}"` : ""} required>`;
    }).join("");

    const overlay = document.createElement("div");
    overlay.className = "modal-overlay active";
    overlay.id = "appDialog";
    overlay.innerHTML = `
        <div class="forgot-modal">
            <button type="button" class="modal-close" data-dialog-close>&times;</button>
            <div class="forgot-icon"><span>${icon}</span></div>
            <h2>${escapeHTML(title)}</h2>
            <p class="forgot-description">${escapeHTML(description)}</p>
            <form id="dialogForm">
                ${fieldsHTML}
                <p class="message" id="dialogMessage"></p>
                <button type="submit" class="btn-reset">${escapeHTML(submitLabel)}</button>
            </form>
            <button type="button" class="back-login" data-dialog-close>Batal</button>
        </div>
    `;
    document.body.appendChild(overlay);

    overlay.addEventListener("click", e => {
        if (e.target === overlay || e.target.closest("[data-dialog-close]")) closeDialog();
    });

    $("dialogForm").addEventListener("submit", async e => {
        e.preventDefault();
        const form = e.target;
        const values = Object.fromEntries(new FormData(form).entries());
        const btn = form.querySelector('button[type="submit"]');
        btn.disabled = true;

        let error;
        try {
            error = await onSubmit(values);
        } catch (err) {
            console.error(err);
            error = err.message || "Terjadi kesalahan.";
        }

        btn.disabled = false;
        closeDialog();
    });

    const first = overlay.querySelector("input, select");
    if (first) first.focus();
}

document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
        closeDialog();
        closeForgotModal();
        closeSuggestMenu();
    }
});

// =====================================
// DATA PENGGUNA AKTIF
// =====================================

// Menyusun data tampilan dari cache (cache harus sudah terisi lewat reloadAll)
function loadUserData(user) {
    currentUser = user;
    const allCats = db.categories();
    // Kategori yang tampil = kategori global (admin) + kategori milik sendiri
    const myCats = allCats.filter(c => c.user_id === null || c.user_id === user.id);

    const txData = db.transactions()
        .filter(t => t.user_id === user.id)
        .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));

    data = {
        transactions: txData.map(t => ({
            id: t.id,
            description: t.description || "",
            amount: Number(t.amount),
            type: t.type,
            category: allCats.find(c => c.id === t.category_id)?.name || "Lainnya",
            category_id: t.category_id,
            date: t.transaction_date,
            note: t.note || "",
            created_at: t.created_at || ""
        })),
        categories: myCats,
        name: user.name || displayNameFromEmail(user.email)
    };
}

// Ambil ulang data dari penyimpanan, lalu susun ulang tampilan
async function reloadAll() {
    await refreshCache();
    loadUserData(currentUser);
}

// Susun ulang dari cache saja (tanpa membaca penyimpanan)
function reloadCurrentUser() {
    loadUserData(currentUser);
}

function updateTopbarUser() {
    const name = data.name || displayNameFromEmail(currentUser.email);
    $("userName").textContent = (currentUser.role === "admin" ? "[Admin] " : "") + name;
    const avatar = document.querySelector(".avatar-small");
    if (avatar) avatar.textContent = name.charAt(0).toUpperCase();
}

