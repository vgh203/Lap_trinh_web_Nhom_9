// ============================================================
// pages/index.js
// ============================================================
// Trang chính (Dashboard). Xử lý 3 trường hợp:
//   1. Chưa đăng nhập        → redirect về /login (server-side)
//   2. ROLE_STUDENT           → hiển thị "Bị Từ Chối Truy Cập"
//   3. ROLE_ADVISOR           → hiển thị Dashboard đầy đủ
// ============================================================

import { useState, useEffect, useCallback } from "react";
import { getSession, signOut, useSession } from "next-auth/react";
import Head from "next/head";

// ─────────────────────────────────────────────────────────────
// COMPONENT PHỤ: AccessDenied
// ─────────────────────────────────────────────────────────────
function AccessDenied({ session }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-red-400 to-red-700 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 text-center">
        <div className="text-6xl mb-4">❌</div>
        <h1 className="text-2xl font-bold text-red-600 mb-2">
          Bị Từ Chối Truy Cập
        </h1>
        <p className="text-gray-600 mb-4">
          Bạn không có quyền truy cập trang này.
          <br />
          <strong>Chỉ Cố Vấn (ROLE_ADVISOR)</strong> mới được phép.
        </p>
        <div className="inline-block bg-red-100 text-red-700 font-mono text-sm font-bold rounded-full px-4 py-2 mb-6">
          Role của bạn: {session?.user?.role}
        </div>
        <div className="text-sm text-gray-500 mb-6">
          Đăng nhập bằng: <span className="font-mono bg-gray-100 px-2 py-1 rounded">advisor / 123456</span>
        </div>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg transition"
        >
          Đăng Xuất
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// COMPONENT PHỤ: TokenCountdown
// Đếm ngược thời gian còn lại của accessToken.
// Dùng accessTokenExpires (timestamp ms) từ session.
// ─────────────────────────────────────────────────────────────
function TokenCountdown({ expiresAt }) {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    const computeSeconds = () => {
      const diff = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      setSecondsLeft(diff);
    };

    computeSeconds(); // Tính ngay lập tức khi mount hoặc expiresAt thay đổi
    const interval = setInterval(computeSeconds, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]); // Re-run khi session được refresh và expiresAt thay đổi

  // Màu sắc thay đổi theo mức độ khẩn cấp
  const color =
    secondsLeft > 30
      ? "text-green-600 bg-green-50 border-green-200"
      : secondsLeft > 10
      ? "text-yellow-600 bg-yellow-50 border-yellow-200"
      : "text-red-600 bg-red-50 border-red-200 animate-pulse";

  return (
    <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border font-mono text-lg font-bold ${color}`}>
      <span>⏱️</span>
      <span>{secondsLeft}s</span>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// COMPONENT CHÍNH: AdvisorDashboard
// ─────────────────────────────────────────────────────────────
function AdvisorDashboard({ session: initialSession }) {
  // useSession() để lấy session mới nhất từ client
  // (sau khi NextAuth tự động refresh token, session sẽ được cập nhật)
  const { data: session, update } = useSession();

  // Dùng session mới nhất từ useSession (có thể khác initialSession)
  const currentSession = session ?? initialSession;

  const [classes, setClasses] = useState(null);
  const [isFetching, setIsFetching] = useState(false);
  const [apiError, setApiError] = useState("");
  const [lastFetchedAt, setLastFetchedAt] = useState(null);

  // ── Kiểm tra nếu session có lỗi (vd: refreshToken hết hạn) ──
  useEffect(() => {
    if (currentSession?.error === "RefreshTokenExpired") {
      alert("Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.");
      signOut({ callbackUrl: "/login" });
    }
  }, [currentSession?.error]);

  // ──────────────────────────────────────────────────────────
  // Hàm giả lập gọi API backend bảo mật
  //
  // Trong thực tế:
  //   fetch("https://your-api.com/api/classes", {
  //     headers: { "Authorization": `Bearer ${accessToken}` }
  //   })
  //
  // QUAN TRỌNG: Trước khi gọi API, ta dùng update() để ép
  // NextAuth chạy lại jwt() callback → nếu token đã hết hạn,
  // NextAuth sẽ tự động refresh trước khi ta lấy accessToken.
  // ──────────────────────────────────────────────────────────
  const fetchClasses = useCallback(async () => {
    setIsFetching(true);
    setApiError("");
    setClasses(null);

    try {
      // ── Bước quan trọng: Force NextAuth cập nhật session ──
      // update() kích hoạt lại jwt() callback trên server.
      // Nếu accessToken đã hết hạn, refreshAccessToken() sẽ được gọi.
      // Sau đó session client nhận được accessToken mới.
      const updatedSession = await update();
      const tokenToUse = updatedSession?.accessToken ?? currentSession?.accessToken;

      if (!tokenToUse) {
        throw new Error("Không tìm thấy access token.");
      }

      // Giả lập độ trễ API call ~600ms
      await new Promise((resolve) => setTimeout(resolve, 600));

      // Giả lập response từ backend /api/classes
      const mockClasses = {
        success: true,
        classes: [
          { id: 1, name: "Lớp A1 - Công nghệ Thông tin",   students: 30, advisor: "Trần Thị Advisor" },
          { id: 2, name: "Lớp A2 - Kỹ thuật Phần mềm",    students: 28, advisor: "Trần Thị Advisor" },
          { id: 3, name: "Lớp A3 - An toàn Thông tin",     students: 32, advisor: "Trần Thị Advisor" },
          { id: 4, name: "Lớp B1 - Hệ thống Thông tin",    students: 25, advisor: "Trần Thị Advisor" },
        ],
        accessToken:  tokenToUse.slice(0, 25) + "...",
        expiresAt:    new Date(updatedSession?.accessTokenExpires ?? currentSession?.accessTokenExpires).toLocaleTimeString("vi-VN"),
        timestamp:    new Date().toLocaleTimeString("vi-VN"),
        tokenRefreshed: updatedSession?.accessToken !== currentSession?.accessToken,
      };

      setClasses(mockClasses);
      setLastFetchedAt(new Date().toLocaleTimeString("vi-VN"));
    } catch (err) {
      setApiError(`Lỗi: ${err.message}`);
    } finally {
      setIsFetching(false);
    }
  }, [currentSession, update]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-500 via-purple-500 to-purple-700 p-4">
      <Head>
        <title>Dashboard Cố Vấn | NextAuth Demo</title>
      </Head>

      <div className="max-w-4xl mx-auto">

        {/* ── Tiêu đề trang ── */}
        <div className="text-center text-white mb-6">
          <h1 className="text-3xl font-bold">📊 Dashboard Cố Vấn</h1>
          <p className="text-purple-200 text-sm mt-1">NextAuth Token Refresh Demo</p>
        </div>

        {/* ── Thẻ thông tin người dùng ── */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
          <h2 className="text-lg font-bold text-gray-700 mb-4 flex items-center gap-2">
            <span>👤</span> Thông Tin Phiên Làm Việc
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <InfoRow icon="👤" label="Người dùng"  value={currentSession?.user?.name} />
            <InfoRow icon="🔑" label="Role"
              value={<span className="bg-green-100 text-green-700 font-mono text-sm font-bold rounded-full px-3 py-1">{currentSession?.user?.role}</span>}
            />
            <InfoRow icon="🎫" label="Access Token"
              value={
                <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded break-all">
                  {currentSession?.accessToken?.slice(0, 30)}...
                </span>
              }
            />
            <InfoRow icon="⏱️" label="Hết hạn sau"
              value={<TokenCountdown expiresAt={currentSession?.accessTokenExpires} />}
            />
          </div>

          {/* Cảnh báo nếu có lỗi token */}
          {currentSession?.error && (
            <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm flex items-center gap-2">
              <span>⚠️</span>
              <span>Lỗi token: <strong>{currentSession.error}</strong> — vui lòng đăng nhập lại.</span>
            </div>
          )}
        </div>

        {/* ── Khu vực Kiểm Tra Token Refresh ── */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
          <h2 className="text-lg font-bold text-gray-700 mb-4 flex items-center gap-2">
            <span>🔄</span> Kiểm Tra Token Refresh
          </h2>

          {/* Hướng dẫn demo */}
          <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 mb-5">
            <p className="text-indigo-800 font-semibold text-sm mb-2">📌 Hướng dẫn demo:</p>
            <ol className="text-sm text-indigo-700 space-y-1 list-decimal list-inside">
              <li>Bấm <strong>"Lấy danh sách lớp"</strong> → Thành công (token còn hạn)</li>
              <li>Chờ bộ đếm về <strong>0s</strong> (khoảng 60 giây)</li>
              <li>Bấm lại nút → NextAuth <strong>tự động refresh token</strong> ngầm</li>
              <li>Mở <strong>F12 → Console</strong> để thấy log: <code className="bg-indigo-100 px-1 rounded">🔄 Token hết hạn, đang refresh...</code></li>
            </ol>
          </div>

          {/* Nút hành động */}
          <div className="flex gap-3 flex-wrap">
            <button
              onClick={fetchClasses}
              disabled={isFetching}
              className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold rounded-lg transition"
            >
              {isFetching ? (
                <>
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                  </svg>
                  Đang gọi API...
                </>
              ) : (
                <>📋 Lấy danh sách lớp</>
              )}
            </button>

            <button
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="px-6 py-3 bg-red-100 hover:bg-red-200 text-red-700 font-semibold rounded-lg transition"
            >
              🚪 Đăng Xuất
            </button>
          </div>

          {/* Thông báo lỗi API */}
          {apiError && (
            <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm">
              ❌ {apiError}
            </div>
          )}

          {/* Kết quả trả về */}
          {classes && (
            <div className="mt-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-gray-700">📚 Kết Quả Trả Về:</h3>
                <div className="flex items-center gap-2">
                  {classes.tokenRefreshed && (
                    <span className="text-xs bg-green-100 text-green-700 rounded-full px-3 py-1 font-semibold">
                      🔄 Token đã được refresh!
                    </span>
                  )}
                  <span className="text-xs text-gray-400">Lúc: {lastFetchedAt}</span>
                </div>
              </div>

              {/* Bảng danh sách lớp */}
              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left px-4 py-3 font-semibold text-gray-600">ID</th>
                      <th className="text-left px-4 py-3 font-semibold text-gray-600">Tên lớp</th>
                      <th className="text-left px-4 py-3 font-semibold text-gray-600">Sĩ số</th>
                      <th className="text-left px-4 py-3 font-semibold text-gray-600">Cố vấn</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classes.classes.map((cls, i) => (
                      <tr key={cls.id} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                        <td className="px-4 py-3 font-mono text-indigo-600 font-bold">#{cls.id}</td>
                        <td className="px-4 py-3 text-gray-800">{cls.name}</td>
                        <td className="px-4 py-3 text-gray-600">{cls.students} sinh viên</td>
                        <td className="px-4 py-3 text-gray-600">{cls.advisor}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Metadata response */}
              <div className="mt-3 bg-gray-900 rounded-lg p-4 font-mono text-xs text-green-400 overflow-auto">
                <div className="text-gray-500 mb-2">// Response metadata</div>
                <pre>{JSON.stringify({
                  accessToken: classes.accessToken,
                  expiresAt:   classes.expiresAt,
                  timestamp:   classes.timestamp,
                  tokenRefreshed: classes.tokenRefreshed,
                }, null, 2)}</pre>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

// ── Helper component ──
function InfoRow({ icon, label, value }) {
  return (
    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
      <span className="text-xl">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-gray-400 font-medium">{label}</p>
        <div className="text-gray-800 font-medium text-sm mt-0.5 truncate">{value}</div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// COMPONENT GỐC: Index Page
// Phân quyền tại đây.
// ─────────────────────────────────────────────────────────────
export default function IndexPage({ session }) {
  // ROLE_STUDENT → hiển thị trang từ chối
  if (session?.user?.role === "ROLE_STUDENT") {
    return <AccessDenied session={session} />;
  }

  // ROLE_ADVISOR → Dashboard
  return <AdvisorDashboard session={session} />;
}

// ─────────────────────────────────────────────────────────────
// getServerSideProps: Chạy trên SERVER trước khi render.
//
// Đây là nơi kiểm tra session lần đầu:
//   - Chưa đăng nhập → redirect về /login (HTTP 302)
//   - Đã đăng nhập   → truyền session xuống component dưới dạng props
//
// Lý do dùng getServerSideProps thay vì middleware hoặc
// useSession() phía client: tránh flash nội dung không được phép.
// ─────────────────────────────────────────────────────────────
export async function getServerSideProps(context) {
  // getSession() đọc cookie phiên từ request header,
  // giải mã JWT, chạy jwt() & session() callback → trả về session object.
  const session = await getSession(context);

  // Chưa đăng nhập → redirect về trang login
  if (!session) {
    return {
      redirect: {
        destination: "/login",
        permanent: false,
      },
    };
  }

  // Đã đăng nhập → truyền session cho component
  return {
    props: { session },
  };
}
