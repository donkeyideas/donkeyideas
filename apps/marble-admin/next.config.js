/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    '@donkey-ideas/database',
    '@donkey-ideas/game-database',
    '@donkey-ideas/auth',
  ],
  experimental: {
    // The game Prisma client generates to a custom output dir Next's file tracer
    // doesn't follow, so the rhel-openssl query-engine binary wasn't bundled.
    // This whole app is game-facing, so include the generated client everywhere.
    outputFileTracingIncludes: {
      '**/*': ['../../packages/game-database/generated/client/**/*'],
    },
  },
};

module.exports = nextConfig;
