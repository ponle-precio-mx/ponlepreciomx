/** @type {import('next').NextConfig} */
const API_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.r2.dev" },
      { protocol: "https", hostname: "**.cloudflare.com" },
    ],
  },
  // Proxy all /api/* calls to the Express backend — no fetch URL changes needed in the app
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_URL}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
