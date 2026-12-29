'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, type ComponentProps } from 'react';
import { isReportId } from '@/lib/report-link';

type Props = Omit<ComponentProps<typeof Link>, 'href'> & { href: string };

function isReportPath(path: string) {
  return path === '/report' || path.startsWith('/report/');
}

function SelectedLink({ href, ...props }: Props) {
  const pathname = usePathname();
  const ids = useSearchParams().getAll('id');
  if (!ids.length || !(isReportPath(pathname) || pathname === '/tools/pdf-gen')) {
    return <Link href={href} {...props} />;
  }

  // Only the private report shell handles a saved link. Never prefetch a
  // bearer URL or send its ID to the public PDF guide or an unrelated page.
  const id = ids.length === 1 && isReportId(ids[0]) ? ids[0] : '';
  const destination = href === '/tools/pdf-gen' ? `/report?id=${id}#saved-report` : `${href}?id=${id}`;
  return <Link {...props} href={destination} prefetch={false} referrerPolicy="no-referrer" />;
}

export function ReportNavigationLink(props: Props) {
  if (!isReportPath(props.href) && props.href !== '/tools/pdf-gen') return <Link {...props} />;
  return (
    <Suspense fallback={<Link {...props} prefetch={false} />}>
      <SelectedLink {...props} />
    </Suspense>
  );
}
