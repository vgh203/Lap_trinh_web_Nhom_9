// ============================================================
// pages/api/auth/[...nextauth].js
// ============================================================
// File quan trọng nhất — xử lý toàn bộ logic xác thực và
// tự động Refresh Token ngầm dưới nền (transparent to user).
// ============================================================

import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

// ─────────────────────────────────────────────
// BƯỚC 0: Mock Database (thay thế cho DB thật)
// ─────────────────────────────────────────────
const MOCK_USERS = [
  { username: "student", password: "123456", role: "ROLE_STUDENT", name: "Nguyễn Văn Student" },
  { username: "advisor", password: "123456", role: "ROLE_ADVISOR", name: "Trần Thị Advisor" },
];

// ─────────────────────────────────────────────────────────────
// BƯỚC 1: Giả lập hàm gọi API đăng nhập tới backend (POST /login)
// Trong thực tế: fetch("https://your-api.com/auth/login", {...})
// Trả về: { accessToken, refreshToken, role }
// ─────────────────────────────────────────────────────────────
async function mockLoginAPI(username, password) {
  const user = MOCK_USERS.find(
    (u) => u.username === username && u.password === password
  );

  if (!user) return null;

  // Backend thực tế sẽ tạo JWT. Ở đây ta giả lập token string.
  const now = Date.now();
  return {
    name:         user.name,
    username:     user.username,
    role:         user.role,
    accessToken:  `access_token_${now}`,
    refreshToken: `refresh_token_${now}`,
    // accessToken hết hạn sau 60 giây (tính theo ms)
    accessTokenExpires: now + 60 * 1000,
    // refreshToken hết hạn sau 1 ngày
    refreshTokenExpires: now + 24 * 60 * 60 * 1000,
  };
}

// ─────────────────────────────────────────────────────────────
// BƯỚC 2: Hàm Refresh Token — Đây là trái tim của cơ chế!
//
// Được gọi ngầm trong jwt() khi accessToken đã hết hạn.
// Nhận refreshToken hiện tại, gọi backend để đổi lấy
// accessToken mới. Người dùng KHÔNG HỀ HAY BIẾT.
//
// Trong thực tế:
//   fetch("https://your-api.com/auth/refresh", {
//     method: "POST",
//     headers: { "Authorization": `Bearer ${token.refreshToken}` }
//   })
// ─────────────────────────────────────────────────────────────
async function refreshAccessToken(token) {
  try {
    // 🔍 Log để debug — quan sát trong terminal (server-side) khi chạy dev
    console.log("🔄 [NextAuth] Token hết hạn, đang refresh...");
    console.log("   RefreshToken hiện tại:", token.refreshToken?.slice(0, 25) + "...");

    // ── Kiểm tra refreshToken còn hạn không ──
    if (Date.now() > token.refreshTokenExpires) {
      console.error("❌ [NextAuth] RefreshToken cũng đã hết hạn. Yêu cầu đăng nhập lại.");
      // Trả về object báo lỗi — jwt() sẽ dựa vào `error` để xử lý
      return { ...token, error: "RefreshTokenExpired" };
    }

    // ── Giả lập độ trễ mạng ~200ms của backend ──
    await new Promise((resolve) => setTimeout(resolve, 200));

    // ── Giả lập response từ backend refresh endpoint ──
    const now = Date.now();
    const refreshedTokens = {
      accessToken:       `access_token_${now}`,       // Token MỚI
      accessTokenExpires: now + 60 * 1000,             // Hạn mới: +60 giây
      // refreshToken thường được giữ nguyên (hoặc backend cấp mới)
      refreshToken:       token.refreshToken,
    };

    console.log("✅ [NextAuth] Refresh thành công! AccessToken mới:", refreshedTokens.accessToken.slice(0, 20) + "...");
    console.log("   Hết hạn lúc:", new Date(refreshedTokens.accessTokenExpires).toLocaleTimeString("vi-VN"));

    // ── Gộp token cũ với các field mới, xoá error nếu có ──
    return {
      ...token,
      accessToken:        refreshedTokens.accessToken,
      accessTokenExpires: refreshedTokens.accessTokenExpires,
      refreshToken:       refreshedTokens.refreshToken,
      error:              undefined, // Xoá lỗi cũ nếu refresh thành công
    };
  } catch (error) {
    console.error("❌ [NextAuth] Lỗi khi refresh token:", error);
    return { ...token, error: "RefreshTokenError" };
  }
}

// ─────────────────────────────────────────────────────────────
// BƯỚC 3: Cấu hình NextAuth chính
// ─────────────────────────────────────────────────────────────
export const authOptions = {
  providers: [
    // ── CredentialsProvider: Dùng username/password tự quản lý ──
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },

      // authorize() được gọi khi user submit form đăng nhập
      async authorize(credentials) {
        const user = await mockLoginAPI(
          credentials?.username,
          credentials?.password
        );

        // Nếu đăng nhập thành công, trả về object user
        // NextAuth sẽ dùng object này để gọi jwt() callback bên dưới
        if (user) return user;

        // Trả về null = đăng nhập thất bại → NextAuth báo lỗi
        return null;
      },
    }),
  ],

  // ────────────────────────────────────────────────────────
  // CALLBACKS — Đây là nơi can thiệp vào luồng xử lý token
  // ────────────────────────────────────────────────────────
  callbacks: {
    // ╔══════════════════════════════════════════════════════╗
    // ║              JWT CALLBACK                           ║
    // ║  Chạy MỖI KHI: đăng nhập, truy cập trang, gọi      ║
    // ║  getSession(), useSession()                         ║
    // ╚══════════════════════════════════════════════════════╝
    async jwt({ token, user }) {
      // ── TRƯỜNG HỢP 1: Lần đầu đăng nhập (user object có giá trị) ──
      // `user` chỉ có giá trị ngay sau khi authorize() trả về thành công.
      if (user) {
        console.log("🔑 [NextAuth] Đăng nhập mới, lưu token vào JWT...");
        // Sao chép toàn bộ thông tin từ user (do mockLoginAPI trả về)
        // vào JWT token payload (lưu trên server, mã hoá bằng NEXTAUTH_SECRET)
        return {
          ...token,
          name:               user.name,
          username:           user.username,
          role:               user.role,
          accessToken:        user.accessToken,
          refreshToken:       user.refreshToken,
          accessTokenExpires: user.accessTokenExpires,
          refreshTokenExpires: user.refreshTokenExpires,
        };
      }

      // ── TRƯỜNG HỢP 2: AccessToken CÒN HẠN ──
      // Date.now() chưa vượt quá accessTokenExpires
      // → Trả về token hiện tại, không làm gì thêm
      if (Date.now() < token.accessTokenExpires) {
        return token;
      }

      // ── TRƯỜNG HỢP 3: AccessToken ĐÃ HẾT HẠN ──
      // Tự động gọi refreshAccessToken() để lấy token mới
      // → Người dùng KHÔNG hay biết, trải nghiệm liền mạch
      console.log("⏰ [NextAuth] AccessToken hết hạn lúc:", new Date(token.accessTokenExpires).toLocaleTimeString("vi-VN"));
      return await refreshAccessToken(token);
    },

    // ╔══════════════════════════════════════════════════════╗
    // ║              SESSION CALLBACK                       ║
    // ║  Chạy sau jwt(). Quyết định những gì được gửi       ║
    // ║  xuống CLIENT qua useSession() / getSession()       ║
    // ╚══════════════════════════════════════════════════════╝
    async session({ session, token }) {
      // Đẩy các field cần thiết từ JWT token lên session object
      // Client (browser) chỉ nhìn thấy những gì được khai báo ở đây
      session.user.username           = token.username;
      session.user.role               = token.role;
      session.accessToken             = token.accessToken;
      session.accessTokenExpires      = token.accessTokenExpires;
      // Truyền lỗi lên client để có thể xử lý (ví dụ: force logout)
      session.error                   = token.error;
      return session;
    },
  },

  // ────────────────────────────────────────────────────────
  // TUỲ CHỈNH PAGES
  // ────────────────────────────────────────────────────────
  pages: {
    signIn: "/login",   // Redirect tới /login thay vì /api/auth/signin mặc định
    error:  "/login",   // Redirect về /login khi có lỗi xác thực
  },

  // Dùng JWT strategy (token lưu trong cookie HttpOnly, không cần DB session)
  session: {
    strategy: "jwt",
    // Session hết hạn sau 1 ngày (cùng với refreshToken)
    maxAge: 24 * 60 * 60,
  },

  // NEXTAUTH_SECRET dùng để ký và giải mã JWT
  // Đặt trong file .env.local: NEXTAUTH_SECRET=your-secret-key-here
  secret: process.env.NEXTAUTH_SECRET,

  debug: process.env.NODE_ENV === "development",
};

export default NextAuth(authOptions);
