const path = require('path');
const { PrismaPlugin } = require('@prisma/nextjs-monorepo-workaround-plugin');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Copies the Prisma query engine (including the custom-output game client)
  // next to the server bundle so Vercel/Lambda can find it at runtime. This is
  // the canonical fix for "could not locate the Query Engine" in a monorepo.
  webpack: (config, { isServer }) => {
    if (isServer) config.plugins = [...config.plugins, new PrismaPlugin()];
    return config;
  },
  transpilePackages: [
    '@donkey-ideas/database',
    '@donkey-ideas/game-database',
    '@donkey-ideas/ui',
    '@donkey-ideas/auth',
    '@donkey-ideas/config',
    '@donkey-ideas/financial-engine',
  ],
  experimental: {
    // The game Prisma client generates to a custom output dir
    // (packages/game-database/generated/client). In a monorepo, Next's file
    // tracer defaults its root to the app dir, so it never follows a sibling
    // package and the rhel-openssl query engine was left out of the serverless
    // functions. Point the tracing root at the monorepo root AND force-include
    // the generated client (both path forms) for the game-API routes.
    outputFileTracingRoot: path.join(__dirname, '../..'),
    outputFileTracingIncludes: {
      '/api/games/marble-racing/**': [
        'packages/game-database/generated/client/**/*',
        '../../packages/game-database/generated/client/**/*',
      ],
    },
  },
  eslint: {
    // Warning: This allows production builds to successfully complete even if
    // your project has ESLint errors.
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  // Increase body size limit for image uploads (50MB)
  api: {
    bodyParser: {
      sizeLimit: '50mb',
    },
  },
  // Retired legacy consulting pages -> new-brand destinations. Edge-level 308s
  // (with a proper Location header) so search engines pass equity correctly.
  // The /ventures rule is exact; /ventures/:slug detail pages are unaffected.
  async redirects() {
    return [
      { source: '/services', destination: '/fractional-cfo', permanent: true },
      { source: '/process', destination: '/#manual', permanent: true },
      { source: '/contact', destination: '/#contact', permanent: true },
      { source: '/ventures', destination: '/#ledger', permanent: true },
    ];
  },
  // Game sites on their own subdomain, Supercell style (boombeach.supercell.com): boombattalion.donkeyideas.com serves
  // the same pages as donkeyideas.com/games/boom-battalion (both keep working, so the App Store links never break).
  // Needs the domain added to this Vercel project (Settings > Domains).
  async rewrites() {
    const host = [{ type: 'host', value: 'boombattalion.donkeyideas.com' }];
    return {
      beforeFiles: [
        // Underworld Kings on its own subdomain too (17 Dec): underworldkings.donkeyideas.com
        { source: '/', has: [{ type: 'host', value: 'underworldkings.donkeyideas.com' }], destination: '/games/underworld-kings' },
        { source: '/privacy', has: [{ type: 'host', value: 'underworldkings.donkeyideas.com' }], destination: '/games/underworld-kings/privacy' },
        { source: '/support', has: [{ type: 'host', value: 'underworldkings.donkeyideas.com' }], destination: '/games/underworld-kings/support' },
        { source: '/terms', has: [{ type: 'host', value: 'underworldkings.donkeyideas.com' }], destination: '/games/underworld-kings/terms' },
        { source: '/', has: host, destination: '/games/boom-battalion' },
        { source: '/privacy', has: host, destination: '/games/boom-battalion/privacy' },
        { source: '/support', has: host, destination: '/games/boom-battalion/support' },
        { source: '/terms', has: host, destination: '/games/boom-battalion/terms' },
        { source: '/delete-data', has: host, destination: '/games/boom-battalion/delete-data' },
      ],
    };
  },
  // Allow external images from any domain
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60,
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },
};

module.exports = nextConfig;


