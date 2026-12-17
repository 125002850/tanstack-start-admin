import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';
import { z } from 'zod';
import { defineRouteMeta } from '@/lib/router/app-route-meta';
import { WorkspacePageRoute } from '@/features/workspace-tabs/components/workspace-page-route';
const Gallery = lazyRouteComponent(() => import('@/features/component-gallery/components/gallery'));
export const Route = createFileRoute('/_app/components')({
  ...defineRouteMeta({
    label: '组件规范',
    title: '组件规范',
    workspace: {},
    nav: { visible: true, group: 'components', order: 1, icon: 'components' }
  }),
  validateSearch: z.object({
    component: z.string().optional().catch(undefined),
    example: z.string().optional().catch(undefined)
  }),
  component: GalleryRoute
});

function GalleryRoute() {
  // 页签保活时 Gallery 仍会渲染，只有路由组件可以依赖当前匹配。
  const { component, example } = Route.useSearch();
  return <WorkspacePageRoute render={() => <Gallery component={component} example={example} />} />;
}
