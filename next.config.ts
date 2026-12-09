import type { NextConfig } from "next";

// Cabeçalhos de segurança aplicados a todas as rotas.
// CSP ainda não foi adicionada: exige liberar o domínio do Supabase e o script inline
// do service worker; fica como próximo passo (ver docs/07-seguranca-privacidade).
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
