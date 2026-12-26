import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: [
    "10.200.34.8",
    "10.200.34.8:3000",
    "localhost",
    "localhost:3000",
    "all-berries-drive.loca.lt",
    "*.loca.lt"
  ]
};

export default nextConfig;
