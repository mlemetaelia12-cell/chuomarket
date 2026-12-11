import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'ChuoBasket Guardian', description: 'Independent monitoring and incident response for ChuoBasket.' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
