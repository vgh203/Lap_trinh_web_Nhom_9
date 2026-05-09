// ============================================================
// pages/login.js
// ============================================================
// Trang đăng nhập. Nếu đã đăng nhập rồi thì redirect về /.
// Sử dụng signIn() của NextAuth — tự động gọi authorize()
// trong CredentialsProvider và xử lý JWT callback.
// ============================================================

import { useState } from "react";
import { signIn, getSession } from "next-auth/react";
import { useRouter } from "next/router";
import Head from "next/head";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  // ── Xử lý submit form đăng nhập ──
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    // signIn("credentials") gọi tới authorize() trong [...nextauth].js
    // redirect: false → ta tự xử lý redirect, không để NextAuth tự redirect
    const result = await signIn("credentials", {
      username,
      password,
      redirect: false,
    });

    setIsLoading(false);

    if (result?.error) {
      // Lỗi từ NextAuth (authorize() trả về null)
      setError("Tên đăng nhập hoặc mật khẩu không đúng.");
      return;
    }

    if (result?.ok) {
      // Đăng nhập thành công → về trang chủ
      router.push("/");
    }
  };

  // ── Điền nhanh thông tin demo ──
  const fillDemo = (type) => {
    if (type === "student") {
      setUsername("student");
      setPassword("123456");
    } else {
      setUsername("advisor");
      setPassword("123456");
    }
    setError("");
  };

  return (
    <>
      <Head>
        <title>Đăng Nhập | NextAuth Demo</title>
      </Head>

      <div className="min-h-screen bg-gradient-to-br from-indigo-500 via-purple-500 to-purple-700 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">

          {/* ── Header ── */}
          <div className="text-center mb-8">
            <div className="text-5xl mb-4">🔐</div>
            <h1 className="text-2xl font-bold text-gray-800">Đăng Nhập</h1>
            <p className="text-gray-500 text-sm mt-1">
              NextAuth Token Refresh Demo
            </p>
          </div>

          {/* ── Form ── */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tên đăng nhập
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="student hoặc advisor"
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Mật khẩu
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent transition"
              />
            </div>

            {/* ── Thông báo lỗi ── */}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm flex items-center gap-2">
                <span>❌</span> {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold rounded-lg transition duration-200 flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                  </svg>
                  Đang đăng nhập...
                </>
              ) : (
                "Đăng Nhập"
              )}
            </button>
          </form>

          {/* ── Demo credentials ── */}
          <div className="mt-6 border-t pt-5">
            <p className="text-xs text-gray-500 text-center mb-3 font-medium uppercase tracking-wide">
              Tài khoản demo — bấm để điền nhanh
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => fillDemo("student")}
                className="text-left p-3 rounded-lg border-2 border-gray-200 hover:border-blue-400 hover:bg-blue-50 transition group"
              >
                <div className="text-xs text-gray-400 mb-1">Sinh viên</div>
                <div className="font-mono text-sm font-bold text-gray-700 group-hover:text-blue-700">
                  student / 123456
                </div>
                <span className="inline-block mt-1 text-xs bg-blue-100 text-blue-700 rounded px-1.5 py-0.5">
                  ROLE_STUDENT
                </span>
              </button>

              <button
                onClick={() => fillDemo("advisor")}
                className="text-left p-3 rounded-lg border-2 border-gray-200 hover:border-green-400 hover:bg-green-50 transition group"
              >
                <div className="text-xs text-gray-400 mb-1">Cố vấn</div>
                <div className="font-mono text-sm font-bold text-gray-700 group-hover:text-green-700">
                  advisor / 123456
                </div>
                <span className="inline-block mt-1 text-xs bg-green-100 text-green-700 rounded px-1.5 py-0.5">
                  ROLE_ADVISOR
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// getServerSideProps: Kiểm tra session phía server.
// Nếu đã đăng nhập rồi → redirect về / ngay lập tức,
// không render trang login (tránh flash content).
// ─────────────────────────────────────────────────────────────
export async function getServerSideProps(context) {
  const session = await getSession(context);

  if (session) {
    return {
      redirect: { destination: "/", permanent: false },
    };
  }

  return { props: {} };
}
