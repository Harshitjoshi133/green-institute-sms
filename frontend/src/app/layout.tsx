import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Green Institute Portal | Admin & Staff Management",
    template: "%s | Green Institute Portal",
  },
  description:
    "Internal Admin and Staff Management Portal for The Green Institute — Students, Fees, Leads, and Role-Based Access Control.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
