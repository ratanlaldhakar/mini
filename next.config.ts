import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "10.200.34.8",
    "10.200.34.8:3000",
    "localhost",
    "localhost:3000",
    "all-berries-drive.loca.lt",
    "*.loca.lt"
  ],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "ocvqrhcmvsjqiehpklcb.supabase.co",
        pathname: "/storage/v1/object/sign/**",
      },
      {
        protocol: "https",
        hostname: "ocvqrhcmvsjqiehpklcb.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "ocvqrhcmvsjqiehpklcb.supabase.co",
        pathname: "/storage/v1/render/image/sign/**",
      },
    ],
  },
};

export default nextConfig;
