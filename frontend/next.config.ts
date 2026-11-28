import type { NextConfig } from "next";

// Django builds absolute media URLs from the host it was called on — i.e. the
// host in API_BASE_URL (the same default as src/lib/config.ts) — so that is
// the one remote image origin to allow. Note this file is evaluated at build
// time: a production image must be built with the API_BASE_URL it will run
// against (see Dockerfile) for uploaded images to render.
const api = new URL(process.env.API_BASE_URL || "http://127.0.0.1:8000/api/v1");
const apiProtocol = api.protocol === "https:" ? "https" : "http";
// A dev machine (or a Docker network) reaches Django on a private address,
// which the image optimizer refuses to fetch from unless told otherwise.
const isLocalApi = /^(localhost|127\.0\.0\.1|host\.docker\.internal)$/.test(api.hostname);

const nextConfig: NextConfig = {
  // Lets the Docker image (see Dockerfile / .github/workflows/cd.yml) ship only
  // the traced production dependencies instead of the full node_modules tree.
  output: "standalone",
  // nepali-calendar-panchang reads its compressed year files (node_modules/.../data/*.br)
  // with fs at runtime, which the standalone file tracer cannot see on its own.
  outputFileTracingIncludes: {
    "/web-api/today": ["./node_modules/nepali-calendar-panchang/data/**/*"],
    "/calendar": ["./node_modules/nepali-calendar-panchang/data/**/*"],
  },
  experimental: {
    serverActions: {
      // Article photos (cover + up to 20 more) and ad banners are uploaded
      // through Server Actions (features/news, features/ads); the default cap
      // is 1MB. Keep nginx's client_max_body_size (backend/nginx) in step.
      bodySizeLimit: "50mb",
    },
  },
  images: {
    // Django serves uploaded covers/thumbnails/avatars from MEDIA_URL in dev,
    // and from S3/MinIO + CDN in production (see backend ARCHITECTURE.md §4).
    remotePatterns: [
      { protocol: apiProtocol, hostname: api.hostname, port: api.port, pathname: "/media/**" },
      { protocol: "http", hostname: "127.0.0.1", port: "8000", pathname: "/media/**" },
      { protocol: "http", hostname: "localhost", port: "8000", pathname: "/media/**" },
    ],
    dangerouslyAllowLocalIP: isLocalApi,
  },
};

export default nextConfig;
