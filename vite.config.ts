import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { visualizer } from 'rollup-plugin-visualizer';
import { createPreloadFilter, viteCodeSplitting } from './vite.code-splitting';
import { createDevMockSsoPlugin, stripAppGateway } from './vite.sso-mock';

function manualChunks(id: string) {
  const normalizedId = id.replaceAll('\\', '/');

  if (!normalizedId.includes('/node_modules/')) {
    return undefined;
  }

  if (
    normalizedId.includes('/node_modules/react/') ||
    normalizedId.includes('/node_modules/react-dom/')
  ) {
    return 'vendor-react';
  }

  if (normalizedId.includes('/node_modules/@tanstack/')) {
    return 'vendor-tanstack';
  }

  if (
    normalizedId.includes('/node_modules/@radix-ui/') ||
    normalizedId.includes('/node_modules/radix-ui/') ||
    normalizedId.includes('/node_modules/cmdk/') ||
    normalizedId.includes('/node_modules/vaul/')
  ) {
    return 'vendor-radix';
  }

  if (normalizedId.includes('/node_modules/recharts/')) {
    return 'vendor-charts';
  }

  if (normalizedId.includes('/node_modules/@tabler/icons-react/')) {
    return 'vendor-icons';
  }

  if (normalizedId.includes('/node_modules/@dnd-kit/')) {
    return 'vendor-dnd';
  }

  if (normalizedId.includes('/node_modules/react-day-picker/')) {
    return 'vendor-calendar';
  }

  if (normalizedId.includes('/node_modules/date-fns/')) {
    return 'vendor-date';
  }

  if (normalizedId.includes('/node_modules/motion/')) {
    return 'vendor-motion';
  }

  if (normalizedId.includes('/node_modules/zod/')) {
    return 'vendor-validation';
  }

  return undefined;
}

function normalizeBasePath(value: string | undefined) {
  if (!value || value === '/') {
    return '/';
  }

  const basePath = value.startsWith('/') ? value : `/${value}`;

  return `${basePath.replace(/\/+$/, '')}/`;
}

export default defineConfig(({ mode, command }) => {
  const preload = createPreloadFilter();
  const env = loadEnv(mode, process.cwd(), '');
  const appGateway = process.env.APP_GATEWAY ?? env.APP_GATEWAY ?? '';
  const proxyUrl = process.env.PROXY_URL ?? env.PROXY_URL;
  const devMockSso = (process.env.DEV_MOCK_SSO ?? env.DEV_MOCK_SSO) === 'true';

  const devMockSsoUserCode =
    process.env.DEV_MOCK_SSO_USER_CODE ?? env.DEV_MOCK_SSO_USER_CODE ?? 'DEV001';
  const sessionFile =
    command === 'serve'
      ? (process.env.DEV_SSO_SESSION_FILE ?? env.DEV_SSO_SESSION_FILE)?.trim()
      : undefined;

  return {
    define: {
      'import.meta.env.VITE_DEV_SSO_SESSION': JSON.stringify(sessionFile && devMockSso ? '1' : '0')
    },
    base: normalizeBasePath(process.env.APP_BASE_PATH ?? env.APP_BASE_PATH),
    // 首次打开命令面板时避免 Vite 重新预构建，确保懒加载结果与页面共用 React 上下文。
    optimizeDeps: {
      include: ['kbar/lib/KBarResults', 'kbar/lib/useMatches']
    },
    resolve: {
      tsconfigPaths: true
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      ...(appGateway && proxyUrl
        ? {
            proxy: {
              [appGateway]: {
                target: proxyUrl,
                changeOrigin: true,
                ...(devMockSso ? { rewrite: (path) => stripAppGateway(path, appGateway) } : {})
              }
            }
          }
        : {}),
      allowedHosts: ['louise-outlets-off-ambient.trycloudflare.com']
    },
    plugins: [
      preload.plugin,
      createDevMockSsoPlugin(
        devMockSso,
        appGateway,
        devMockSsoUserCode,
        sessionFile
          ? {
              file: sessionFile,
              clientId: process.env.VITE_APP_SSO_CLIENT_ID ?? env.VITE_APP_SSO_CLIENT_ID ?? '',
              serviceId: process.env.VITE_APP_SSO_SERVICE_ID ?? env.VITE_APP_SSO_SERVICE_ID ?? '',
              serviceCode:
                process.env.VITE_APP_SSO_SERVICE_CODE ?? env.VITE_APP_SSO_SERVICE_CODE ?? ''
            }
          : undefined
      ),
      tailwindcss(),
      tanstackRouter({ target: 'react' }),
      viteReact(),
      ...(process.env.ANALYZE === 'true'
        ? [visualizer({ emitFile: true, filename: 'stats.html', gzipSize: true, brotliSize: true })]
        : [])
    ],
    css: {
      transformer: 'lightningcss',
      // Tailwind 开发输出含嵌套规则；build.cssTarget 不负责开发服务的语法转换。
      lightningcss: {
        targets: {
          chrome: 111 << 16,
          edge: 111 << 16,
          firefox: 114 << 16,
          safari: (16 << 16) | (4 << 8)
        }
      }
    },
    build: {
      modulePreload: { resolveDependencies: preload.resolveDependencies },
      target: ['chrome111', 'edge111', 'firefox114', 'safari16.4'],
      cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4'],
      rolldownOptions: {
        output: {
          codeSplitting: {
            ...viteCodeSplitting,
            groups: [{ name: manualChunks }]
          }
        }
      }
    }
  };
});
