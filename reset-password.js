
const requestForm = document.getElementById("requestForm");
const verifyForm = document.getElementById("verifyForm");
const verifySection = document.getElementById("verifySection");
const message = document.getElementById("message");

let userEmail = "";

// TAHAP 1: Mengirim kode OTP ke email
requestForm.addEventListener("submit", async function(e) {
    e.preventDefault();

    userEmail = document.getElementById("email").value.trim();

    message.textContent = "Sedang mengirim kode...";

    const { error } = await supabase.auth.resetPasswordForEmail(
        userEmail
    );

    if (error) {
        message.textContent = error.message;
        return;
    }

    message.textContent =
        "Permintaan berhasil diproses. Periksa email Anda.";

    verifySection.hidden = false;
});


// TAHAP 2: Memverifikasi kode OTP
verifyForm.addEventListener("submit", async function(e) {
    e.preventDefault();

    const otp = document.getElementById("otp").value.trim();
    const password = document.getElementById("newPassword").value;
    const confirmPassword =
        document.getElementById("confirmPassword").value;

    if (password !== confirmPassword) {
        message.textContent = "Konfirmasi password tidak cocok!";
        return;
    }

    if (!/^\d{6}$/.test(otp)) {
        message.textContent = "Kode OTP harus 6 digit!";
        return;
    }

    message.textContent = "Memverifikasi kode...";

    // Verifikasi kode melalui Supabase
    const { error: otpError } = await supabase.auth.verifyOtp({
        email: userEmail,
        token: otp,
        type: "recovery"
    });

    if (otpError) {
        message.textContent =
            "Kode OTP salah atau sudah kedaluwarsa.";
        return;
    }

    // TAHAP 3: Mengubah password
    const { error: updateError } =
        await supabase.auth.updateUser({
            password: password
        });

    if (updateError) {
        message.textContent = updateError.message;
        return;
    }

    message.textContent =
        "Password berhasil diubah! Silakan login kembali.";

    requestForm.hidden = true;
    verifySection.hidden = true;
});
