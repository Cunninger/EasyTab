import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../core/i18n';
import { getPeekHoverDelayMs, hasPointerMovedBeyondThreshold } from '../../core/peek';
import type {
  DomainGranularity,
  EasyTabSettings,
  GroupLayoutMode,
  HostMode,
  OverlayPeekState,
  OverlayPeekTransferResult,
  PeekDockMode,
  SwitcherSnapshot,
  TabItem,
  ViewMode,
} from '../../core/types';
import { sendRuntimeMessage } from '../api';

export type PeekBannerState =
  | { kind: 'idle' }
  | { kind: 'peeking'; tab: TabItem }
  | { kind: 'skipped-discarded'; tab: TabItem }
  | { kind: 'skipped-restricted'; tab: TabItem }
  | { kind: 'skipped-cross-window'; tab: TabItem };

export interface LiveOverlaySnapshotState {
  viewMode: ViewMode;
  groupLayout: GroupLayoutMode;
  domainGranularity: DomainGranularity;
  selectedSectionId: string | null;
  query: string;
  selectedIndex: number;
  collapsedSections: Record<string, boolean>;
  dock: PeekDockMode;
}

interface UseLivePeekControllerOptions {
  hostMode: HostMode;
  initialPeekMode: boolean;
  restoreState?: OverlayPeekState;
  initialSnapshot?: SwitcherSnapshot;
  settings: EasyTabSettings;
  paused: boolean;
  hasUserNavigatedRef: { current: boolean };
  visibleTabs: readonly TabItem[];
  selectedIndex: number;
  liveOverlayStateRef: { current: LiveOverlaySnapshotState };
  sidebarScrollRef: { current: HTMLElement | null };
  listScrollRef: { current: HTMLDivElement | null };
  onSelectIndex: (idx: number) => void;
  onSettingsUpdated: (nextSettings: EasyTabSettings) => void;
  onHostPeekModeChange?: (enabled: boolean, dock: PeekDockMode) => void;
  showToast: (message: string) => void;
}

export function useLivePeekController({
  hostMode,
  initialPeekMode,
  restoreState,
  initialSnapshot,
  settings,
  paused,
  hasUserNavigatedRef,
  visibleTabs,
  selectedIndex,
  liveOverlayStateRef,
  sidebarScrollRef,
  listScrollRef,
  onSelectIndex,
  onSettingsUpdated,
  onHostPeekModeChange,
  showToast,
}: UseLivePeekControllerOptions) {
  const [activePeekMode, setActivePeekMode] = useState(initialPeekMode);
  useEffect(() => {
    setActivePeekMode(initialPeekMode);
  }, [initialPeekMode]);

  const isOverlayPeek = activePeekMode && hostMode === 'overlay';

  const [peekBanner, setPeekBanner] = useState<PeekBannerState>(() => {
    if (restoreState?.activePeekTabId !== null && restoreState?.activePeekTabId !== undefined) {
      const matched = initialSnapshot?.tabs.find((item) => item.id === restoreState.activePeekTabId);
      if (matched) return { kind: 'peeking', tab: matched };
    }
    return { kind: 'idle' };
  });
  const [ghostActive, setGhostActive] = useState(false);

  const peekTimerRef = useRef<number | null>(null);
  const ghostTimerRef = useRef<number | null>(null);
  const ghostActiveRef = useRef(false);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(restoreState?.pointer ?? null);
  const ghostOriginPointerRef = useRef<{ x: number; y: number } | null>(
    restoreState?.pointer ?? null,
  );
  const lastPeekedTabIdRef = useRef<number | null>(restoreState?.activePeekTabId ?? null);
  const pendingPeekTabIdRef = useRef<number | null>(null);
  const lastAttemptedTabIdRef = useRef<number | null>(restoreState?.activePeekTabId ?? null);
  const hasPeekActivityRef = useRef<boolean>(
    restoreState?.activePeekTabId !== null && restoreState?.activePeekTabId !== undefined,
  );

  ghostActiveRef.current = ghostActive;

  const cancelGhostTimer = useCallback(() => {
    if (ghostTimerRef.current !== null) {
      window.clearTimeout(ghostTimerRef.current);
      ghostTimerRef.current = null;
    }
  }, []);

  const wakeFromGhost = useCallback(() => {
    cancelGhostTimer();
    if (ghostActiveRef.current) {
      setGhostActive(false);
      ghostOriginPointerRef.current = null;
    }
  }, [cancelGhostTimer]);

  const scheduleAutoGhost = useCallback(() => {
    if (
      !isOverlayPeek ||
      !settings.peekAutoGhost ||
      paused ||
      !hasPeekActivityRef.current
    ) {
      return;
    }
    cancelGhostTimer();
    ghostTimerRef.current = window.setTimeout(() => {
      ghostTimerRef.current = null;
      if (lastPointerRef.current) {
        ghostOriginPointerRef.current = { ...lastPointerRef.current };
      }
      setGhostActive(true);
    }, settings.peekGhostDelayMs);
  }, [
    isOverlayPeek,
    settings.peekAutoGhost,
    settings.peekGhostDelayMs,
    paused,
    cancelGhostTimer,
  ]);

  const handleUserActivity = useCallback(() => {
    wakeFromGhost();
    if (hasPeekActivityRef.current) {
      scheduleAutoGhost();
    }
  }, [wakeFromGhost, scheduleAutoGhost]);

  const cancelPendingPeek = useCallback(() => {
    if (peekTimerRef.current !== null) {
      window.clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
      pendingPeekTabIdRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (restoreState?.activePeekTabId !== null && restoreState?.activePeekTabId !== undefined) {
      scheduleAutoGhost();
    }
    return () => {
      cancelPendingPeek();
      cancelGhostTimer();
    };
  }, []);

  const schedulePeekTab = useCallback(
    (tab: TabItem, delayMs: number, explicitIndex?: number) => {
      cancelPendingPeek();
      lastAttemptedTabIdRef.current = tab.id;
      if (tab.id === lastPeekedTabIdRef.current) {
        pendingPeekTabIdRef.current = null;
        if (isOverlayPeek) scheduleAutoGhost();
        return;
      }
      if (settings.peekSkipDiscarded && tab.discarded) {
        pendingPeekTabIdRef.current = null;
        wakeFromGhost();
        setPeekBanner({ kind: 'skipped-discarded', tab });
        return;
      }
      pendingPeekTabIdRef.current = tab.id;
      peekTimerRef.current = window.setTimeout(() => {
        peekTimerRef.current = null;
        if (isOverlayPeek) {
          const live = liveOverlayStateRef.current;
          const state: OverlayPeekState = {
            viewMode: live.viewMode,
            groupLayout: live.groupLayout,
            domainGranularity: live.domainGranularity,
            selectedSectionId: live.selectedSectionId,
            query: live.query,
            selectedIndex: explicitIndex ?? live.selectedIndex,
            collapsedSections: live.collapsedSections,
            sidebarScrollTop: sidebarScrollRef.current?.scrollTop ?? 0,
            listScrollTop: listScrollRef.current?.scrollTop ?? 0,
            activePeekTabId: tab.id,
            dock: live.dock,
            pointer: lastPointerRef.current,
          };
          void sendRuntimeMessage<OverlayPeekTransferResult>({
            type: 'PEEK_OVERLAY_TAB',
            tabId: tab.id,
            windowId: tab.windowId,
            state,
          })
            .then((res) => {
              if (!res.ok) {
                wakeFromGhost();
                if (res.reason === 'restricted') {
                  setPeekBanner({ kind: 'skipped-restricted', tab });
                } else if (res.reason === 'cross-window') {
                  setPeekBanner({ kind: 'skipped-cross-window', tab });
                }
                return;
              }
              lastPeekedTabIdRef.current = tab.id;
              setPeekBanner({ kind: 'peeking', tab });
              scheduleAutoGhost();
            })
            .catch(() => {})
            .finally(() => {
              if (pendingPeekTabIdRef.current === tab.id) {
                pendingPeekTabIdRef.current = null;
              }
            });
          return;
        }

        pendingPeekTabIdRef.current = null;
        lastPeekedTabIdRef.current = tab.id;
        setPeekBanner({ kind: 'peeking', tab });
        void sendRuntimeMessage({
          type: 'PEEK_TAB',
          tabId: tab.id,
          windowId: tab.windowId,
        }).catch(() => {});
      }, delayMs);
    },
    [
      cancelPendingPeek,
      isOverlayPeek,
      settings.peekSkipDiscarded,
      scheduleAutoGhost,
      wakeFromGhost,
      liveOverlayStateRef,
      sidebarScrollRef,
      listScrollRef,
    ],
  );

  useEffect(() => {
    if (
      !activePeekMode ||
      settings.previewTrigger !== 'hover-and-keyboard' ||
      !hasUserNavigatedRef.current ||
      paused
    ) {
      return;
    }
    const tab = visibleTabs[selectedIndex];
    if (tab) {
      hasPeekActivityRef.current = true;
      schedulePeekTab(tab, Math.min(70, getPeekHoverDelayMs(settings.peekDelay)), selectedIndex);
    }
  }, [
    activePeekMode,
    settings.previewTrigger,
    settings.peekDelay,
    paused,
    visibleTabs,
    selectedIndex,
    schedulePeekTab,
    hasUserNavigatedRef,
  ]);

  const handleRowHoverEnter = useCallback(
    (tab: TabItem, flatIndex: number) => {
      onSelectIndex(flatIndex);
      if (!activePeekMode) return;
      hasPeekActivityRef.current = true;
      schedulePeekTab(tab, getPeekHoverDelayMs(settings.peekDelay), flatIndex);
    },
    [activePeekMode, onSelectIndex, schedulePeekTab, settings.peekDelay],
  );

  const handleRowHoverMove = useCallback(
    (tab: TabItem, flatIndex: number) => {
      onSelectIndex(flatIndex);
      if (!activePeekMode) return;
      if (
        tab.id === lastPeekedTabIdRef.current ||
        tab.id === pendingPeekTabIdRef.current ||
        tab.id === lastAttemptedTabIdRef.current
      ) {
        return;
      }
      hasPeekActivityRef.current = true;
      schedulePeekTab(tab, getPeekHoverDelayMs(settings.peekDelay), flatIndex);
    },
    [activePeekMode, onSelectIndex, schedulePeekTab, settings.peekDelay],
  );

  const handleRowHoverLeave = useCallback(() => {
    lastAttemptedTabIdRef.current = null;
    if (activePeekMode) {
      cancelPendingPeek();
    }
  }, [activePeekMode, cancelPendingPeek]);

  const handlePanelMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isOverlayPeek) return;
      const current = { x: e.clientX, y: e.clientY };
      if (ghostActiveRef.current) {
        if (
          !ghostOriginPointerRef.current ||
          hasPointerMovedBeyondThreshold(ghostOriginPointerRef.current, current, 8)
        ) {
          wakeFromGhost();
          scheduleAutoGhost();
        }
      } else if (
        hasPeekActivityRef.current &&
        (!lastPointerRef.current ||
          hasPointerMovedBeyondThreshold(lastPointerRef.current, current, 6))
      ) {
        scheduleAutoGhost();
      }
      lastPointerRef.current = current;
    },
    [isOverlayPeek, wakeFromGhost, scheduleAutoGhost],
  );

  const toggleLivePeek = useCallback(async () => {
    const nextEnabled = settings.previewMode !== 'peek';
    cancelPendingPeek();
    wakeFromGhost();

    try {
      const res = await sendRuntimeMessage<{
        settings: EasyTabSettings;
        peekActive: boolean;
      }>({
        type: 'SET_LIVE_PEEK_ENABLED',
        enabled: nextEnabled,
        hostMode,
      });
      onSettingsUpdated(res.settings);
      setActivePeekMode(res.peekActive);
      onHostPeekModeChange?.(res.peekActive, res.settings.peekDock);
      if (!res.peekActive) {
        hasPeekActivityRef.current = false;
        lastPeekedTabIdRef.current = null;
        pendingPeekTabIdRef.current = null;
        lastAttemptedTabIdRef.current = null;
        setPeekBanner({ kind: 'idle' });
      }
      showToast(t(nextEnabled ? 'toastLivePeekEnabled' : 'toastLivePeekDisabled'));
    } catch (err) {
      showToast(t('toastError', err instanceof Error ? err.message : String(err)));
    }
  }, [
    settings.previewMode,
    cancelPendingPeek,
    wakeFromGhost,
    hostMode,
    onSettingsUpdated,
    onHostPeekModeChange,
    showToast,
  ]);

  return {
    activePeekMode,
    isOverlayPeek,
    peekBanner,
    ghostActive,
    cancelPendingPeek,
    handleRowHoverEnter,
    handleRowHoverMove,
    handleRowHoverLeave,
    handlePanelMouseMove,
    handleUserActivity,
    toggleLivePeek,
  };
}
