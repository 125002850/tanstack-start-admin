import type * as React from 'react';
import { useTheme } from 'next-themes';
import spruceUrl from '@/assets/empty-state-spruce.svg?url';
import vercelUrl from '@/assets/empty-state-vercel.svg?url';
import { Icons } from '@/components/icons';
import { useOptionalThemeConfig } from '@/components/themes/active-theme';
import { DEFAULT_THEME } from '@/components/themes/theme.config';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type DefaultErrorCode = '403' | '404' | '500';
type ErrorIllustrationFamily =
  | 'vercel'
  | 'spruce'
  | 'claude'
  | 'botanical'
  | 'dew'
  | 'monochrome'
  | 'notebook'
  | 'zen'
  | 'brutal'
  | 'astro';
type ErrorIllustrationColorMode = 'light' | 'dark';

type ErrorAction = {
  label: string;
  href?: string;
  onClick?: () => void;
  icon?: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
};

interface DefaultErrorPageProps {
  code?: DefaultErrorCode;
  /** 自定义插画优先于 code；传 null 隐藏默认插画。 */
  illustration?: React.ReactNode;
  layout?: 'page' | 'contained';
  title: string;
  description: string;
  alertTitle: string;
  alertDescription: string;
  action?: ErrorAction;
  className?: string;
}

const ERROR_STYLE: Record<
  DefaultErrorCode,
  {
    accent: string;
    badge: string;
    glow: string;
    alert: string;
    icon: string;
  }
> = {
  '403': {
    accent: 'bg-destructive',
    badge: 'border-destructive/25 bg-destructive/10 text-destructive',
    glow: 'text-destructive',
    alert: 'border-destructive/25 bg-destructive/5',
    icon: 'text-destructive'
  },
  '404': {
    accent: 'bg-muted-foreground/35',
    badge: 'border-border bg-muted text-muted-foreground',
    glow: 'text-muted-foreground',
    alert: 'border-border bg-card',
    icon: 'text-muted-foreground'
  },
  '500': {
    accent: 'bg-destructive',
    badge: 'border-destructive/25 bg-destructive/10 text-destructive',
    glow: 'text-destructive',
    alert: 'border-destructive/25 bg-destructive/5',
    icon: 'text-destructive'
  }
};

// 只打包 URL，避免错误页先加载一个 JS 模块再发起图片请求。
const ILLUSTRATION_URLS = import.meta.glob<string>(
  [
    '/src/assets/empty-state-720/*.webp',
    '/src/assets/empty-state-40[34].webp',
    '/src/assets/empty-state-500.webp',
    '/src/assets/empty-state-botanical-dark-*.webp',
    '/src/assets/empty-state-spring-*.webp',
    '/src/assets/empty-state-monochrome-40[34].webp',
    '/src/assets/empty-state-monochrome-light-500.webp',
    '/src/assets/empty-state-monochrome-dark-*.webp',
    '/src/assets/empty-state-claude-*.webp',
    '/src/assets/empty-state-notebook-*.webp',
    '/src/assets/empty-state-zen-*.webp',
    '/src/assets/empty-state-brutal-*.webp',
    '/src/assets/empty-state-voyage-*.webp'
  ],
  {
    eager: true,
    query: '?url&no-inline',
    import: 'default'
  }
);

const ERROR_ILLUSTRATION_PATH: Record<
  Exclude<ErrorIllustrationFamily, 'spruce' | 'vercel'>,
  Record<DefaultErrorCode, string>
> = {
  dew: {
    '403': '/src/assets/empty-state-spring-light-403.webp',
    '404': '/src/assets/empty-state-spring-light-404.webp',
    '500': '/src/assets/empty-state-spring-light-500.webp'
  },
  botanical: {
    '403': '/src/assets/empty-state-403.webp',
    '404': '/src/assets/empty-state-404.webp',
    '500': '/src/assets/empty-state-500.webp'
  },
  monochrome: {
    '403': '/src/assets/empty-state-monochrome-403.webp',
    '404': '/src/assets/empty-state-monochrome-404.webp',
    '500': '/src/assets/empty-state-monochrome-light-500.webp'
  },
  claude: {
    '403': '/src/assets/empty-state-claude-403.webp',
    '404': '/src/assets/empty-state-claude-404.webp',
    '500': '/src/assets/empty-state-claude-500.webp'
  },
  notebook: {
    '403': '/src/assets/empty-state-notebook-403.webp',
    '404': '/src/assets/empty-state-notebook-404.webp',
    '500': '/src/assets/empty-state-notebook-500.webp'
  },
  zen: {
    '403': '/src/assets/empty-state-zen-403.webp',
    '404': '/src/assets/empty-state-zen-404.webp',
    '500': '/src/assets/empty-state-zen-500.webp'
  },
  brutal: {
    '403': '/src/assets/empty-state-brutal-403.webp',
    '404': '/src/assets/empty-state-brutal-404.webp',
    '500': '/src/assets/empty-state-brutal-500.webp'
  },
  astro: {
    '403': '/src/assets/empty-state-voyage-light-403.webp',
    '404': '/src/assets/empty-state-voyage-light-404.webp',
    '500': '/src/assets/empty-state-voyage-light-500.webp'
  }
};

const ERROR_ILLUSTRATION_DARK_PATH: Partial<
  Record<ErrorIllustrationFamily, Record<DefaultErrorCode, string>>
> = {
  astro: {
    '403': '/src/assets/empty-state-voyage-dark-403.webp',
    '404': '/src/assets/empty-state-voyage-dark-404.webp',
    '500': '/src/assets/empty-state-voyage-dark-500.webp'
  },
  monochrome: {
    '403': '/src/assets/empty-state-monochrome-dark-403.webp',
    '404': '/src/assets/empty-state-monochrome-dark-404.webp',
    '500': '/src/assets/empty-state-monochrome-dark-500.webp'
  },
  dew: {
    '403': '/src/assets/empty-state-spring-dark-403.webp',
    '404': '/src/assets/empty-state-spring-dark-404.webp',
    '500': '/src/assets/empty-state-spring-dark-500.webp'
  },
  botanical: {
    '403': '/src/assets/empty-state-botanical-dark-403.webp',
    '404': '/src/assets/empty-state-botanical-dark-404.webp',
    '500': '/src/assets/empty-state-botanical-dark-500.webp'
  }
};

const THEME_ILLUSTRATION_FAMILY: Record<string, ErrorIllustrationFamily> = {
  claude: 'claude',
  neobrutualism: 'brutal',
  supabase: 'spruce',
  vercel: 'vercel',
  mono: 'monochrome',
  notebook: 'notebook',
  'light-green': 'dew',
  zen: 'zen',
  'astro-vista': 'astro',
  whatsapp: 'botanical'
};

const ILLUSTRATION_FRAME_CLASS_NAME: Record<ErrorIllustrationFamily, string> = {
  botanical: 'mix-blend-multiply dark:mix-blend-screen',
  monochrome: '',
  dew: '',
  vercel: '',
  spruce: '',
  claude: '',
  notebook: '',
  zen: '',
  brutal:
    'before:absolute before:inset-x-[16%] before:inset-y-[18%] before:-z-10 before:rounded-full before:bg-card/70 before:blur-3xl dark:before:bg-card/35',
  astro: ''
};

const ILLUSTRATION_IMAGE_CLASS_NAME: Record<ErrorIllustrationFamily, string> = {
  botanical: 'brightness-[1.015] dark:brightness-110',
  monochrome: 'mask-intersect',
  dew: '',
  vercel: '',
  spruce: 'dark:brightness-110',
  claude: 'dark:brightness-110',
  notebook: 'saturate-[0.6] drop-shadow-sm dark:brightness-[0.76] dark:saturate-[0.45]',
  zen: 'saturate-[0.75] dark:brightness-90',
  brutal:
    'drop-shadow-[0_16px_18px_color-mix(in_oklab,var(--foreground)_16%,transparent)] dark:drop-shadow-[0_0_1px_color-mix(in_oklab,var(--foreground)_38%,transparent)]',
  astro:
    'mask-intersect mask-[linear-gradient(to_right,transparent,black_5%,black_95%,transparent),linear-gradient(transparent,black_7%,black_93%,transparent)]'
};

const ILLUSTRATION_STATE_CLASS_NAME: Record<
  ErrorIllustrationFamily,
  Record<DefaultErrorCode, string>
> = {
  vercel: { '403': 'scale-100', '404': 'scale-100', '500': 'scale-100' },
  spruce: { '403': 'scale-100', '404': 'scale-100', '500': 'scale-100' },
  botanical: { '403': 'scale-[0.9]', '404': 'scale-[0.9]', '500': 'scale-[0.9]' },
  dew: {
    '403': 'scale-[0.75]',
    '404': 'scale-[0.8]',
    '500': 'scale-[0.87]'
  },
  monochrome: {
    '403': 'mask-[linear-gradient(to_right,transparent,black_27%,black_73%,transparent),linear-gradient(transparent,black_22%,black_84%,transparent)]',
    '404': 'mask-[linear-gradient(to_right,transparent,black_20%,black_65%,transparent),linear-gradient(transparent,black_26%,black_74%,transparent)]',
    '500': 'mask-[linear-gradient(to_right,transparent,black_24%,black_76%,transparent),linear-gradient(transparent,black_12%,black_86%,transparent)]'
  },
  claude: { '403': 'scale-[0.95]', '404': 'scale-[1.04]', '500': 'scale-100' },
  notebook: {
    '403': '-rotate-2 scale-[0.86]',
    '404': 'rotate-[1.5deg] scale-[0.88]',
    '500': '-rotate-[0.75deg] scale-[0.88]'
  },
  zen: { '403': 'scale-[0.86]', '404': 'scale-[0.82]', '500': 'scale-[0.86]' },
  brutal: { '403': 'scale-[0.96]', '404': 'scale-[0.94]', '500': 'scale-[0.92]' },
  astro: { '403': 'scale-[0.94]', '404': 'scale-[0.96]', '500': 'scale-100' }
};

type ErrorIllustrationProps = {
  code: DefaultErrorCode;
  family: ErrorIllustrationFamily;
  colorMode: ErrorIllustrationColorMode;
};

function getDocumentActiveTheme() {
  if (typeof document === 'undefined') return DEFAULT_THEME;
  return document.documentElement.getAttribute('data-theme') || DEFAULT_THEME;
}

function resolveErrorIllustrationFamily(theme: string) {
  return THEME_ILLUSTRATION_FAMILY[theme] ?? 'monochrome';
}

function getDocumentColorMode(): ErrorIllustrationColorMode {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function resolveIllustrationSource({ code, family, colorMode }: ErrorIllustrationProps) {
  if (family === 'vercel') return { src: `${vercelUrl}#state-${code}-${colorMode}` };
  if (family === 'spruce') return { src: `${spruceUrl}#state-${code}` };

  const path =
    (colorMode === 'dark' ? ERROR_ILLUSTRATION_DARK_PATH[family]?.[code] : undefined) ??
    ERROR_ILLUSTRATION_PATH[family][code];
  return {
    src: ILLUSTRATION_URLS[path],
    compact: ILLUSTRATION_URLS[path.replace('/assets/', '/assets/empty-state-720/')]
  };
}

function ErrorIllustrationImage({ code, family, colorMode }: ErrorIllustrationProps) {
  const { src, compact } = resolveIllustrationSource({ code, family, colorMode });

  return (
    <picture
      className={cn(
        'relative isolate mx-auto block aspect-[3/2] w-full max-w-[34rem]',
        ILLUSTRATION_FRAME_CLASS_NAME[family]
      )}
    >
      {/* 34rem × 1.25 或 (392px - 页面两侧 32px) × 2 均不超过 720px。 */}
      {compact && (
        <source
          media='(max-resolution: 1.25dppx), (max-width: 392px) and (max-resolution: 2dppx)'
          srcSet={compact}
        />
      )}
      <img
        alt=''
        aria-hidden='true'
        loading='lazy'
        className={cn(
          'size-full object-contain transition-[filter,transform] duration-300',
          ILLUSTRATION_IMAGE_CLASS_NAME[family],
          ILLUSTRATION_STATE_CLASS_NAME[family][code]
        )}
        data-error-illustration={code}
        data-error-illustration-family={family}
        data-error-illustration-mode={colorMode}
        data-testid='default-error-illustration'
        src={src}
      />
    </picture>
  );
}

export function ErrorIllustration({ code, theme }: { code: DefaultErrorCode; theme?: string }) {
  const themeConfig = useOptionalThemeConfig();
  const { resolvedTheme } = useTheme();
  const family = resolveErrorIllustrationFamily(
    theme ?? themeConfig?.activeTheme ?? getDocumentActiveTheme()
  );
  const colorMode =
    resolvedTheme === 'light' || resolvedTheme === 'dark' ? resolvedTheme : getDocumentColorMode();

  return <ErrorIllustrationImage code={code} family={family} colorMode={colorMode} />;
}

function ErrorActionButton({ action }: { action: ErrorAction }) {
  const Icon = action.icon;
  const content = (
    <>
      {Icon && <Icon className='size-4' aria-hidden={true} />}
      {action.label}
    </>
  );

  if (action.href) {
    return (
      <Button asChild className='min-w-36 shadow-md shadow-primary/15'>
        <a href={action.href}>{content}</a>
      </Button>
    );
  }

  return (
    <Button className='min-w-36 shadow-md shadow-primary/15' onClick={action.onClick}>
      {content}
    </Button>
  );
}

export function DefaultErrorPage({
  code,
  illustration,
  layout = 'page',
  title,
  description,
  alertTitle,
  alertDescription,
  action,
  className
}: DefaultErrorPageProps) {
  const style = ERROR_STYLE[code ?? '404'];
  const illustrationContent =
    illustration !== undefined ? illustration : code ? <ErrorIllustration code={code} /> : null;

  return (
    <main
      className={cn(
        'bg-background text-foreground relative isolate flex w-full min-w-0 flex-1 flex-col items-center px-4 py-10 sm:px-6',
        layout === 'contained'
          ? 'min-h-0 self-stretch overflow-x-hidden overflow-y-auto'
          : 'min-h-svh self-start overflow-hidden in-[[data-slot=sidebar-inset]]:min-h-full',
        'before:absolute before:inset-0 before:-z-10 before:bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] before:bg-[size:56px_56px] before:opacity-25',
        'after:bg-border after:absolute after:inset-x-0 after:top-0 after:-z-10 after:h-px',
        className
      )}
    >
      <section className='my-auto flex w-full max-w-4xl shrink-0 flex-col items-center gap-5 text-center'>
        {code && <p className='sr-only'>HTTP 错误代码：{code}</p>}
        {illustrationContent ? (
          <div
            data-slot='error-illustration'
            className='relative flex w-full flex-col items-center'
          >
            {illustrationContent}
          </div>
        ) : null}

        <div className='flex flex-col items-center gap-2'>
          <h1 className='text-3xl font-semibold sm:text-4xl'>{title}</h1>
          <p className='text-muted-foreground max-w-xl text-sm leading-6 sm:text-base'>
            {description}
          </p>
        </div>

        <Alert className={cn('max-w-xl text-left shadow-sm', style.alert)}>
          <Icons.info className={cn('size-4', style.icon)} aria-hidden='true' />
          <AlertTitle>{alertTitle}</AlertTitle>
          <AlertDescription>
            <p>{alertDescription}</p>
          </AlertDescription>
        </Alert>

        {action && (
          <div className='flex w-full justify-center pt-1'>
            <ErrorActionButton action={action} />
          </div>
        )}
      </section>
    </main>
  );
}
