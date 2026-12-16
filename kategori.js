// ----- Mengatur Kategori -----

function categoryNameExists(name, type, scopeUserId, ignoreId = null) {
    return db.categories().some(c =>
        c.id !== ignoreId &&
        c.type === type &&
        c.name.toLowerCase() === name.toLowerCase() &&
        (c.user_id === null || c.user_id === scopeUserId)
    );
}

function categoryCard(c, withActions) {
    return `
        <div class="category-item">
            <span class="category-icon">${c.type === "pemasukan" ? "💰" : "💸"}</span>
            <h4>${escapeHTML(c.name)}</h4>
            <p>${c.type}${c.user_id === null ? " • bawaan" : ""}</p>
            ${withActions ? `
            <div style="margin-top:10px">
                <button class="btn btn-light btn-small" data-action="edit-cat" data-id="${c.id}">Edit</button>
                <button class="btn btn-danger btn-small" data-action="delete-cat" data-id="${c.id}">Hapus</button>
            </div>` : ""}
        </div>
    `;
}

function renderUserCategories() {
    const mine = data.categories.filter(c => c.user_id === currentUser.id);

    $("pageContent").innerHTML = `
        <div class="page-heading"><div><h2>Atur Kategori</h2><p>Tambah, ubah, atau hapus kategori pribadi Anda.</p></div></div>
        <div class="panel form-panel">
            <h3>Tambah Kategori</h3>
            <form id="categoryForm">
                <label for="categoryName">Nama Kategori</label>
                <input id="categoryName" required placeholder="Contoh: Hiburan">
                <label for="categoryType">Jenis</label>
                <select id="categoryType">
                    <option value="pengeluaran">Pengeluaran</option>
                    <option value="pemasukan">Pemasukan</option>
                </select>
                <button class="btn" type="submit" style="margin-top:15px">+ Tambah</button>
            </form>
        </div>
        <h3 style="margin-bottom:12px">Kategori Saya</h3>
        <div class="category-grid">
            ${mine.length ? mine.map(c => categoryCard(c, true)).join("") : "<p>Belum ada kategori pribadi.</p>"}
        </div>
    `;

    $("categoryForm").addEventListener("submit", async e => {
        e.preventDefault();
        const name = $("categoryName").value.trim();
        const type = $("categoryType").value;
        if (!name) return;
        if (categoryNameExists(name, type, currentUser.id)) {
            alert("Kategori dengan nama dan jenis yang sama sudah ada.");
            return;
        }
        await insertRow("categories", { user_id: currentUser.id, name, type });
        await reloadAll();
        renderUserCategories();
    });
}

// Dipakai pengguna (kategori milik sendiri) dan admin (kategori apa pun)
function openEditCategory(id) {
    const cat = db.categories().find(c => c.id === id);
    if (!cat) return;
    const isAdmin = currentUser.role === "admin";
    if (!isAdmin && cat.user_id !== currentUser.id) return;

    openDialog({
        icon: "▤",
        title: "Ubah Kategori",
        description: "Perbarui nama dan jenis kategori.",
        fields: [
            { name: "name", label: "Nama Kategori", value: cat.name },
            {
                name: "type", label: "Jenis", type: "select", value: cat.type,
                options: [{ value: "pengeluaran", label: "Pengeluaran" }, { value: "pemasukan", label: "Pemasukan" }]
            }
        ],
        submitLabel: "Simpan Perubahan",
        onSubmit: async v => {
            const name = v.name.trim();
            if (!name) return "Nama kategori wajib diisi.";
            if (categoryNameExists(name, v.type, cat.user_id, cat.id)) return "Kategori dengan nama dan jenis yang sama sudah ada.";
            const inUse = db.transactions().some(t => t.category_id === cat.id);
            if (v.type !== cat.type && inUse) return "Jenis tidak bisa diubah karena kategori sudah dipakai transaksi.";

            await updateRows("categories", "id", cat.id, { name, type: v.type });

            await reloadAll();
            showPage(currentPage);
        }
    });
}

async function deleteCategory(id) {
    const cat = db.categories().find(c => c.id === id);
    if (!cat) return;
    const isAdmin = currentUser.role === "admin";
    if (!isAdmin && cat.user_id !== currentUser.id) return;

    const used = db.transactions().filter(t => t.category_id === id).length;
    const note = used ? `\n\n${used} transaksi memakai kategori ini dan akan tampil sebagai "Lainnya".` : "";
    if (!confirm(`Hapus kategori "${cat.name}"?${note}`)) return;

    await deleteRows("categories", "id", id);
    await reloadAll();
    showPage(currentPage);
}

