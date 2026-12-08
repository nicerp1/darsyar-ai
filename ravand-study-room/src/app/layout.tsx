import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AuthProvider } from '@/lib/auth';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { Toaster } from '@/components/ui';
import './globals.css';

export const metadata: Metadata = {
  title: 'روند | اتاق مطالعه آنلاین RAVAND STUDY ROOM',
  description:
    'پلتفرم فارسی اتاق مطالعه آنلاین با محیط سه‌بعدی، پومودورو، صدای محیطی و مطالعه‌ی گروهی.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body className="min-h-screen">
        {/* پس‌زمینه‌ی تزئینی ثابت */}
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(217,169,79,0.13),transparent)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_85%_110%,rgba(42,51,80,0.5),transparent)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_35%_at_10%_100%,rgba(28,35,56,0.45),transparent)]" />
        </div>

        <AuthProvider>
          <Navbar />
          <main className="mx-auto w-full max-w-7xl px-4 pt-24 pb-16 sm:px-6 lg:px-8">
            {children}
          </main>
          <Footer />
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
