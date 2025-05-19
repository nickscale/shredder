import type { Metadata } from 'next';
import { Lora } from 'next/font/google';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";

const lora = Lora({
  subsets: ['latin'],
  variable: '--font-lora',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'WebSearch Puzzle',
  description: 'Create a word search puzzle from any webpage.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${lora.variable} font-serif antialiased`}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
