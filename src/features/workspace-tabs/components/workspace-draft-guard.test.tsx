import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShouldBlockFn } from '@tanstack/react-router';
import { WorkspaceDraftGuard } from './workspace-draft-guard';
import { useWorkspaceTabStore } from '../utils/store';

const { useBlocker, router } = vi.hoisted(() => ({
  useBlocker: vi.fn(),
  router: {
    routesById: {
      '/_app/forms/multi-step': {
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
      id: '/forms/multi-step',
      href: '/forms/multi-step?copy=first',
      title: '编辑草稿',
      keepAlive: true
    });
    store.updateLifecycle('/forms/multi-step', { dirty: true, protectWorkspaceLeave: true });
  });

  it('keeps the current draft until switching the same route to another draft is confirmed', async () => {
    render(<WorkspaceDraftGuard>工作台</WorkspaceDraftGuard>);
    const { shouldBlockFn } = useBlocker.mock.lastCall![0] as { shouldBlockFn: ShouldBlockFn };
    const draftLocation = (copy: string) => ({
      routeId: '/_app/forms/multi-step' as const,
      fullPath: '/forms/multi-step' as const,
      pathname: '/forms/multi-step',
      params: {},
      search: { copy }
    });
    const trySwitch = (copy: string) =>
      shouldBlockFn({ current: draftLocation('first'), next: draftLocation(copy), action: 'PUSH' });
    const renderVersion = () =>
      useWorkspaceTabStore.getState().tabs['/forms/multi-step'].renderVersion;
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
    expect(useWorkspaceTabStore.getState().lifecycleSnapshots['/forms/multi-step'].dirty).toBe(
      false
    );
  });
});
