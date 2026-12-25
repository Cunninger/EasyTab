import { render } from 'preact';
import { createShadowRootUi, type ShadowRootContentScriptUi } from 'wxt/utils/content-script-ui/shadow-root';
import { canElementScrollInDirection, hasScrollableOverflow } from '../core/scroll';
import type { ContentMessage } from '../core/types';
import { SwitcherApp } from '../ui/components/SwitcherApp';
import '../ui/styles.css';

interface OverlayState {
  ui: ShadowRootContentScriptUi<HTMLElement> | null;
  mounted: boolean;
  stepSignal: number;
  container: HTMLElement | null;
  cleanupListeners: (() => void) | null;
}

function findScrollContainer(
  event: Event,
  boundary: HTMLElement,
): HTMLElement | null {
  const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
  for (const node of path) {
    if (node === boundary) break;
    if (node instanceof HTMLElement) {
      if (node.classList.contains('et-scroll') || node.classList.contains('et-scroll-x')) {
        return node;
      }
    }
  }
  return null;
}

export default defineContentScript({
  matches: ['<all_urls>'],
  cssInjectionMode: 'ui',
  async main(ctx) {
    const marker = '__easytab_overlay_initialized__';
    const scope = globalThis as Record<string, unknown>;
    if (scope[marker]) return;
    scope[marker] = true;

    const state: OverlayState = {
      ui: null,
      mounted: false,
      stepSignal: 0,
      container: null,
      cleanupListeners: null,
    };

    const closeOverlay = () => {
      if (!state.mounted) return;
      state.cleanupListeners?.();
      state.cleanupListeners = null;
      if (state.container) {
        render(null, state.container);
      }
      state.ui?.remove();
      state.ui = null;
      state.container = null;
      state.mounted = false;
    };

    const renderIntoContainer = () => {
      if (!state.container) return;
      render(
        <div
          style={{
            position: 'fixed',
            inset: '0',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            paddingTop: '11vh',
            paddingLeft: '16px',
            paddingRight: '16px',
            backgroundColor: 'rgba(0, 0, 0, 0.14)',
            pointerEvents: 'auto',
            overscrollBehavior: 'contain',
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              closeOverlay();
            }
          }}
        >
          <SwitcherApp
            hostMode="overlay"
            stepSignal={state.stepSignal}
            onRequestClose={closeOverlay}
          />
        </div>,
        state.container,
      );
    };

    const openOrStepOverlay = async () => {
      if (state.mounted && state.container) {
        state.stepSignal += 1;
        renderIntoContainer();
        return;
      }

      state.stepSignal = 0;
      state.ui = await createShadowRootUi(ctx, {
        name: 'easytab-switcher',
        position: 'overlay',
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
      state.ui.mount();
    };

    chrome.runtime.onMessage.addListener((message: ContentMessage, _sender, sendResponse) => {
      if (message?.type !== 'OPEN_OR_STEP_OVERLAY') return false;
      void openOrStepOverlay()
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false }));
      return true;
    });
  },
});
