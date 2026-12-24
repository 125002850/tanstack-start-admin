// kbar 的 CommonJS 总入口会同时加载搜索引擎。保留全局快捷键，打开面板后再加载搜索。
import { KBarAnimator } from 'kbar/lib/KBarAnimator';
import { KBarPositioner } from 'kbar/lib/KBarPositioner';
import { KBarSearch } from 'kbar/lib/KBarSearch';
import { KBarProvider } from 'kbar/lib/KBarContextProvider';
import { KBarPortal } from 'kbar/lib/KBarPortal';
import { useRouter } from '@tanstack/react-router';
import { lazy, Suspense, useMemo } from 'react';
import useThemeSwitching from './use-theme-switching';
import { useFilteredNavGroups } from '@/hooks/use-nav';
import { buildNavGroupsFromRoutes } from '@/lib/router/route-nav';

const RenderResults = lazy(() => import('./render-result'));

export default function KBar({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const navGroups = useMemo(() => buildNavGroupsFromRoutes(router.routesById), [router.routesById]);
  const filteredGroups = useFilteredNavGroups(navGroups);

  // These action are for the navigation
  const actions = useMemo(() => {
    // Define navigateTo inside the useMemo callback to avoid dependency array issues
    const navigateTo = (url: string) => {
      router.navigate({ to: url });
    };

    const allItems = filteredGroups.flatMap((group) => group.items);

    return allItems.flatMap((navItem) => {
      // Only include base action if the navItem is linkable (not a non-navigable container)
      const baseAction =
        navItem.linkable !== false
          ? {
              id: navItem.id,
              name: navItem.title,
              shortcut: navItem.shortcut,
              keywords: navItem.title.toLowerCase(),
              section: '导航',
              subtitle: `前往 ${navItem.title}`,
              perform: () => navigateTo(navItem.url)
            }
          : null;

      // Map child items into actions, only for linkable children
      const childActions =
        navItem.items
          ?.filter((childItem) => childItem.linkable !== false)
          .map((childItem) => ({
            id: childItem.id,
            name: childItem.title,
            shortcut: childItem.shortcut,
            keywords: childItem.title.toLowerCase(),
            section: navItem.title,
            subtitle: `前往 ${childItem.title}`,
            perform: () => navigateTo(childItem.url)
          })) ?? [];

      // Return only valid actions (ignoring null base actions for containers)
      return baseAction ? [baseAction, ...childActions] : childActions;
    });
  }, [router, filteredGroups]);

  return (
    <KBarProvider actions={actions}>
      <KBarComponent>{children}</KBarComponent>
    </KBarProvider>
  );
}
const KBarComponent = ({ children }: { children: React.ReactNode }) => {
  useThemeSwitching();

  return (
    <>
      <KBarPortal>
        <KBarPositioner className='bg-background/80 fixed inset-0 z-99999 p-0! backdrop-blur-sm'>
          <KBarAnimator className='bg-card text-card-foreground relative mt-64! w-full max-w-[600px] -translate-y-12! overflow-hidden rounded-lg border shadow-lg'>
            <div className='bg-card border-border sticky top-0 z-10 border-b'>
              <KBarSearch
                className='bg-card w-full border-none px-6 py-4 text-lg outline-hidden focus:ring-0 focus:ring-offset-0 focus:outline-hidden'
                defaultPlaceholder='输入命令或搜索...'
              />
            </div>
            <div className='max-h-[400px]'>
              <Suspense
                fallback={
                  <div role='status' className='p-4 text-sm'>
                    正在加载搜索结果…
                  </div>
                }
              >
                <RenderResults />
              </Suspense>
            </div>
          </KBarAnimator>
        </KBarPositioner>
      </KBarPortal>
      {children}
    </>
  );
};
