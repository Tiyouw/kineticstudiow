import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // share cards read the Anton font and public/assets from disk
  outputFileTracingIncludes: { "/[lang]/**/opengraph-image": ["./src/assets/fonts/**", "./public/assets/**"] },
  // the Sanity Studio is gone: its address leads to the admin that replaces it
  async redirects() {
    return [{ source: "/studio/:path*", destination: "/admin", permanent: false }, { source: "/studio", destination: "/admin", permanent: false }];
  },
  // never index the admin, even if a link to it leaks
  async headers() {
    return [{ source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }, { source: "/admin", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default nextConfig;
