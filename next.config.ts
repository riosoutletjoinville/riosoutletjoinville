// next.config.ts
import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  images: {
    unoptimized: false,
    localPatterns: [
      {
        pathname: "/api/image-proxy",
      },
      {
        pathname: "/banners/**",
        search: "",
      },
      {
        pathname: "/logomarca/**",
        search: "",
      },
      {
        pathname: "/logomarca.jpg",
        search: "",
      },
      {
        pathname: "/logomarca.png",
        search: "",
      },
      {
        pathname: "/logo-ajs.png",
        search: "",
      },
      {
        pathname: "/images/pagamentos/**",
        search: "",
      },
    ],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "oithqkjlvdgwlaumcibf.supabase.co",
        port: "",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "http2.mlstatic.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "http",
        hostname: "http2.mlstatic.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "www.facebook.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "connect.facebook.net",
        port: "",
        pathname: "/**",
      },
    ],
  },
  trailingSlash: false,
  env: {
    NEXT_PUBLIC_MERCADO_LIVRE_APP_ID: process.env.MERCADO_LIVRE_APP_ID,
    NEXT_PUBLIC_MERCADO_LIVRE_REDIRECT_URI:
      process.env.MERCADO_LIVRE_REDIRECT_URI,
    NEXT_PUBLIC_NFE_AMBIENTE: process.env.NFE_AMBIENTE || "homologacao",
  },
  outputFileTracingRoot: path.join(__dirname, "./"),
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals.push({
        https: "https",
        crypto: "crypto",
        fs: "fs",
        http: "http",
        stream: "stream",
        buffer: "buffer",
        "node-forge": "node-forge",
        "fast-xml-parser": "fast-xml-parser",
      });
    }

    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        https: false,
        crypto: false,
        stream: false,
        buffer: false,
      };
    }

    return config;
  },
  async headers() {
    return [
      // headers de cache como itens SEPARADOS no array
      {
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/static/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
      {
        source: "/:all*(svg|jpg|png|webp|ico)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
};

export default nextConfig;
