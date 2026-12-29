import { SystemPage, toolMetadata } from '../system-page';

export const metadata = toolMetadata('timezone');

export default function TimezonePage() {
  return <SystemPage section="timezone" />;
}
