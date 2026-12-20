import Link from 'next/link';
import NewsletterForm from '@/components/NewsletterForm';
export default function PublicFooter(){return <footer className="public-footer"><div className="container public-footer-grid">
 <div className="public-footer-about"><Link href="/" className="public-footer-brand">KOMINFO <span>[KOMSI INFO]</span></Link><p>Portal informasi kegiatan, karya, prestasi, dan kabar Komunitas Seni KOMSI.</p><div className="public-footer-links"><Link href="/">Beranda</Link><Link href="/berita">Berita</Link><Link href="/agenda">Agenda</Link><Link href="/tentang-kami">Tentang</Link></div><Link href="/admin/login" className="public-admin-link">Login Admin <span aria-hidden="true">↗</span></Link></div>
 <div className="public-newsletter"><strong>Berlangganan kabar KOMSI</strong><p>Dapatkan informasi terbaru langsung melalui email.</p><NewsletterForm/></div>
 <small className="public-copyright">© {new Date().getFullYear()} KOMINFO [KOMSI INFO]. Seluruh hak cipta dilindungi.</small>
 </div></footer>}
