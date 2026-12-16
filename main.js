// =====================================
// NAVIGASI BERDASARKAN ROLE
// =====================================

const PAGES = {
    user: [
        { key: "dashboard",   icon: "🏠", label: "Dashboard",         title: "Dashboard",         render: renderUserDashboard },
        { key: "transaksi",   icon: "💳", label: "Transaksi",         title: "Transaksi",         render: renderTransactionsPage },
        { key: "kategori",    icon: "▤",  label: "Kategori",          title: "Atur Kategori",     render: renderUserCategories },
        { key: "laporan",     icon: "📈", label: "Laporan Keuangan",  title: "Laporan Keuangan",  render: renderReport },
        { key: "profil",      icon: "⚙️", label: "Profil",            title: "Profil",            render: renderProfile }
    ],
    admin: [
        { key: "dashboard", icon: "📊", label: "Dashboard Admin", title: "Dashboard Admin",   render: renderAdminDashboard },
        { key: "aktivitas", icon: "🕒", label: "Aktivitas Transaksi", title: "Aktivitas Transaksi Pengguna", render: renderAdminActivity },
        { key: "pengguna",  icon: "👥", label: "Kelola Pengguna", title: "Kelola Data Pengguna", render: renderAdminUsers },
        { key: "kategori",  icon: "▤",  label: "Kelola Kategori", title: "Kelola Kategori",   render: renderAdminCategories },
        { key: "hapus",     icon: "🗑️", label: "Hapus Data",      title: "Hapus Data",        render: renderAdminDeleteData }
    ]
};

function rolePages() {
    return PAGES[currentUser && currentUser.role === "admin" ? "admin" : "user"];
}

function openApp() {
    // Tema warna: admin = biru tua, pengguna = hijau (bawaan)
    document.body.classList.toggle("theme-admin", currentUser.role === "admin");
    $("authPage").hidden = true;
    $("appPage").hidden = false;
    updateTopbarUser();
    renderSidebarMenu();
    showPage("dashboard");
}

function renderSidebarMenu() {
    $("sidebarMenu").innerHTML = rolePages().map(p => `
        <button class="nav-link" data-page="${p.key}">${p.label}</button>
    `).join("");
}

function showPage(page) {
    const pages = rolePages();
    // Penjaga akses: halaman yang bukan milik role-nya dialihkan ke dashboard
    const target = pages.find(p => p.key === page) || pages[0];

    currentPage = target.key;
    $("pageTitle").textContent = target.title;
    document.querySelectorAll(".nav-link").forEach(b => b.classList.toggle("active", b.dataset.page === target.key));
    target.render();
    window.scrollTo(0, 0);
}

// =====================================
// EVENT KLIK (DELEGASI)
// =====================================
// Catatan: id sekarang berupa teks (UUID), jadi tidak lagi diubah dengan Number().

const ACTIONS = {
    "edit-tx": id => startEditTransaction(id),
    "delete-tx": id => deleteTransaction(id),
    "edit-cat": id => openEditCategory(id),
    "delete-cat": id => deleteCategory(id),
    "edit-user": id => openEditUser(id),
    "reset-user": id => openResetPassword(id),
    "delete-user": id => adminDeleteUser(id),
    "admin-delete-tx": id => adminDeleteTransaction(id),
    "admin-clear-user": () => adminClearUserData(),
    "quick-add": (id, el) => {
        editingId = null;
        txState.formOpen = true;
        txState.formType = el.dataset.type;
        txState.formCat = null;
        showPage("transaksi");
    },
    "tx-open-form": () => {
        editingId = null;
        txState.formOpen = true;
        txState.formCat = null;
        renderTransactionsPage();
    },
    "tx-close-form": () => {
        editingId = null;
        txState.formOpen = true;
        txState.formCat = null;
        renderTransactionsPage();
    },
    "tx-type": (id, el) => setTxFormType(el.dataset.type),
    "tx-cat": id => selectTxCategory(id),
    "tx-new-cat": () => openNewCategoryFromForm(),
    "tx-suggest": (id, el) => pickTxSuggestion(el),
    "tx-suggest-toggle": () => toggleSuggestMenu(),
    "tx-tab": (id, el) => {
        txState.tab = el.dataset.tab;
        txState.page = 1;
        renderTransactionsPage();
    },
    "tx-page": (id, el) => {
        txState.page = Number(el.dataset.pg);
        renderTransactionsPage();
    },
    "rp-tab": (id, el) => {
        rpState.tab = el.dataset.tab;
        rpState.page = 1;
        renderReport();
    },
    "rp-page": (id, el) => {
        rpState.page = Number(el.dataset.pg);
        renderReport();
    },
    "print": () => window.print(),
    "download-csv": () => downloadReportCSV(),
    "logout": () => handleLogout()
};

document.addEventListener("click", async function (e) {
    // Tutup menu rekomendasi jika klik di luar kolom deskripsi
    if (!e.target.closest("#descField")) closeSuggestMenu();

    // Ketuk titik grafik (untuk layar sentuh)
    const hit = e.target.closest(".lc-hit");
    if (hit) {
        showChartTip(hit);
        return;
    }

    const authTab = e.target.closest("[data-auth-tab]");
    if (authTab) {
        setAuthMode(authTab.dataset.authTab);
        return;
    }

    if (e.target.closest("#switchAuth")) {
        e.preventDefault();
        setAuthMode(authMode === "login" ? "register" : "login");
        return;
    }

    const nav = e.target.closest(".nav-link[data-page]");
    if (nav) {
        editingId = null;
        txState.formCat = null;
        // Admin: ambil data terbaru supaya melihat perubahan dari pengguna lain
        if (currentUser && currentUser.role === "admin") {
            try { await reloadAll(); } catch (err) { console.error(err); }
        }
        showPage(nav.dataset.page);
        return;
    }

    const go = e.target.closest("[data-go]");
    if (go) {
        e.preventDefault();
        editingId = null;
        showPage(go.dataset.go);
        return;
    }

    const actionEl = e.target.closest("[data-action]");
    if (!actionEl || !currentUser) return;
    const handler = ACTIONS[actionEl.dataset.action];
    if (handler) handler(actionEl.dataset.id, actionEl);
});

// =====================================
// INISIALISASI
// =====================================

// Tampilkan halaman login dulu, lalu pulihkan sesi jika masih ada (per tab)
$("authPage").hidden = false;
$("appPage").hidden = true;
setAuthMode("login");

if (!sb) {
    showAuthMessage(window.supabase
        ? "Isi SUPABASE_URL dan SUPABASE_ANON_KEY di bagian atas js/config.js terlebih dahulu."
        : "Library Supabase gagal dimuat. Periksa koneksi internet lalu muat ulang halaman.");
    $("authButton").disabled = true;
} else {
    sb.auth.onAuthStateChange((event) => {
        if (event === "PASSWORD_RECOVERY") {
            recoveryMode = true;
            currentUser = null;
            document.body.classList.remove("theme-admin");
            $("appPage").hidden = true;
            $("authPage").hidden = false;
            openForgotModal("update");
        } else if (event === "SIGNED_OUT" && currentUser) {
            // Sesi berakhir (mis. kedaluwarsa): kembali ke halaman login
            setTimeout(handleLogout, 0);
        }
    });

    (async () => {
        try {
            const { data: { session } } = await sb.auth.getSession();
            if (session && !recoveryMode) await startSession(session.user.id);
            if (URL_AUTH_ERROR) showAuthMessage("Link tidak valid atau sudah kedaluwarsa. Silakan minta link baru lewat \"Lupa sandi\".");
            if (window.location.hash) history.replaceState(null, "", window.location.pathname + window.location.search);
        } catch (err) {
            console.error("Gagal memulihkan sesi:", err);
        }
    })();
}