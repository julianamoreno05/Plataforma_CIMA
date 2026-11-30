import { execSync } from "node:child_process";
import path from "node:path";
import type { NextConfig } from "next";

function resolveCommitSha(): string {
  if (process.env.NEXT_PUBLIC_COMMIT_SHA?.trim()) {
    return process.env.NEXT_PUBLIC_COMMIT_SHA.trim();
  }
  try {
    return execSync("git rev-parse --short HEAD", {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "dev";
  }
}

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.resolve(process.cwd()),
  env: {
    NEXT_PUBLIC_COMMIT_SHA: resolveCommitSha(),
  },
  webpack: (config) => {
    config.module.rules.push({
      test: /\.geojson$/,
      type: "json",
    });
    return config;
  },
};

export default nextConfig;
