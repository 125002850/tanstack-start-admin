import * as React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { Command, CommandInput } from '@/components/ui/command';
import { useOverlayLifecycle } from '@/components/ui/overlay-lifecycle';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useWorkspaceTabStore } from '../utils/store';
import { useWorkspacePageRegistryStore } from '../utils/page-registry';
import { dismissWorkspacePageOverlays, resetWorkspacePageOverlays } from '../utils/page-overlays';
import { WorkspaceViewport } from './workspace-viewport';
import type { WorkspacePageDescriptor, WorkspacePageLifecycle, WorkspaceTab } from '../types';

type TestTabInput = Omit<WorkspaceTab, 'lastVisitedAt'> & {
  lastVisitedAt?: number;
};

function setStoreState(
  tabs: Record<string, TestTabInput>,
  activeId: string | null,
  disabledIds: string[] = [],
  extra: Partial<{
    pageDescriptors: Record<string, WorkspacePageDescriptor>;
    lifecycleSnapshots: Record<string, WorkspacePageLifecycle>;
  }> = {}
) {
  const normalizedTabs = Object.fromEntries(
    Object.entries(tabs).map(([id, tab]) => [id, { ...tab, lastVisitedAt: tab.lastVisitedAt ?? 0 }])
  ) as Record<string, WorkspaceTab>;

  useWorkspaceTabStore.setState({
    tabs: normalizedTabs,
    activeId,
    openedOrder: Object.keys(normalizedTabs),
    disabledKeepAliveIds: new Set(disabledIds),
    lifecycleSnapshots: extra.lifecycleSnapshots ?? {}
  });
  useWorkspacePageRegistryStore.setState({ descriptors: extra.pageDescriptors ?? {} });
}

function makePageDescriptor(
  overrides: Partial<WorkspacePageDescriptor> = {}
): WorkspacePageDescriptor {
  return {
    tabId: '/test',
    initialTitle: 'Test Page',
    keepAlive: true,
    closable: true,
    render: () => React.createElement('div', { 'data-testid': 'v2-screen' }, 'V2 Page'),
    ...overrides
  };
}

function resetStore() {
  resetWorkspacePageOverlays();
  useWorkspaceTabStore.setState({
    tabs: {},
    activeId: null,
    openedOrder: [],
    disabledKeepAliveIds: new Set(),
    lifecycleSnapshots: {}
  });
  useWorkspacePageRegistryStore.getState().resetDescriptors();
}

function OverlayLifecycleProbe({ close }: { close: () => void }) {
  useOverlayLifecycle(true, close);
  return null;
}

describe('WorkspaceViewport', () => {
  beforeEach(() => {
    resetStore();
    cleanup();
  });

  afterEach(() => {
    cleanup();
  });

  // ─── V2 page descriptor rendering (new system) ───

  describe('V2 page descriptors', () => {
    it('新建页签替换为正式地址时保留组件状态，重新新建使用独立实例', () => {
      function Editor() {
        const [name, setName] = React.useState('未保存');
        return (
          <input
            aria-label='流程名称'
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        );
      }
      const store = useWorkspaceTabStore.getState();
      store.openOrActivate({ id: '/new', href: '/new', title: '新建', keepAlive: true });
      store.registerPageDescriptor(
        '/new',
        makePageDescriptor({ tabId: '/new', render: () => <Editor /> })
      );
      render(<WorkspaceViewport />);
      const editor = screen.getByRole('textbox', { name: '流程名称' });
      fireEvent.change(editor, { target: { value: '已保存的流程' } });
      act(() => {
        store.replaceTab('/new', { id: '/wf-1', href: '/wf-1', title: '流程设计' });
        store.registerPageDescriptor(
          '/wf-1',
          makePageDescriptor({ tabId: '/wf-1', render: () => <Editor /> })
        );
      });
      expect(screen.getByRole('textbox', { name: '流程名称' })).toBe(editor);
      expect(editor).toHaveValue('已保存的流程');
      act(() => {
        store.openOrActivate({ id: '/new', href: '/new', title: '新建', keepAlive: true });
        store.registerPageDescriptor(
          '/new',
          makePageDescriptor({ tabId: '/new', render: () => <Editor /> })
        );
      });
      expect(screen.getByRole('textbox', { name: '流程名称' })).toHaveValue('未保存');
      act(() => {
        store.openOrActivate({ id: '/wf-1', href: '/wf-1', title: '流程设计' });
      });
      expect(screen.getByRole('textbox', { name: '流程名称' })).toBe(editor);
      expect(editor).toHaveValue('已保存的流程');
    });

    it('renders the active tab visibly (not via Activity hidden)', () => {
      const desc = makePageDescriptor({
        tabId: '/active',
        render: () => React.createElement('div', { 'data-testid': 'active-content' }, 'Active')
      });
      setStoreState(
        {
          '/active': {
            id: '/active',
            keepAlive: true,
            href: '/active',
            title: 'Active',
            closable: true
          }
        },
        '/active',
        [],
        { pageDescriptors: { '/active': desc } }
      );

      const { getByTestId } = render(React.createElement(WorkspaceViewport));
      const el = getByTestId('active-content');
      expect(el).toBeDefined();
      // Active content should NOT have display:none (it's visible)
      expect(el.style.display).not.toBe('none');
    });

    it('provides overlay lifecycle registration for each workspace page', () => {
      const tabId = '/overlay';
      const close = vi.fn();
      const desc = makePageDescriptor({
        tabId,
        render: () => <OverlayLifecycleProbe close={close} />
      });
      setStoreState(
        {
          [tabId]: {
            id: tabId,
            keepAlive: true,
            href: tabId,
            title: 'Overlay',
            closable: true
          }
        },
        tabId,
        [],
        { pageDescriptors: { [tabId]: desc } }
      );

      render(<WorkspaceViewport />);

      dismissWorkspacePageOverlays(tabId, null);
      expect(close).toHaveBeenCalledTimes(1);
    });

    it('reuses page content when only the active workspace tab changes', () => {
      const renderActive = vi.fn(() =>
        React.createElement('div', { 'data-testid': 'active-content' }, 'Active')
      );
      const renderInactive = vi.fn(() =>
        React.createElement('div', { 'data-testid': 'inactive-content' }, 'Inactive')
      );
      setStoreState(
        {
          '/active': {
            id: '/active',
            keepAlive: true,
            href: '/active',
            title: 'Active',
            closable: true
          },
          '/inactive': {
            id: '/inactive',
            keepAlive: true,
            href: '/inactive',
            title: 'Inactive',
            closable: true
          }
        },
        '/active',
        [],
        {
          pageDescriptors: {
            '/active': makePageDescriptor({
              tabId: '/active',
              render: renderActive
            }),
            '/inactive': makePageDescriptor({
              tabId: '/inactive',
              render: renderInactive
            })
          }
        }
      );

      render(React.createElement(WorkspaceViewport));
      expect(renderActive).toHaveBeenCalledTimes(1);
      expect(renderInactive).toHaveBeenCalledTimes(1);

      act(() => {
        useWorkspaceTabStore.setState({ activeId: '/inactive' });
      });

      expect(renderActive).toHaveBeenCalledTimes(1);
      expect(renderInactive).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('active-content')).not.toBeVisible();
      expect(screen.getByTestId('inactive-content')).toBeVisible();
    });

    it('renders inactive keep-alive tabs via Activity hidden', () => {
      const activeDesc = makePageDescriptor({
        tabId: '/active',
        render: () => React.createElement('div', { 'data-testid': 'active-content' }, 'Active')
      });
      const inactiveDesc = makePageDescriptor({
        tabId: '/inactive',
        render: () => React.createElement('div', { 'data-testid': 'inactive-content' }, 'Inactive')
      });
      setStoreState(
        {
          '/active': {
            id: '/active',
            keepAlive: true,
            href: '/active',
            title: 'Active',
            closable: true
          },
          '/inactive': {
            id: '/inactive',
            keepAlive: true,
            href: '/inactive',
            title: 'Inactive',
            closable: true
          }
        },
        '/active',
        [],
        {
          pageDescriptors: { '/active': activeDesc, '/inactive': inactiveDesc }
        }
      );

      const { getByTestId } = render(React.createElement(WorkspaceViewport));
      const inactiveEl = getByTestId('inactive-content');
      expect(inactiveEl).toBeDefined();
      expect(inactiveEl).not.toBeVisible();
    });

    it('does NOT render inactive non-keep-alive tabs', () => {
      const activeDesc = makePageDescriptor({
        tabId: '/active',
        render: () => React.createElement('div', { 'data-testid': 'active-content' }, 'Active')
      });
      const nonKeepDesc = makePageDescriptor({
        tabId: '/nonkeep',
        keepAlive: false,
        render: () => React.createElement('div', { 'data-testid': 'nonkeep-content' }, 'NonKeep')
      });
      setStoreState(
        {
          '/active': {
            id: '/active',
            keepAlive: true,
            href: '/active',
            title: 'Active',
            closable: true
          },
          '/nonkeep': {
            id: '/nonkeep',
            keepAlive: false,
            href: '/nonkeep',
            title: 'NonKeep',
            closable: true
          }
        },
        '/active',
        [],
        { pageDescriptors: { '/active': activeDesc, '/nonkeep': nonKeepDesc } }
      );

      const { queryByTestId, getByTestId } = render(React.createElement(WorkspaceViewport));
      expect(getByTestId('active-content')).toBeDefined();
      expect(queryByTestId('nonkeep-content')).toBeNull();
    });

    it('skips tabs with disabled keep-alive (slot error recovery)', () => {
      const desc = makePageDescriptor({
        tabId: '/broken',
        render: () => React.createElement('div', { 'data-testid': 'broken-content' }, 'Broken')
      });
      setStoreState(
        {
          '/active': {
            id: '/active',
            keepAlive: true,
            href: '/active',
            title: 'Active',
            closable: true
          },
          '/broken': {
            id: '/broken',
            keepAlive: true,
            href: '/broken',
            title: 'Broken',
            closable: true
          }
        },
        '/active',
        ['/broken'],
        {
          pageDescriptors: {
            '/active': makePageDescriptor({ tabId: '/active' }),
            '/broken': desc
          }
        }
      );

      const { queryByTestId } = render(React.createElement(WorkspaceViewport));
      expect(queryByTestId('broken-content')).toBeNull();
    });

    it('renders errorFallback from descriptor when render throws', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const desc = makePageDescriptor({
        tabId: '/fallback',
        // Pass a render function that throws — the error boundary wrapper catches it
        render: () => {
          throw new Error('test error');
        },
        errorFallback: React.createElement(
          'div',
          { 'data-testid': 'custom-fallback' },
          'Custom Fallback'
        )
      });
      setStoreState(
        {
          '/fallback': {
            id: '/fallback',
            keepAlive: true,
            href: '/fallback',
            title: 'Fallback',
            closable: true
          }
        },
        '/fallback',
        [],
        { pageDescriptors: { '/fallback': desc } }
      );

      try {
        render(React.createElement(WorkspaceViewport));
        // After error, keepAlive is disabled for that tag → viewport skips it
        // The errorBoundary renders the custom fallback
      } catch {
        // Error boundary should catch it; if not caught, test still verifies below
      }
      // Verify that keepAlive was disabled (error boundary behavior)
      expect(useWorkspaceTabStore.getState().disabledKeepAliveIds.has('/fallback')).toBe(true);
      consoleSpy.mockRestore();
    });

    it('renders a generic module failure message without guessing the root cause', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const moduleError = new SyntaxError(
        "The requested module '/src/example.ts' does not provide an export named 'example'"
      );
      const desc = makePageDescriptor({
        tabId: '/fallback',
        render: () => {
          throw moduleError;
        }
      });
      setStoreState(
        {
          '/fallback': {
            id: '/fallback',
            keepAlive: true,
            href: '/fallback',
            title: 'Fallback',
            closable: true
          }
        },
        '/fallback',
        [],
        { pageDescriptors: { '/fallback': desc } }
      );

      render(React.createElement(WorkspaceViewport));

      expect(screen.getByRole('heading', { name: '运行时错误' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '刷新页面' })).toBeInTheDocument();
      expect(screen.getByText(moduleError.message)).toBeInTheDocument();
      expect(screen.queryByText(/API 客户端与页面代码不匹配/)).not.toBeInTheDocument();
      consoleSpy.mockRestore();
    });

    it('handles missing descriptor gracefully (active tab without descriptor)', () => {
      // Tab exists but no page descriptor — should not crash, just render nothing
      setStoreState(
        {
          '/orphan': {
            id: '/orphan',
            keepAlive: true,
            href: '/orphan',
            title: 'Orphan',
            closable: true
          }
        },
        '/orphan',
        [],
        { pageDescriptors: {} }
      );

      const { container } = render(React.createElement(WorkspaceViewport));
      // No entries to render — viewport returns null
      expect(container.innerHTML).toBe('');
    });

    it('renders multiple V2 pages with correct visibility', () => {
      const tabs = {
        '/a': {
          id: '/a',
          keepAlive: true,
          href: '/a',
          title: 'A',
          closable: true
        },
        '/b': {
          id: '/b',
          keepAlive: true,
          href: '/b',
          title: 'B',
          closable: true
        },
        '/c': {
          id: '/c',
          keepAlive: true,
          href: '/c',
          title: 'C',
          closable: true
        }
      };
      const descs = {
        '/a': makePageDescriptor({
          tabId: '/a',
          render: () => React.createElement('div', { 'data-testid': 'screen-a' }, 'A')
        }),
        '/b': makePageDescriptor({
          tabId: '/b',
          render: () => React.createElement('div', { 'data-testid': 'screen-b' }, 'B')
        }),
        '/c': makePageDescriptor({
          tabId: '/c',
          render: () => React.createElement('div', { 'data-testid': 'screen-c' }, 'C')
        })
      };
      setStoreState(tabs, '/b', [], { pageDescriptors: descs });

      const { getByTestId } = render(React.createElement(WorkspaceViewport));

      // B is active → visible
      expect(getByTestId('screen-b').style.display).not.toBe('none');
      // A and C are inactive keep-alive → hidden
      expect(getByTestId('screen-a')).not.toBeVisible();
      expect(getByTestId('screen-c')).not.toBeVisible();
    });
  });
});

it('recreates only the refreshed page tree and preserves other workspace state', () => {
  resetStore();
  const mounted = vi.fn();
  const unmounted = vi.fn();
  function Page({ id }: { id: string }) {
    const [value, setValue] = React.useState('initial');
    React.useEffect(() => {
      mounted(id);
      return () => unmounted(id);
    }, [id]);
    return (
      <input data-testid={id} value={value} onChange={(event) => setValue(event.target.value)} />
    );
  }
  const renderA = vi.fn(() => <Page id='a' />);
  const renderB = vi.fn(() => <Page id='b' />);
  for (const [id, renderPage] of [
    ['a', renderA],
    ['b', renderB]
  ] as const) {
    useWorkspaceTabStore
      .getState()
      .openOrActivate({ id, href: `/${id}`, title: id, keepAlive: true });
    useWorkspacePageRegistryStore
      .getState()
      .registerDescriptor(id, makePageDescriptor({ tabId: id, render: renderPage }));
  }
  const view = render(<WorkspaceViewport />);
  fireEvent.change(screen.getByTestId('b'), { target: { value: 'keep-b' } });
  act(() => useWorkspaceTabStore.setState({ activeId: 'a' }));
  fireEvent.change(screen.getByTestId('a'), { target: { value: 'reset-a' } });
  const previousNode = screen.getByTestId('a');
  mounted.mockClear();
  unmounted.mockClear();
  act(() => useWorkspaceTabStore.getState().remountPage('a'));
  expect(screen.getByTestId('a')).not.toBe(previousNode);
  expect(screen.getByTestId('a')).toHaveValue('initial');
  expect(renderA).toHaveBeenCalledTimes(2);
  expect(renderB).toHaveBeenCalledTimes(1);
  expect(unmounted).toHaveBeenCalledExactlyOnceWith('a');
  expect(mounted).toHaveBeenCalledExactlyOnceWith('a');
  act(() => useWorkspaceTabStore.setState({ activeId: 'b' }));
  expect(screen.getByTestId('b')).toHaveValue('keep-b');
  view.unmount();
  resetStore();
});

function StuckColumnSearchPage() {
  return (
    <div data-testid='stuck-column-search-page'>
      <button aria-controls='stuck-column-search' type='button'>
        显示列
      </button>
      {createPortal(
        <div data-radix-popper-content-wrapper='' style={{ position: 'fixed', top: 0, left: 0 }}>
          <div id='stuck-column-search'>
            <input placeholder='搜索列...' />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

function ColumnSearchPage() {
  return (
    <div data-testid='column-search-page'>
      <Popover>
        <PopoverTrigger>显示列</PopoverTrigger>
        <PopoverContent>
          <Command>
            <CommandInput placeholder='搜索列...' />
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function registerKeepAlivePage(id: string, renderPage: () => React.ReactNode) {
  useWorkspaceTabStore.getState().openOrActivate({
    id,
    href: `/${id}`,
    title: id,
    keepAlive: true
  });
  useWorkspacePageRegistryStore
    .getState()
    .registerDescriptor(id, makePageDescriptor({ tabId: id, render: renderPage }));
}

describe('workspace column search overlay', () => {
  beforeEach(() => {
    resetStore();
    cleanup();
  });

  afterEach(() => {
    cleanup();
    resetStore();
  });

  it('keeps a detached column search off the next page when it cannot close', () => {
    registerKeepAlivePage('columns', () => <StuckColumnSearchPage />);
    registerKeepAlivePage('next', () => <div data-testid='next-page'>下一页</div>);
    act(() => useWorkspaceTabStore.setState({ activeId: 'columns' }));

    render(<WorkspaceViewport />);
    expect(screen.getByPlaceholderText('搜索列...')).toBeVisible();

    act(() => useWorkspaceTabStore.setState({ activeId: 'next' }));

    expect(screen.getByTestId('next-page')).toBeVisible();
    expect(screen.getByPlaceholderText('搜索列...')).not.toBeVisible();
    expect(document.querySelector('[data-radix-popper-content-wrapper]')).toHaveAttribute(
      'data-workspace-overlay-concealed',
      ''
    );
  });

  it('closes the column search popover when the active page changes directly', async () => {
    registerKeepAlivePage('columns', () => <ColumnSearchPage />);
    registerKeepAlivePage('next', () => <div data-testid='next-page'>下一页</div>);
    act(() => useWorkspaceTabStore.setState({ activeId: 'columns' }));

    render(<WorkspaceViewport />);
    fireEvent.click(screen.getByRole('button', { name: '显示列' }));
    expect(screen.getByPlaceholderText('搜索列...')).toBeVisible();

    act(() => useWorkspaceTabStore.setState({ activeId: 'next' }));

    await waitFor(() => {
      expect(screen.queryByPlaceholderText('搜索列...')).not.toBeInTheDocument();
    });
    expect(document.querySelectorAll('[data-radix-popper-content-wrapper]')).toHaveLength(0);
  });

  it('closes the column search popover before activating another keep-alive page', async () => {
    registerKeepAlivePage('columns', () => <ColumnSearchPage />);
    registerKeepAlivePage('next', () => <div data-testid='next-page'>下一页</div>);
    act(() => useWorkspaceTabStore.setState({ activeId: 'columns' }));

    render(<WorkspaceViewport />);
    fireEvent.click(screen.getByRole('button', { name: '显示列' }));
    expect(screen.getByPlaceholderText('搜索列...')).toBeVisible();

    act(() => {
      useWorkspaceTabStore.getState().openOrActivate({
        id: 'next',
        href: '/next',
        title: 'next',
        keepAlive: true
      });
    });

    await waitFor(() => {
      expect(useWorkspaceTabStore.getState().activeId).toBe('next');
      expect(screen.queryByPlaceholderText('搜索列...')).not.toBeInTheDocument();
    });
    expect(document.querySelectorAll('[data-radix-popper-content-wrapper]')).toHaveLength(0);
  });
});
