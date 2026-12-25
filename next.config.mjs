/** @type {import('next').NextConfig} */

const isDevelopment = process.env.NODE_ENV === "development";

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-src 'none'",
  ...(isDevelopment ? [] : ["upgrade-insecure-requests"])
].join("; ");

const securityHeaders = [
  ...(process.env.VERCEL_ENV === "preview" ? [{key:"X-Robots-Tag",value:"noindex, nofollow"}] : []),
  {key:"Cross-Origin-Resource-Policy",value:"same-origin"},
  {
    key: "X-Content-Type-Options",
    value: "nosniff"
  },
  {
    key: "X-Frame-Options",
    value: "DENY"
  },
  {
    key: "X-XSS-Protection",
    value: "0"
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin"
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=(), payment=(), usb=()"
  },
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy
  }
];

const nextConfig = {
  // Keep canonical and og:url in the initial head. Metadata uses local data only.
  htmlLimitedBots: /.*/,
  typedRoutes: true,
  productionBrowserSourceMaps: false,
  poweredByHeader: false,
  async redirects() {
    return ["/atlas-v2", "/atlas-v2/prototype"].map(source => ({
      source, destination: "/", permanent: false,
    }));
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders
      }
    ];
  }
};

export default nextConfig;
