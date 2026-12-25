const RESTRICTED_PROTOCOLS = [
  'chrome:',
  'chrome-extension:',
  'chrome-search:',
  'chrome-untrusted:',
  'edge:',
  'brave:',
  'opera:',
  'vivaldi:',
  'about:',
  'view-source:',
  'devtools:',
  'data:',
  'blob:',
];

const RESTRICTED_HOST_PATHS = [
  'chrome.google.com/webstore',
  'chromewebstore.google.com',
  'microsoftedge.microsoft.com/addons',
];

export function isRestrictedUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl || !rawUrl.trim()) return true;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return true;
  }

  if (RESTRICTED_PROTOCOLS.includes(parsed.protocol)) {
    return true;
  }

  // file:// URLs cannot be injected unless user explicitly enabled "Allow access to file URLs"
  if (parsed.protocol === 'file:') {
    return true;
  }

  const hostAndPath = `${parsed.hostname.toLowerCase()}${parsed.pathname.toLowerCase()}`;
  if (RESTRICTED_HOST_PATHS.some((prefix) => hostAndPath.startsWith(prefix))) {
    return true;
  }

  // Direct PDF viewer pages block content script keyboard control reliably
  if (parsed.pathname.toLowerCase().endsWith('.pdf')) {
    return true;
  }

  return false;
}
