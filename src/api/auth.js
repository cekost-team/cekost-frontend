import api from "./axios";

import { USE_DUMMY } from "./mode";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const dummyUsers = [
  {
    email: "owner@cekost.test",
    password: "password123",
    user: { id: "u1", name: "Pemilik Contoh", email: "owner@cekost.test", role: "owner" },
  },
  {
    email: "tenant@cekost.test",
    password: "password123",
    user: { id: "u2", name: "Penghuni Contoh", email: "tenant@cekost.test", role: "tenant" },
  },
];

// POST /auth/login -> { success, message, data: { token, user } }
export async function login({ email, password, role }) {
  if (USE_DUMMY) {
    await wait(500);
    const found = dummyUsers.find(
      (u) => u.email === email && u.password === password
    );
    if (!found) {
      throw { status: 401, message: "Email atau kata sandi salah.", errors: null };
    }
    if (role && found.user.role !== role) {
      throw {
        status: 403,
        message:
          role === "owner"
            ? "Akun ini bukan akun pemilik kos. Silakan masuk melalui tab Penghuni Kos."
            : "Akun ini bukan akun penghuni. Silakan masuk melalui tab Pemilik Kos.",
        errors: null,
      };
    }
    return { token: `dummy-token-${found.user.role}`, user: found.user };
  }

  const res = await api.post("/auth/login", { email, password, role });
  return res.data.data;
}

// POST /auth/register
export async function register(payload) {
  if (USE_DUMMY) {
    await wait(500);
    const user = {
      id: "u-baru",
      name: payload.nama,
      namaKos: payload.namaKos,
      email: payload.email,
      role: "owner",
    };
    return { token: "dummy-token-owner", user };
  }

  const res = await api.post("/auth/register", payload);
  return res.data.data;
}

export async function verifyOtp(email, code) {
  if (USE_DUMMY) {
    await wait(400);
    return { token: "dummy-token-owner", user: { id: "u-baru", name: "Pemilik", email, role: "owner" } };
  }
  const res = await api.post("/auth/verify-otp", { email, code });
  return res.data.data;
}

export async function forgotPassword(email) {
  if (USE_DUMMY) { await wait(400); return { message: "Kode OTP reset telah dikirim." }; }
  const res = await api.post("/auth/forgot-password", { email });
  return res.data;
}

export async function resetPassword(email, code, newPassword) {
  if (USE_DUMMY) { await wait(400); return { message: "Kata sandi berhasil diganti." }; }
  const res = await api.post("/auth/reset-password", { email, code, newPassword });
  return res.data;
}

export async function resendOtp(email) {
  if (USE_DUMMY) { await wait(400); return { message: "Kode OTP baru telah dikirim." }; }
  const res = await api.post("/auth/resend-otp", { email });
  return res.data;
}

// GET /auth/me -> data pengguna dari token yang tersimpan
export async function getMe() {
  if (USE_DUMMY) {
    await wait(300);
    const token = localStorage.getItem("cekost_token") || sessionStorage.getItem("cekost_token") || "";
    const role = token.endsWith("tenant") ? "tenant" : "owner";
    if (role === "owner") {
      const savedProfile = localStorage.getItem("cekost_dummy_profile");
      if (savedProfile) return JSON.parse(savedProfile);
    }
    return dummyUsers.find((u) => u.user.role === role).user;
  }

  const res = await api.get("/auth/me");
  return res.data.data;
}

export async function updateProfile(payload) {
  if (USE_DUMMY) {
    await wait(300);
    const token = localStorage.getItem("cekost_token") || sessionStorage.getItem("cekost_token") || "";
    const role = token.endsWith("tenant") ? "tenant" : "owner";
    const updatedUser = {
      id: role === "tenant" ? "u2" : "u1",
      name: payload.nama,
      namaKos: payload.namaKos,
      email: payload.email,
      phone: payload.telepon,
      rekeningPembayaran: payload.rekeningPembayaran,
      qrisPembayaran: payload.qrisPembayaran,
      role,
    };
    localStorage.setItem("cekost_dummy_profile", JSON.stringify(updatedUser));
    return updatedUser;
  }

  const res = await api.put("/auth/me", payload);
  return res.data.data;
}
