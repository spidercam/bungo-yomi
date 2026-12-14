import type { NextConfig } from "next";

// GitHub Pages serves this repo at /seisho-study. Local dev and a root custom
// domain leave the path empty. The Pages workflow sets the value from the
// site's configured base path.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  ...(basePath ? { basePath } : {}),
};

export default nextConfig;
