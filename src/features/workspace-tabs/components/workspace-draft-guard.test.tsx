import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShouldBlockFn } from '@tanstack/react-router';
import { WorkspaceDraftGuard } from './workspace-draft-guard';
import { useWorkspaceTabStore } from '../utils/store';

const { useBlocker, router } = vi.hoisted(() => ({
  useBlocker: vi.fn(),
  router: {
    routesById: {
      '/_app/draft': {
        options: { staticData: { label: '编辑草稿', workspace: { draftSourceSearchKey: 'copy' } } }
      }
    },
    options: {
      parseSearch: (search: string) => Object.fromEntries(new URLSearchParams(search))
    },
    state: { matches: [{ routeId: '/_app', status: 'success' }] }
  }
}));

vi.mock('@tanstack/react-router', () => ({ useBlocker, useRouter: () => router }));

describe('WorkspaceDraftGuard', () => {
  beforeEach(() => {
    useBlocker.mockClear();
    const store = useWorkspaceTabStore.getState();
    store.resetAll();
    store.openOrActivate({
      id: '/draft',
      href: '/draft?copy=first',
      title: '编辑草稿',
      keepAlive: true
    });
    store.updateLifecycle('/draft', { dirty: true, protectWorkspaceLeave: true });
  });

  it('keeps the current draft until switching the same route to another draft is confirmed', async () => {
    render(<WorkspaceDraftGuard>工作台</WorkspaceDraftGuard>);
    const { shouldBlockFn } = useBlocker.mock.lastCall![0] as { shouldBlockFn: ShouldBlockFn };
    const trySwitch = (copy: string) =>
      shouldBlockFn({
        next: { routeId: '/_app/draft', pathname: '/draft', search: { copy } }
      } as Parameters<ShouldBlockFn>[0]);
    const renderVersion = () => useWorkspaceTabStore.getState().tabs['/draft'].renderVersion;
    const originalVersion = renderVersion();

    expect(await trySwitch('first')).toBe(false);
    let switchResult: ReturnType<ShouldBlockFn>;
    act(() => {
      switchResult = trySwitch('second');
    });
    fireEvent.click(await screen.findByRole('button', { name: '留在页面' }));
    expect(await switchResult!).toBe(true);
    expect(renderVersion()).toBe(originalVersion);

    act(() => {
      switchResult = trySwitch('second');
    });
    await act(async () => {
      fireEvent.click(await screen.findByRole('button', { name: '放弃更改并离开' }));
      expect(await switchResult!).toBe(false);
    });
    expect(renderVersion()).toBe((originalVersion ?? 0) + 1);
    expect(useWorkspaceTabStore.getState().lifecycleSnapshots['/draft'].dirty).toBe(false);
  });
});
