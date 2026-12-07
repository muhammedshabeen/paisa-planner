import "./globals.css";

export const metadata = {
  applicationName: "Paisa",
  title: { default: "Paisa · Every rupee, planned.", template: "%s · Paisa" },
  description: "Paisa: every rupee, planned. Your monthly budget, savings and daily spend limit.",
  appleWebApp: { capable: true, title: "Paisa", statusBarStyle: "black-translucent" },
  robots: { index: false, follow: false },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0E1230",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Sora:wght@500;600;700&display=swap"
        />
      </head>
      <body>
        <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
        {children}
      </body>
    </html>
  );
}
