import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.dirname(fileURLToPath(import.meta.url));
const legacyEnvPath = path.join(root, '.env-local');
if (fs.existsSync(legacyEnvPath)) {
  for (const line of fs.readFileSync(legacyEnvPath, 'utf8').split(/\r?\n/)) {
    const separator = line.indexOf('=');
    if (separator < 1) continue;
    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (key && !process.env[key]) process.env[key] = value;
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.NODE_ENV === 'development' ? '.next-dev' : '.next',
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@': root,
    };
    config.module.rules.push({
      test: /\.(woff|woff2|ttf|otf)$/,
      type: 'asset/resource',
      generator: {
        filename: 'static/fonts/[name][ext]',
      },
    });
    return config;
  },
};

export default nextConfig;
