export const brand = 'BrowserScan';
export const homeTitle = 'BrowserScan — Public IP, browser fingerprint and trust score';
export const overview = 'BrowserScan shows the public IP your browser uses to reach this site. A separate live scan checks browser fingerprints, network signals and WebRTC leaks.';
export const updated = '2026-12-29';
export const scanNotice = 'A scan sends your IP address and browser readings to BrowserScan, and your IP to lookup and WebRTC services. The result stays in this tab. We save a report only if you create a share link.';
export const demoNotice = 'The demo makes no measurements. Sample data only.';

export const guide = [
  {
    title: 'What does this IP show?',
    text: 'Your browser asks this site’s Cloudflare edge for the address it sees. The page keeps the reading in memory. Copy IP copies just the address. Hide IP conceals it on this dashboard. After switching networks or VPNs, choose Refresh IP. A failed check tells you nothing about your current address.'
  },
  {
    title: 'Why do I see only one address?',
    text: 'The request used either IPv4 or IPv6. It cannot tell you whether the other one works. HTTP and TLS describe this connection. Browser and platform labels come from the user agent and can be inaccurate. Your time zone is read in the page and is not sent unless you start a scan. Browsers send their languages with every request. IP Lookup sends an address to a provider only when you submit the form.'
  },
  {
    title: 'Which option should I choose?',
    text: 'Choose View labeled demo to learn how the report works. For your own results, open this page in the browser you want to check. Choose Start live scan if you agree to send the data described above. The result is not saved unless you create a share link. You can read this guide without JavaScript. The interactive options require JavaScript.'
  },
  {
    title: 'How do I read the score?',
    text: 'A browser fingerprint combines signals such as screen size, language and graphics settings. The score starts at 100. Network risks, WebRTC leaks and conflicting signals can lower it. A high score cannot prove anonymity. If a check has no result, treat it as unknown.'
  },
  {
    title: 'What can an assistant do?',
    text: 'An assistant can explain the steps and what a warning means. It cannot measure your browser or IP from a conversation, run a fingerprint scan for you or retrieve a hidden report. Optional AI chat sends your question and recent messages to OpenRouter and its model provider. It does not attach your report or its ID.'
  },
  {
    title: 'Where is my previous report?',
    text: 'The recent checks list keeps the last five results in this tab until you clear them, reload or close it. If you created a link, use that link. The latest-report address no longer uses a shared IP to select a scan. A link opens a separate saved result only when you choose to view it. A demo cannot recover a report.'
  },
  {
    title: 'How can I share a finding safely?',
    text: 'Use Copy summary in your result. It lists the findings and leaves out addresses, hashes and links. Do not post a report link in public. A report link can grant access without a password. Clearing browser data does not remove the saved report, revoke its link or delete separate print copies.'
  },
  {
    title: 'What if a scan fails?',
    text: 'An interrupted scan saves no report. If the service is busy, wait before trying again. Use the demo if you only need an example.'
  }
];
