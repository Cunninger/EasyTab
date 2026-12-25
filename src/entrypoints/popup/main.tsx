import { render } from 'preact';
import { useCallback, useEffect, useState } from 'preact/hooks';
import type { HostMode, WindowMessage } from '../../core/types';
import { sendRuntimeMessage } from '../../ui/api';
import { SwitcherApp } from '../../ui/components/SwitcherApp';
import '../../ui/styles.css';

const params = new URLSearchParams(window.location.search);
const hostMode: HostMode = params.get('mode') === 'window' ? 'window' : 'popup';
const isPeekMode = hostMode === 'window' && params.get('peek') === '1';

if (hostMode === 'window') {
  document.body.classList.add('window-mode');
}

function PopupHost() {
  const [stepSignal, setStepSignal] = useState(0);
  const [peekActive, setPeekActive] = useState(isPeekMode);

  useEffect(() => {
    if (!peekActive || typeof chrome === 'undefined' || !chrome.runtime?.onMessage) return;
    const listener = (message: WindowMessage) => {
      if (message?.type === 'STEP_SWITCHER_WINDOW') {
        setStepSignal((s) => s + 1);
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => {
      chrome.runtime.onMessage.removeListener(listener);
    };
  }, [peekActive]);

  const handleClose = useCallback(
    (reason?: 'confirm' | 'cancel' | 'backdrop') => {
      if (peekActive && reason === 'cancel') {
        void sendRuntimeMessage({ type: 'CANCEL_PEEK' }).finally(() => {
          window.close();
        });
        return;
      }
      if (hostMode === 'window') {
        void sendRuntimeMessage({ type: 'CLOSE_FALLBACK_WINDOW' }).finally(() => {
          window.close();
        });
        return;
      }
      window.close();
    },
    [peekActive],
  );

  return (
    <SwitcherApp
      hostMode={hostMode}
      peekMode={peekActive}
      stepSignal={stepSignal}
      onPeekModeChange={(nextPeek) => setPeekActive(nextPeek)}
      onRequestClose={handleClose}
    />
  );
}

const root = document.getElementById('app');
if (root) {
  render(<PopupHost />, root);
}
