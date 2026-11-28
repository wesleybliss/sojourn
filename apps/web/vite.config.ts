import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import dotenv from 'dotenv'
import { nitro } from 'nitro/vite'
import { defineConfig, loadEnv } from 'vite'

const rootDir = fileURLToPath(new URL('.', import.meta.url))
const repoRoot = fileURLToPath(new URL('../..', import.meta.url))
const serverDir = path.resolve(repoRoot, 'server')

dotenv.config({ path: path.join(repoRoot, '.env') })
dotenv.config()

const TAILSCALE_HOST = process.env.TAILSCALE_HOST || 'geekom-a7.ide-cherimoya.ts.net'
const TAILSCALE_SHORT_HOST = TAILSCALE_HOST.split('.')[0]!

const readCert = (name: string) =>
    fs.readFileSync(path.join(os.homedir(), 'localhost/_certs', name))

const httpsConfig = process.env.USE_LOCAL_HTTPS === 'true'
    ? {
        https: {
            cert: readCert(`${TAILSCALE_HOST}.crt`),
            key: readCert(`${TAILSCALE_HOST}.key`),
        },
    }
    : {}

const publicEnvKeys = [
    'VITE_DEBUG_ENABLED',
    'VITE_FIREBASE_API_KEY',
    'VITE_FIREBASE_APP_ID',
    'VITE_FIREBASE_AUTH_DOMAIN',
    'VITE_FIREBASE_MESSAGING_SENDER_ID',
    'VITE_FIREBASE_PROJECT_ID',
    'VITE_FIREBASE_STORAGE_BUCKET',
    'VITE_GEOAPIFY_KEY',
    'VITE_MAP_TILER_KEY',
] as const

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, repoRoot, '')
    const define = {
        'process.env.NODE_ENV': JSON.stringify(mode),
    } as Record<string, string>
    
    for (const key of publicEnvKeys)
        define[`process.env.${key}`] = JSON.stringify(env[key] ?? '')
    
    return {
        envDir: repoRoot,
        plugins: [
            react(),
            tailwindcss({
            /*content: [
                './src/!**!/!*.{html,js,ts,jsx,tsx}',
                '../../packages/shared/src/!**!/!*.{html,js,ts,jsx,tsx}',
            ],*/
            }),
            nitro(),
        ],
        nitro: {
            serverDir,
            // Pin the SPA template to the source index.html. Without this, Nitro
            // auto-detects ./index.html and can pick apps/web/dist/index.html
            // (stale build output) over the source file, which breaks dev with
            // 404 /assets/* requests after any `vite build`.
            renderer: {
                template: path.resolve(rootDir, 'index.html'),
            },
            // `@api` points at the API sources. The web client never imports it,
            // so sharing it globally (nitro aliases apply to every environment)
            // cannot collide with the client's `@/` alias above. This mirrors
            // the guide project, which uses distinct `@` (web) / `@api` prefixes.
            alias: {
                '@api': path.resolve(repoRoot, 'apps/api/src'),
                '#handlers': path.resolve(repoRoot, 'apps/api/src/handlers'),
                '#api': path.resolve(repoRoot, 'apps/api/api'),
            },
            ...(process.env.VERCEL
                ? { preset: 'vercel', output: { dir: path.join(repoRoot, '.vercel', 'output') } }
                : {}),
        },
        resolve: {
            alias: [
                {
                    find: /^@\//,
                    replacement: `${path.resolve(rootDir, './src')}/`,
                },
                {
                    find: /^@shared\/(.*)$/,
                    replacement: `${path.resolve(repoRoot, './packages/shared/src')}/$1`,
                },
                {
                    find: /^@shared$/,
                    replacement: path.resolve(repoRoot, './packages/shared/src/index.ts'),
                },
                {
                    find: /^@repo\/shared\/(.*)$/,
                    replacement: `${path.resolve(repoRoot, './packages/shared/src')}/$1`,
                },
                {
                    find: /^@repo\/shared$/,
                    replacement: path.resolve(repoRoot, './packages/shared/src/index.ts'),
                },
            ],
        },
        define,
        server: {
            ...httpsConfig,
            host: true,
            port: 3001,
            allowedHosts: [TAILSCALE_SHORT_HOST, TAILSCALE_HOST],
        },
        preview: {
            ...httpsConfig,
            host: true,
            port: 3001,
            allowedHosts: [TAILSCALE_SHORT_HOST, TAILSCALE_HOST],
        },
        build: {
            outDir: 'dist',
        },
        test: {
            globals: true,
            environment: 'jsdom',
            setupFiles: './vitest.setup.ts',
        },
    }
})
