import type { Metadata } from 'next';
// import { Geist, Geist_Mono } from 'next/font/google';
import Navbar from '@/component/Navbar';

import './globals.css';

// const geistSans = Geist({
//   variable: '--font-geist-sans',
//   subsets: ['latin'],
// });

// const geistMono = Geist_Mono({
//   variable: '--font-geist-mono',
//   subsets: ['latin'],
// });

export const metadata: Metadata = {
  title: 'Serveur Web Adaptatif',
  description: 'IUT of Bordeaux, CS Departement made by Student',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="fr" className="bg-[#8C8C8C]">
      <body className="min-h-screen flex flex-col bg-background">
        <Navbar />
        {children}
      </body>
    </html>
  );
}
