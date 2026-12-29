export { updated as printGuideUpdated } from './scan-guide';

export const printGuide = {
  prerequisite: 'Only a completed live scan can be printed. A demo cannot be exported.',
  session: 'Use the same tab and browser session where you completed the scan. Reloading the page or opening another tab can leave you without a report to print.',
  empty: 'If you see “No live report in this tab”, choose Review scan options. Read the privacy notice before deciding whether to start a live scan. An empty tab does not mean a saved report was deleted.',
  save: 'Choose Export PDF on the dashboard or Generate PDF Report in the PDF tool. In the new print view, select Save as PDF, then choose the PDF destination and save the file in your browser’s print dialog.',
  local: 'The dashboard and PDF tool build the print view in your browser from the report already in this tab. They do not fetch the report again, upload it or save a new server copy.',
  original: 'A live scan is not saved unless you create a share link. That saves a report on the server. Older print links read the saved scan on demand. Earlier versions saved separate HTML copies on the server. Removal of those copies is unconfirmed.',
  deletion: 'Automatic deletion is unconfirmed. If you saved a report with a share link, BrowserScan cannot guarantee a deletion date. Clearing browser data does not delete server records or revoke report links. There is no self-service deletion.',
  privacy: 'The saved PDF can contain your IP address, location and browser fingerprint. Keep the file private. If you created a share link, anyone with the report ID can read the full saved report without signing in.'
};

export function printGuideMarkdown(origin: string) {
  return [
    '## Printing and saving a report',
    printGuide.prerequisite + ' ' + printGuide.session,
    printGuide.empty,
    '[Review scan options](' + origin + '/) · [PDF Report Generator](' + origin + '/tools/pdf-gen)',
    printGuide.save,
    '## Print privacy and retention',
    printGuide.local,
    printGuide.original,
    printGuide.deletion,
    printGuide.privacy,
    '[Privacy and report access](' + origin + '/knowledge/privacy)'
  ].join('\n\n');
}
