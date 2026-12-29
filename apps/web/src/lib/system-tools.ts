export const systemTools = [
  { id: 'javascript', title: 'JavaScript info', description: 'Inspect the language, platform and runtime settings this tab can read.' },
  { id: 'client-hints', title: 'Client hints', description: 'Check which browser brands and platform hints are available without requesting extra details.' },
  { id: 'features', title: 'Feature detection', description: 'Check which web features your browser exposes without requesting permissions.' },
  { id: 'do-not-track', title: 'Do Not Track', description: 'See the tracking preferences this browser advertises, including Global Privacy Control.' },
  { id: 'timezone', title: 'Time zone', description: 'Compare your browser’s local clock, time zone and current UTC offset.' }
] as const;
