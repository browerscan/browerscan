import type { Page } from '@playwright/test';

/** On macOS WebKit, Option-Tab includes links and buttons in keyboard navigation. */
export function tabToNextControl(page: Page, browserName: string) {
  const key = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  return page.keyboard.press(key);
}
