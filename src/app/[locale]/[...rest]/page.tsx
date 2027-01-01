import { redirect, notFound } from 'next/navigation';

const retiredShortcuts = ['upload-notes', 'lost-found', 'rooms'] as const;

export default async function RouteShortcutPage({
  params,
}: {
  params: Promise<{ locale: string; rest: string[] }>;
}) {
  const { locale, rest } = await params;
  if (rest.length === 1 && retiredShortcuts.includes(rest[0] as (typeof retiredShortcuts)[number])) {
    redirect(`/${locale}`);
  }
  notFound();
}
