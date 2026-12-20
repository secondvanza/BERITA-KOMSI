import type { Metadata } from 'next';
import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://berita-komsi.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'KOMINFO [KOMSI INFO] | Portal Informasi KOMSI',
  description: 'Portal berita, kegiatan, prestasi, dan informasi Komunitas Seni.',
  openGraph: {
    type: 'website',
    siteName: 'KOMINFO [KOMSI INFO]',
    title: 'KOMINFO [KOMSI INFO] | Portal Informasi KOMSI',
    description: 'Portal berita, kegiatan, prestasi, dan informasi Komunitas Seni.',
    url: siteUrl,
  },
  twitter: {
    card: 'summary',
    title: 'KOMINFO [KOMSI INFO] | Portal Informasi KOMSI',
    description: 'Portal berita, kegiatan, prestasi, dan informasi Komunitas Seni.',
  },
};

export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="id"><body>{children}</body></html>;
}
