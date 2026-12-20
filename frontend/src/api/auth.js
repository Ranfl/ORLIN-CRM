import {
  request,
  ApiError,
  acceptPageSession,
  getSessionGeneration,
} from "./client.js";

function extractUser(result) {
  const user = result.data?.user;
  if (
    !user ||
    !["owner", "staff"].includes(user.role) ||
    user.isActive !== true ||
    typeof user.mustChangePassword !== "boolean" ||
    user.id === undefined ||
    user.id === null ||
    typeof user.name !== "string" ||
    typeof user.username !== "string"
  ) {
    throw new ApiError("Respons akun tidak sesuai kontrak authentication.");
  }
  return user;
}

export const authApi = {
  async me(signal) {
    return extractUser(
      await request("/api/auth/me", { signal, sessionEvents: false }),
    );
  },
  async login(username, password) {
    const generation = getSessionGeneration();
    const result = await request("/api/auth/login", {
      method: "POST",
      body: { username: username.trim(), password },
      sessionEvents: false,
    });
    const user = extractUser(result);
    if (!acceptPageSession(result.data?.sessionKey, generation)) {
      throw new ApiError(
        "Login dibatalkan karena halaman telah ditutup atau berubah.",
      );
    }
    return user;
  },
  logout() {
    return request("/api/auth/logout", {
      method: "POST",
      sessionEvents: false,
    });
  },
  changePassword(currentPassword, newPassword) {
    return request("/api/auth/change-password", {
      method: "POST",
      body: { currentPassword, newPassword },
      sessionEvents: false,
    });
  },
};
