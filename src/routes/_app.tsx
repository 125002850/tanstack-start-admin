import { QuerySceneMetadataBootstrap } from '@/components/layout/query-scene-metadata-bootstrap';
import { querySceneMetadataQueryOptions } from '@/lib/api/query-scene-metadata';
import { RouteErrorPage } from '@/components/layout/route-error-page';
import { QueryClientProvider } from '@tanstack/react-query';
import { createFileRoute, Outlet, redirect, useRouter } from '@tanstack/react-router';
import KBar from '@/components/kbar';
import AppSidebar from '@/components/layout/app-sidebar';
import Header from '@/components/layout/header';
import { InfoSidebar } from '@/components/layout/info-sidebar';
import { InfobarProvider } from '@/components/ui/infobar';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { defineRouteMeta } from '@/lib/router/app-route-meta';
import { WorkspaceViewport } from '@/features/workspace-tabs/components/workspace-viewport';
import { WorkspaceDraftGuard } from '@/features/workspace-tabs/components/workspace-draft-guard';
import { useWorkspaceDevtools } from '@/features/workspace-tabs/lib/workspace-devtools';
import { isWorkspaceTabsEnabled } from '@/config/workspace-tabs';
import { useDashboardRouteTagSync } from '@/features/workspace-tabs/hooks/use-dashboard-route-tag-sync';
import { ensureSsoLoginInfo } from '@/lib/api/sso/queries';
import { consumeSsoLoginReturn } from '@/lib/api/sso/login-return';
import { resolveDashboardHomeHref } from '@/lib/router/dashboard-home';
import { baseConfig } from '@/config';

const meta = defineRouteMeta({
  label: '工作台',
  breadcrumb: { label: '工作台' },
  workspace: { tagEnabled: false, keepAlive: false }
});

export const Route = createFileRoute('/_app')({
  ...meta,
  head: () => ({
    meta: [
      { title: `${baseConfig.projectName}工作台` },
      {
        name: 'description',
        content: '后台管理框架与系统管理后台'
      },
      { name: 'robots', content: 'noindex, nofollow' }
    ]
  }),
  loader: async ({ context, location, preload }) => {
    await ensureSsoLoginInfo(context.queryClient);
    if (!preload && location.pathname.replace(/\/$/, '') === resolveDashboardHomeHref()) {
      const href = consumeSsoLoginReturn();
      if (href) throw redirect({ href, replace: true });
    }
    void context.queryClient.prefetchQuery(querySceneMetadataQueryOptions());
  },
  errorComponent: RouteErrorPage,
  component: AppLayout
});

function AppLayout() {
  const router = useRouter();
  const queryClient = router.options.context.queryClient;
  const workspaceEnabled = isWorkspaceTabsEnabled();
  useDashboardRouteTagSync(workspaceEnabled);
  useWorkspaceDevtools(workspaceEnabled);

  return (
    <KBar>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <Header />
          <InfobarProvider defaultOpen={false}>
            <QueryClientProvider client={queryClient}>
              <QuerySceneMetadataBootstrap />
              {workspaceEnabled ? (
                <WorkspaceDraftGuard>
                  <WorkspaceViewport />
                  <Outlet />
                </WorkspaceDraftGuard>
              ) : (
                <Outlet />
              )}
            </QueryClientProvider>
            <InfoSidebar side='right' />
          </InfobarProvider>
        </SidebarInset>
      </SidebarProvider>
    </KBar>
  );
}
