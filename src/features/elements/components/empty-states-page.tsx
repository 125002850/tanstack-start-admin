import { useRef } from 'react';
import { useInView } from 'motion/react';
import { useTheme } from 'next-themes';

import { ErrorIllustration } from '@/components/layout/default-error-page';
import PageContainer from '@/components/layout/page-container';
import { ThemeModeToggle } from '@/components/themes/theme-mode-toggle';
import { THEMES } from '@/components/themes/theme.config';
import { Card, CardContent } from '@/components/ui/card';

const states = [
  { code: '403', label: '无访问权限' },
  { code: '404', label: '页面不存在' },
  { code: '500', label: '服务器错误' }
] as const;

function PreviewFigure({ theme, code, label }: (typeof states)[number] & { theme: string }) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: '160px 0px' });

  return (
    <figure ref={ref} className='bg-background overflow-hidden rounded-lg border p-4'>
      {inView ? (
        <ErrorIllustration code={code} theme={theme} />
      ) : (
        <div className='mx-auto aspect-[3/2] w-full max-w-[34rem]' />
      )}
      <figcaption className='text-muted-foreground mt-4 text-center text-sm'>
        <span className='text-foreground mr-2 font-mono font-medium'>{code}</span>
        {label}
      </figcaption>
    </figure>
  );
}

export default function EmptyStatesPage() {
  const { resolvedTheme } = useTheme();

  return (
    <main className='mx-auto max-w-7xl'>
      <PageContainer
        pageTitle='缺省图预览'
        pageHeaderAction={<ThemeModeToggle showShortcut={false} />}
      >
        <div className='grid gap-6'>
          {THEMES.map(({ name, value }) => (
            <Card
              key={value}
              data-theme={value}
              className={resolvedTheme === 'dark' ? 'dark' : undefined}
            >
              <h2 className='flex items-center gap-2 font-semibold'>
                <span aria-hidden='true' className='bg-primary size-3 rounded-full' />
                {name}
                <span className='text-muted-foreground font-mono text-xs font-normal'>{value}</span>
              </h2>
              <CardContent className='grid gap-6 md:grid-cols-3'>
                {states.map((state) => (
                  <PreviewFigure key={state.code} theme={value} {...state} />
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </PageContainer>
    </main>
  );
}
