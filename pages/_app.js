// ============================================================
// pages/_app.js
// ============================================================
// Root component của toàn bộ ứng dụng Next.js.
// SessionProvider bọc toàn bộ app để mọi component con đều
// có thể gọi useSession() mà không cần prop drilling.
// ============================================================

import { SessionProvider } from "next-auth/react";
import "../styles/globals.css";

export default function App({ Component, pageProps }) {
  // pageProps.session được truyền vào từ getServerSideProps hoặc
  // getStaticProps của từng trang — giúp tránh "flash" khi hydrate.
  // Nếu không truyền, SessionProvider vẫn tự fetch session qua
  // /api/auth/session, nhưng sẽ có khoảng khắc "loading".
  return (
    <SessionProvider session={pageProps.session}>
      <Component {...pageProps} />
    </SessionProvider>
  );
}
