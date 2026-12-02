// ─── V2 page lifecycle types ───

export type WorkspaceTabId = string;

export interface WorkspaceTab {
  id: WorkspaceTabId;
  href: string;
  title: string;
  closable: boolean;
  keepAlive: boolean;
  lastVisitedAt: number;
  /** 仅刷新页面实例时递增，普通 tab 切换保持不变。 */
  renderVersion?: number;
  /** 页面实例标识，替换页签地址时保持不变。 */
  instanceKey?: string;
}

export interface WorkspaceTabSnapshot {
  tabs: WorkspaceTab[];
  activeId: WorkspaceTabId | null;
  openedOrder: WorkspaceTabId[];
}

export interface WorkspaceTabOpenInput {
  id: WorkspaceTabId;
  href: string;
  title: string;
  closable?: boolean;
  keepAlive?: boolean;
}

// ─── Boundary & lifecycle types ───

export interface WorkspacePageBoundaryProps {
  tabId?: string;
  initialTitle?: string;
  /**
   * @deprecated Prefer route metadata `workspace.keepAlive`.
   * Kept as a compatibility fallback for legacy or non-route callers.
   */
  keepAlive?: boolean;
  /**
   * @deprecated Prefer route metadata `workspace.closable`.
   * Kept as a compatibility fallback for legacy or non-route callers.
   */
  closable?: boolean;
  /**
   * Workspace-on tree registered into ActivityHost.
   * Business pages should pass the Screen component that owns PageContainer.
   */
  render: () => React.ReactNode;
  /**
   * Workspace-off direct route tree. Use this when render wraps the actual
   * route body in a workspace Screen shell, while disabled mode should render
   * the body directly.
   */
  renderWhenDisabled?: () => React.ReactNode;
  errorFallback?: React.ReactNode;
}

export interface WorkspacePageLifecyclePatch {
  title?: string;
  dirty?: boolean;
  protectWorkspaceLeave?: boolean;
  closeGuard?: (context: {
    tabId: string;
    reason: 'close-current' | 'close-other' | 'close-all' | 'refresh';
  }) => boolean | Promise<boolean>;
}

export interface UseWorkspacePageResult {
  active: boolean;
  tabId: string;
  updateLifecycle: (patch: WorkspacePageLifecyclePatch) => void;
}

export interface WorkspacePageLifecycle {
  title: string;
  dirty: boolean;
  protectWorkspaceLeave?: boolean;
  closeGuard?: (context: {
    tabId: string;
    reason: 'close-current' | 'close-other' | 'close-all' | 'refresh';
  }) => boolean | Promise<boolean>;
}

export interface WorkspacePageDescriptor {
  tabId: WorkspaceTabId;
  initialTitle: string;
  keepAlive: boolean;
  closable: boolean;
  /** URL snapshot represented by the registered render callback. */
  renderKey?: string;
  render: () => React.ReactNode;
  errorFallback?: React.ReactNode;
}
