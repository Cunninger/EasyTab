import { render } from 'preact';
import type { HostMode } from '../../core/types';
import { sendRuntimeMessage } from '../../ui/api';
import { SwitcherApp } from '../../ui/components/SwitcherApp';
import '../../ui/styles.css';

const params = new URLSearchParams(window.location.search);
const hostMode: HostMode = params.get('mode') === 'window' ? 'window' : 'popup';

if (hostMode === 'window') {
  document.body.classList.add('window-mode');
}

const handleClose = () => {
  if (hostMode === 'window') {
    void sendRuntimeMessage({ type: 'CLOSE_FALLBACK_WINDOW' }).finally(() => {
      window.close();
    });
    return;
  }
  window.close();
};

const root = document.getElementById('app');
if (root) {
  render(<SwitcherApp hostMode={hostMode} onRequestClose={handleClose} />, root);
}
