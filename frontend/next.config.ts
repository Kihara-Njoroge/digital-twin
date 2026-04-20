import type { NextConfig } from "next";

/** Static HTML/CSS/JS in `out/` for S3 + CloudFront deployment. */
const nextConfig: NextConfig = {
  output: "export",
};

export default nextConfig;
