import './globals.css';

export const metadata = {
  title: 'Turn Left · Job Tracker',
  description: 'Job management and weekly tracker for Turn Left Media',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
