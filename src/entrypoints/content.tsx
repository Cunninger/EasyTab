import { render } from 'preact';
import { createShadowRootUi, type ShadowRootContentScriptUi } from 'wxt/utils/content-script-ui/shadow-root';
import { getOverlayDockAlignment } from '../core/peek';
import { canElementScrollInDirection, hasScrollableOverflow } from '../core/scroll';
import type { ContentMessage, OverlayPeekState, PeekDockMode, SwitcherSnapshot } from '../core/types';
import { sendRuntimeMessage } from '../ui/api';
import { SwitcherApp } from '../ui/components/SwitcherApp';
import '../ui/styles.css';

interface OverlayState {
  ui: ShadowRootContentScriptUi<HTMLElement> | null;
  mountPromise: Promise<void> | null;
  closeRequestedWhileMounting: boolean;
  mounted: boolean;
  stepSignal: number;
  container: HTMLElement | null;
  cleanupListeners: (() => void) | null;
  peekOverlay: boolean;
  dock: PeekDockMode;
  restoreState: OverlayPeekState | undefined;
  initialSnapshot: SwitcherSnapshot | undefined;
  mountKey: number;
}

function findScrollContainer(
  event: Event,
  boundary: HTMLElement,
): HTMLElement | null {
  const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
  for (const node of path) {
    if (node === boundary) break;
    if (node instanceof Element) {
      if (node.classList.contains('et-scroll') || node.classList.contains('et-scroll-x')) {
        return node as HTMLElement;
      }
    }
  }
  return null;
}

export default defineContentScript({
  registration: 'runtime',
  matches: ['http://*/*', 'https://*/*'],
  cssInjectionMode: 'ui',
  async main(ctx) {
    const marker = '__easytab_overlay_initialized__';
    const scope = globalThis as Record<string, unknown>;
    if (scope[marker]) return;
    scope[marker] = true;

    const state: OverlayState = {
      ui: null,
      mountPromise: null,
      closeRequestedWhileMounting: false,
      mounted: false,
      stepSignal: 0,
      container: null,
      cleanupListeners: null,
      peekOverlay: false,
      dock: 'center',
      restoreState: undefined,
      initialSnapshot: undefined,
      mountKey: 0,
    };

    const closeOverlay = () => {
      if (state.mountPromise) {
        state.closeRequestedWhileMounting = true;
      }
      if (!state.mounted && !state.ui) return;
      state.cleanupListeners?.();
      state.cleanupListeners = null;
      if (state.container) {
        render(null, state.container);
      }
      state.ui?.remove();
      state.ui = null;
      state.container = null;
      state.mounted = false;
      state.peekOverlay = false;
      state.restoreState = undefined;
      state.initialSnapshot = undefined;
    };

    const handleRequestClose = (reason?: 'confirm' | 'cancel' | 'backdrop') => {
      const wasPeek = state.peekOverlay;
      closeOverlay();
      if (wasPeek) {
        if (reason === 'cancel') {
          void sendRuntimeMessage({ type: 'CANCEL_OVERLAY_PEEK' }).catch(() => {});
        } else if (reason === 'backdrop') {
          void sendRuntimeMessage({ type: 'CONFIRM_OVERLAY_PEEK' }).catch(() => {});
        }
      }
    };

    const renderIntoContainer = () => {
      if (!state.container) return;
      const isPeek = state.peekOverlay;
      render(
        <div
          style={{
            position: 'fixed',
            inset: '0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: isPeek ? getOverlayDockAlignment(state.dock) : 'center',
            padding: isPeek ? '24px 24px' : '24px 16px',
            backgroundColor: isPeek ? 'transparent' : 'rgba(0, 0, 0, 0.14)',
            pointerEvents: 'auto',
            overscrollBehavior: 'contain',
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              handleRequestClose(isPeek ? 'backdrop' : 'cancel');
            }
          }}
        >
          <SwitcherApp
            key={state.mountKey}
            hostMode="overlay"
            peekMode={isPeek}
            stepSignal={state.stepSignal}
            restoreState={state.restoreState}
            initialSnapshot={state.initialSnapshot}
            onPeekModeChange={(nextPeek, nextDock) => {
              state.peekOverlay = nextPeek;
              state.dock = nextDock;
              renderIntoContainer();
            }}
            onRequestClose={handleRequestClose}
          />
        </div>,
        state.container,
      );
    };

    const openOrStepOverlay = async (
      message: Extract<ContentMessage, { type: 'OPEN_OR_STEP_OVERLAY' }>,
    ) => {
      const nextPeek = Boolean(message.peekOverlay);
      const nextDock: PeekDockMode = message.dock ?? 'center';
      state.closeRequestedWhileMounting = false;

      if (state.mounted && state.container) {
        if (message.restoreState) {
          // Follow-tab transfer onto an already-initialized tab
          state.peekOverlay = nextPeek;
          state.dock = nextDock;
          state.restoreState = message.restoreState;
          state.initialSnapshot = message.initialSnapshot;
          state.mountKey += 1;
        } else {
          state.stepSignal += 1;
        }
        renderIntoContainer();
        return;
      }

      if (state.mountPromise) {
        state.peekOverlay = nextPeek;
        state.dock = nextDock;
        if (message.restoreState) {
          state.restoreState = message.restoreState;
          state.initialSnapshot = message.initialSnapshot;
          state.mountKey += 1;
        } else {
          state.stepSignal += 1;
        }
        await state.mountPromise;
        if (!state.closeRequestedWhileMounting && state.mounted && state.container) {
          renderIntoContainer();
        }
        return;
      }

      state.stepSignal = 0;
      state.peekOverlay = nextPeek;
      state.dock = nextDock;
      state.restoreState = message.restoreState;
      state.initialSnapshot = message.initialSnapshot;
      state.mountKey += 1;

      const task = (async () => {
        const ui = await createShadowRootUi(ctx, {
          name: 'easytab-switcher',
          position: 'overlay',
          anchor: () => document.body ?? document.documentElement,
          zIndex: 2147483647,
          onMount: (uiContainer) => {
            const wrapper = document.createElement('div');
            wrapper.style.position = 'fixed';
            wrapper.style.inset = '0';
            wrapper.style.zIndex = '2147483647';
            wrapper.style.pointerEvents = 'auto';
            wrapper.style.overscrollBehavior = 'contain';

            // Non-passive listeners strictly isolate wheel/touch scroll inside the overlay
            const handleWheel = (e: WheelEvent) => {
              e.stopPropagation();
              const scroller = findScrollContainer(e, wrapper);
              if (scroller && canElementScrollInDirection(scroller, e.deltaX, e.deltaY)) {
                return;
              }
              e.preventDefault();
            };

            const handleTouchMove = (e: TouchEvent) => {
              e.stopPropagation();
              const scroller = findScrollContainer(e, wrapper);
              if (scroller && hasScrollableOverflow(scroller)) {
                return;
              }
              e.preventDefault();
            };

            wrapper.addEventListener('wheel', handleWheel, { passive: false });
            wrapper.addEventListener('touchmove', handleTouchMove, { passive: false });
            state.cleanupListeners = () => {
              wrapper.removeEventListener('wheel', handleWheel);
              wrapper.removeEventListener('touchmove', handleTouchMove);
            };

            uiContainer.appendChild(wrapper);
            state.container = wrapper;
            state.mounted = true;
            renderIntoContainer();
            return wrapper;
          },
          onRemove: (wrapper) => {
            state.cleanupListeners?.();
            state.cleanupListeners = null;
            if (wrapper) render(null, wrapper);
          },
        });
        state.ui = ui;
        ui.mount();
        if (state.closeRequestedWhileMounting) {
          state.closeRequestedWhileMounting = false;
          closeOverlay();
        }
      })();

      state.mountPromise = task;
      try {
        await task;
      } finally {
        if (state.mountPromise === task) {
          state.mountPromise = null;
        }
      }
    };

    chrome.runtime.onMessage.addListener((message: ContentMessage, _sender, sendResponse) => {
      if (!message || typeof message.type !== 'string') return false;
      if (message.type === 'CLOSE_OVERLAY') {
        closeOverlay();
        sendResponse({ ok: true });
        return false;
      }
      if (message.type !== 'OPEN_OR_STEP_OVERLAY') return false;
      void openOrStepOverlay(message)
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false }));
      return true;
    });
  },
});
