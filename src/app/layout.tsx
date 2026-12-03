import type { Metadata } from 'next';
import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://berita-komsi.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'KOMSI NEWS | Portal Informasi KOMSI',
  description: 'Portal berita, kegiatan, prestasi, dan informasi Komunitas Seni.',
  openGraph: {
    type: 'website',
    siteName: 'KOMSI NEWS',
    title: 'KOMSI NEWS | Portal Informasi KOMSI',
    description: 'Portal berita, kegiatan, prestasi, dan informasi Komunitas Seni.',
    url: siteUrl,
  },
  twitter: {
    card: 'summary',
    title: 'KOMSI NEWS | Portal Informasi KOMSI',
    description: 'Portal berita, kegiatan, prestasi, dan informasi Komunitas Seni.',
  },
};

export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="id"><body>{children}</body></html>;
}
