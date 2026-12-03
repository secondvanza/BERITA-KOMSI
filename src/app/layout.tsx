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
    images: [{ url: '/og-default.png', width: 1200, height: 630, alt: 'KOMSI NEWS' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KOMSI NEWS | Portal Informasi KOMSI',
    description: 'Portal berita, kegiatan, prestasi, dan informasi Komunitas Seni.',
    images: ['/og-default.png'],
  },
};

export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="id"><body>{children}</body></html>;
}
