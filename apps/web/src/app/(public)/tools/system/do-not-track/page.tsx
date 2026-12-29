import { SystemPage, toolMetadata } from '../system-page';

export const metadata = toolMetadata('do-not-track');

export default function DoNotTrackPage() {
  return <SystemPage section="do-not-track" />;
}
