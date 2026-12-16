// ----- Mengubah Profil & Logout -----

function renderProfile() {
    $("pageContent").innerHTML = `
        <div class="page-heading"><div><h2>Profil</h2><p>Kelola informasi akun Anda.</p></div></div>

        <div class="panel form-panel">
            <div class="profile-avatar">${escapeHTML(data.name.charAt(0).toUpperCase())}</div>
            <h3>Data Akun</h3>
            <form id="profileForm">
                <label for="profileName">Nama</label>
                <input id="profileName" required value="${escapeHTML(currentUser.name || "")}">
                <label for="profileEmail">Email</label>
                <input id="profileEmail" type="email" readonly value="${escapeHTML(currentUser.email)}">
                <small style="display:block;margin-top:6px;opacity:.7">Email dipakai untuk login dan tidak dapat diubah di sini.</small>
                <button class="btn" type="submit" style="margin-top:18px">Simpan Perubahan</button>
                <p class="message" id="profileMessage"></p>
            </form>
        </div>

        <div class="profile-logout-section">
            <div class="profile-logout-text">
                <h3>Keluar dari Akun</h3>
                <p>Akhiri sesi Anda di perangkat ini. Data Anda tetap tersimpan.</p>
            </div>
            <button class="profile-logout-button" data-action="logout">↪ Logout</button>
        </div>
    `;

    $("profileForm").addEventListener("submit", async e => {
        e.preventDefault();
        const name = $("profileName").value.trim();
        const msg = $("profileMessage");

        if (!name) return setMessage(msg, "Nama wajib diisi.");

        await updateRows("profiles", "id", currentUser.id, { name });
        
        currentUser.name = name;
        loadUserData(currentUser);
        updateTopbarUser();
        setMessage(msg, "Profil berhasil diperbarui.", true);
    });
}

