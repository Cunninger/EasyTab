import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  manifest: {
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    permissions: ['tabs', 'tabGroups', 'storage', 'scripting', 'sessions'],
    host_permissions: ['http://*/*', 'https://*/*'],
    action: {
      default_title: '__MSG_extName__',
      default_popup: 'popup.html',
    },
    commands: {
      'toggle-switcher': {
        suggested_key: {
          default: 'Alt+Q',
          mac: 'Alt+Q',
        },
        description: '__MSG_commandToggleSwitcher__',
      },
    },
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
  },
});
