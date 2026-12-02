import * as React from 'react';
import { useBlocker, useRouter, type ShouldBlockFn } from '@tanstack/react-router';
import { getAppRouteStaticData } from '@/lib/router/app-route-meta';
import {
  WorkspaceDiscardContext,
  type WorkspaceDirtyConfirmOptions,
  type WorkspaceDirtyConfirmState
} from '../hooks/use-workspace-dirty-guard';
import { normalizeRoutePath } from '../hooks/use-dashboard-route-tag-sync';
import { useWorkspaceTabStore } from '../utils/store';
import { WorkspaceDirtyGuardDialog } from './workspace-dirty-guard-dialog';

interface PendingDiscard extends WorkspaceDirtyConfirmOptions {
  confirmState: WorkspaceDirtyConfirmState;
  resolve: (confirmed: boolean) => void;
}

function hasProtectedDrafts() {
  const { tabs, lifecycleSnapshots } = useWorkspaceTabStore.getState();
  return Object.entries(lifecycleSnapshots).some(
    ([id, page]) => tabs[id]?.keepAlive && page.dirty && page.protectWorkspaceLeave
  );
}

export function WorkspaceDraftGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pendingRef = React.useRef<PendingDiscard | null>(null);
  const [pending, setPending] = React.useState<PendingDiscard | null>(null);
  const requestDiscard = React.useCallback(
    (confirmState: WorkspaceDirtyConfirmState, options: WorkspaceDirtyConfirmOptions) => {
      if (pendingRef.current) return Promise.resolve(false);
      return new Promise<boolean>((resolve) => {
        const request = { ...options, confirmState, resolve };
        pendingRef.current = request;
        setPending(request);
      });
    },
    []
  );

  const shouldBlockFn = React.useCallback<ShouldBlockFn>(
    async ({ next }) => {
      if (next.routeId !== '/_app' && !next.routeId.startsWith('/_app/')) {
        return (
          hasProtectedDrafts() &&
          !(await requestDiscard({ kind: 'navigate' }, { subject: '工作台' }))
        );
      }

      const route = router.routesById[next.routeId];
      const sourceKey = route && getAppRouteStaticData(route)?.workspace?.draftSourceSearchKey;
      if (!sourceKey) return false;

      const tabId = normalizeRoutePath(next.pathname);
      const { tabs, lifecycleSnapshots } = useWorkspaceTabStore.getState();
      const tab = tabs[tabId];
      const page = lifecycleSnapshots[tabId];
      if (!tab?.keepAlive || !page?.dirty || !page.protectWorkspaceLeave) return false;

      const savedSearch = router.options.parseSearch(
        new URL(tab.href, window.location.origin).search
      );
      const nextSearch = next.search as Record<string, unknown>;
      if (String(savedSearch[sourceKey] ?? '') === String(nextSearch[sourceKey] ?? ''))
        return false;

      if (!(await requestDiscard({ kind: 'navigate' }, { subject: page.title }))) return true;

      const workspace = useWorkspaceTabStore.getState();
      const currentTab = workspace.tabs[tabId];
      if (
        currentTab?.instanceKey === tab.instanceKey &&
        currentTab?.renderVersion === tab.renderVersion
      )
        workspace.remountPage(tabId);
      return false;
    },
    [requestDiscard, router]
  );
  useBlocker({ shouldBlockFn, enableBeforeUnload: hasProtectedDrafts });

  React.useEffect(
    () => () => {
      pendingRef.current?.resolve(false);
      pendingRef.current = null;
      if (
        router.state.matches.some(
          (match) => match.routeId === '/_app' && match.status === 'success'
        )
      )
        return;
      const { close, lifecycleSnapshots } = useWorkspaceTabStore.getState();
      for (const [id, page] of Object.entries(lifecycleSnapshots)) {
        if (page.protectWorkspaceLeave) close(id);
      }
    },
    [router]
  );

  function finishDiscard(confirmed: boolean) {
    pendingRef.current?.resolve(confirmed);
    pendingRef.current = null;
    setPending(null);
  }

  return (
    <WorkspaceDiscardContext.Provider value={requestDiscard}>
      {children}
      {pending && (
        <WorkspaceDirtyGuardDialog
          confirmState={pending.confirmState}
          subject={pending.subject}
          testId={pending.testId}
          onCancel={() => finishDiscard(false)}
          onConfirm={() => finishDiscard(true)}
        />
      )}
    </WorkspaceDiscardContext.Provider>
  );
}
