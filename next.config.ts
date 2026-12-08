import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    const noStore = [{ key: "Cache-Control", value: "private, no-store" }];
    return [
      { source: "/dashboard/:path*", headers: noStore },
      { source: "/api/:path*", headers: noStore },
      { source: "/recuperar-senha/:path*", headers: [
        ...noStore,
        { key: "Referrer-Policy", value: "no-referrer" },
      ] },
    ];
  },
};

export default config;
