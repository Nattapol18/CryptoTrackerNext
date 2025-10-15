import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata = {
  title: 'Crypto Tracker - ติดตามราคา Cryptocurrency',
  description: 'ติดตามราคา Bitcoin, Ethereum และ Crypto อื่นๆ แบบเรียลไทม์',
}

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body className={inter.className}>{children}</body>
    </html>
  )
}