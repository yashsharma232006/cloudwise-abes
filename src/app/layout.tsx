import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "CloudWise — ABES Cloud Service-Model & Cost Advisor",
  description:
    "Recommend IaaS, PaaS, or SaaS and deployment models, compare 30-day monthly costs on the ABES Cloud rate card, and simulate 24-hour elastic auto-scaling.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <Navbar />
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>
        <footer className="border-t border-slate-200 bg-white mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <p>
              <span className="font-semibold text-slate-700">CloudWise</span> ·
              Problem 2 · ABES Cloud Hackathon 2026 (25VA302)
            </p>
            <p>
              All costs are simulated using the fictional ABES Cloud rate card.
              Zero real billing.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
