import * as React from 'react';
import { useBlocker } from '@tanstack/react-router';

import { useWorkspacePageLifecycle } from '@/features/workspace-tabs/hooks/use-workspace-page';
import { useWorkspaceTabStore } from '../utils/store';

export type WorkspaceDirtyConfirmState =
  | { readonly kind: 'navigate' }
  | { readonly kind: 'refresh' }
  | {
      readonly kind: 'close';
      readonly reason: 'close-current' | 'close-other' | 'close-all';
    };

export interface WorkspaceDirtyConfirmOptions {
  readonly subject?: string;
  readonly testId?: string;
}

export const WorkspaceDiscardContext = React.createContext<
  | ((state: WorkspaceDirtyConfirmState, options: WorkspaceDirtyConfirmOptions) => Promise<boolean>)
  | null
>(null);

export function useWorkspaceDirtyGuard(
  dirty: boolean,
  { subject, testId }: WorkspaceDirtyConfirmOptions = {}
) {
  const { tabId, updateLifecycle } = useWorkspacePageLifecycle();
  const requestDiscard = React.useContext(WorkspaceDiscardContext);
  const requestWorkspaceDiscard = useWorkspaceTabStore.getState().tabs[tabId]?.keepAlive
    ? requestDiscard
    : null;
  const dirtyRef = React.useRef(dirty);
  dirtyRef.current = dirty;
  const resolveCloseRef = React.useRef<((keep: boolean) => void) | null>(null);
  const [closeConfirm, setCloseConfirm] = React.useState<{
    readonly reason: 'close-current' | 'close-other' | 'close-all' | 'refresh';
  } | null>(null);

  const blocker = useBlocker({
    disabled: requestWorkspaceDiscard !== null,
    shouldBlockFn: () => dirtyRef.current,
    withResolver: true,
    enableBeforeUnload: () => dirtyRef.current
  });

  const confirmDiscard = React.useCallback(() => {
    if (blocker.status === 'blocked') {
      blocker.proceed();
      return;
    }
    resolveCloseRef.current?.(true);
    resolveCloseRef.current = null;
    setCloseConfirm(null);
  }, [blocker]);

  const cancelDiscard = React.useCallback(() => {
    if (blocker.status === 'blocked') {
      blocker.reset();
      return;
    }
    resolveCloseRef.current?.(false);
    resolveCloseRef.current = null;
    setCloseConfirm(null);
  }, [blocker]);

  const closeGuard = React.useCallback(
    (context: {
      tabId: string;
      reason: 'close-current' | 'close-other' | 'close-all' | 'refresh';
    }): boolean | Promise<boolean> => {
      if (!dirtyRef.current) {
        return true;
      }
      if (requestWorkspaceDiscard) {
        return requestWorkspaceDiscard(
          context.reason === 'refresh'
            ? { kind: 'refresh' }
            : { kind: 'close', reason: context.reason },
          { subject, testId }
        );
      }
      return new Promise<boolean>((resolve) => {
        resolveCloseRef.current = resolve;
        setCloseConfirm({ reason: context.reason });
      });
    },
    [requestWorkspaceDiscard, subject, testId]
  );

  React.useEffect(() => {
    updateLifecycle({ dirty, closeGuard, protectWorkspaceLeave: requestWorkspaceDiscard !== null });
    return () => {
      const state = useWorkspaceTabStore.getState();
      if (!state.tabs[tabId]) return;
      // Activity 失活会清理 Effects，隐藏页仍需接受关闭保护和 LRU 脏页保护。
      if (
        requestWorkspaceDiscard &&
        state.activeId !== tabId &&
        !state.disabledKeepAliveIds.has(tabId)
      )
        return;
      updateLifecycle({ dirty: false, closeGuard: () => true, protectWorkspaceLeave: false });
    };
  }, [dirty, closeGuard, requestWorkspaceDiscard, tabId, updateLifecycle]);

  const release = React.useCallback(() => {
    dirtyRef.current = false;
    updateLifecycle({ dirty: false, closeGuard: () => true });
  }, [updateLifecycle]);

  const confirmState: WorkspaceDirtyConfirmState | null =
    blocker.status === 'blocked'
      ? { kind: 'navigate' }
      : closeConfirm === null
        ? null
        : closeConfirm.reason === 'refresh'
          ? { kind: 'refresh' }
          : { kind: 'close', reason: closeConfirm.reason };

  return {
    cancelDiscard,
    confirmDiscard,
    confirmState,
    release,
    tabId
  } as const;
}
