const path = require('path');
const { PrismaPlugin } = require('@prisma/nextjs-monorepo-workaround-plugin');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Copies the Prisma query engine (incl. custom-output game client) next to the
  // server bundle so Vercel/Lambda finds it at runtime (engine-not-found fix).
  webpack: (config, { isServer }) => {
    if (isServer) config.plugins = [...config.plugins, new PrismaPlugin()];
    return config;
  },
  transpilePackages: [
    '@donkey-ideas/database',
    '@donkey-ideas/game-database',
    '@donkey-ideas/auth',
  ],
  experimental: {
    // The game Prisma client generates to a custom output dir Next's file tracer
    // doesn't follow in a monorepo (its root defaults to the app dir). Point the
    // tracing root at the monorepo root and include the generated client (with
    // the rhel-openssl query engine) in every function — this app is all game.
    outputFileTracingRoot: path.join(__dirname, '../..'),
    outputFileTracingIncludes: {
      '**/*': [
        'packages/game-database/generated/client/**/*',
        '../../packages/game-database/generated/client/**/*',
      ],
    },
  },
};

module.exports = nextConfig;
