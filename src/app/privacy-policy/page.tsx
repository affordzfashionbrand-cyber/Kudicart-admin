import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy — Affordz",
  description:
    "Privacy Policy for Affordz Customer (com.affordz) and Affordz Driver Delivery Partner (com.affordz.driver) applications, covering data collection, third-party SDKs, retention, and DPDP Act 2023 grievance redressal.",
};

const LAST_UPDATED = "November 30, 2026";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111111]">
      <header className="border-b border-[#E4E0DB] bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-2.5">
            <img
              src="/affordz-logo.png"
              alt="Affordz"
              className="h-6 w-6 object-contain"
            />
            <span className="font-serif text-2xl font-bold tracking-tight text-[#111111]">
              Affordz
            </span>
            <span
              className="inline-block h-2 w-2 rounded-full bg-[#FF5A1F]"
              aria-hidden="true"
            />
            <span className="ml-2 rounded-full bg-[#F4F1EA] px-2.5 py-0.5 text-xs font-medium text-[#6B6667]">
              Legal &amp; Compliance
            </span>
          </div>
          <nav className="flex items-center gap-4 text-sm font-medium">
            <Link
              href="/privacy-policy"
              className="text-[#D94B17] underline decoration-[#FF5A1F]/50 underline-offset-4"
            >
              Privacy Policy
            </Link>
            <Link
              href="/delete-account"
              className="text-[#6B6667] transition-colors hover:text-[#111111]"
            >
              Delete Account
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-12">
        <article className="rounded-[14px] border border-[#E4E0DB] bg-white p-6 shadow-xs sm:p-10">
          <div className="border-b border-[#E4E0DB] pb-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D94B17]">
              Affordz Marketplace
            </p>
            <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-[#111111] sm:text-4xl">
              Privacy Policy
            </h1>
            <p className="mt-2 text-sm text-[#6B6667]">
              Effective &amp; Last Updated: {LAST_UPDATED} &middot; Applies to{" "}
              <code className="rounded bg-[#F4F1EA] px-1.5 py-0.5 font-mono text-xs text-[#111111]">
                com.affordz
              </code>{" "}
              (Customer App) and{" "}
              <code className="rounded bg-[#F4F1EA] px-1.5 py-0.5 font-mono text-xs text-[#111111]">
                com.affordz.driver
              </code>{" "}
              (Delivery Partner App).
            </p>
          </div>

          <div className="mt-8 space-y-8 text-[15px] leading-relaxed text-[#2F3130]">
            <section>
              <h2 className="text-lg font-semibold text-[#111111]">
                1. Overview &amp; Scope
              </h2>
              <p className="mt-2">
                Affordz (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;) operates the
                Affordz hyperlocal fashion &amp; Try &amp; Buy commerce platform, including the{" "}
                <strong>Affordz Customer App</strong> (Android package{" "}
                <code className="font-mono text-xs">com.affordz</code>) and the{" "}
                <strong>Affordz Driver Delivery Partner App</strong> (Android package{" "}
                <code className="font-mono text-xs">com.affordz.driver</code>). This Privacy Policy
                explains what personal data we collect, why we process it, which service providers
                receive it, how long we retain it, and how you can exercise your rights under the
                Digital Personal Data Protection Act, 2023 (DPDP Act) and the Consumer Protection
                (E-Commerce) Rules, 2020.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-[#111111]">
                2. Information We Collect
              </h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-[#E4E0DB] bg-[#F7F7F5] p-4">
                  <h3 className="font-semibold text-[#111111]">
                    Affordz Customer App (com.affordz)
                  </h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[#4A4647]">
                    <li>
                      <strong>Account &amp; Profile:</strong> Phone number (OTP verification),
                      name, optional email address, and profile photo.
                    </li>
                    <li>
                      <strong>Delivery Addresses &amp; Foreground Location:</strong> Saved street
                      addresses, recipient contact details, and foreground GPS coordinates used
                      only when pinning or selecting a delivery address.
                    </li>
                    <li>
                      <strong>Order &amp; Try &amp; Buy Records:</strong> Cart items, order status,
                      GST invoice requests, Try &amp; Buy keep/return selections, and support
                      tickets.
                    </li>
                    <li>
                      <strong>Device &amp; Notification Tokens:</strong> Firebase Cloud Messaging
                      (FCM) push token for real-time order, dispatch, and delivery alerts.
                    </li>
                  </ul>
                </div>

                <div className="rounded-lg border border-[#E4E0DB] bg-[#F7F7F5] p-4">
                  <h3 className="font-semibold text-[#111111]">
                    Affordz Driver App (com.affordz.driver)
                  </h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[#4A4647]">
                    <li>
                      <strong>Identity &amp; KYC Verification:</strong> Full name, phone number,
                      date of birth, PAN card, masked Aadhaar number, Driving Licence, Vehicle RC,
                      and verification selfie.
                    </li>
                    <li>
                      <strong>Foreground &amp; Background Location:</strong> Precise GPS
                      coordinates collected while online at an assigned hub and during active
                      deliveries (from <code className="font-mono text-xs">PICKED_UP</code> through{" "}
                      <code className="font-mono text-xs">OUT_FOR_DELIVERY</code> /{" "}
                      <code className="font-mono text-xs">RETURNING</code>). Live tracking stops
                      automatically when an order reaches{" "}
                      <code className="font-mono text-xs">DELIVERED</code>,{" "}
                      <code className="font-mono text-xs">CANCELLED</code>, or{" "}
                      <code className="font-mono text-xs">FAILED</code>, or when you go offline.
                    </li>
                    <li>
                      <strong>Operational &amp; Payout Data:</strong> Shift attendance, delivery
                      completion logs, COD cash-in-hand, and payout ledger entries.
                    </li>
                    <li>
                      <strong>Device &amp; Notification Tokens:</strong> FCM push tokens for
                      assignment offers and operational updates.
                    </li>
                  </ul>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-[#111111]">
                3. Third-Party SDKs &amp; Infrastructure Processors
              </h2>
              <p className="mt-2">
                We share only the minimum data required with trusted processors to operate the
                platform. We do not sell personal data or use third-party advertising trackers.
              </p>
              <div className="mt-3 overflow-x-auto rounded-lg border border-[#E4E0DB]">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="bg-[#F4F1EA] text-xs font-semibold uppercase tracking-wide text-[#5B4038]">
                    <tr>
                      <th className="px-4 py-3">Provider</th>
                      <th className="px-4 py-3">Purpose</th>
                      <th className="px-4 py-3">Data Processed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E0DB]">
                    <tr>
                      <td className="px-4 py-3 font-medium text-[#111111]">
                        Firebase Authentication &amp; FCM
                      </td>
                      <td className="px-4 py-3">Phone OTP sign-in &amp; push notifications</td>
                      <td className="px-4 py-3 text-[#4A4647]">
                        Phone number, Firebase UID, device push tokens
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-[#111111]">
                        Google Maps Platform
                      </td>
                      <td className="px-4 py-3">
                        Address pinpointing, geocoding &amp; delivery routing
                      </td>
                      <td className="px-4 py-3 text-[#4A4647]">
                        Address queries, delivery coordinates, driver route coordinates
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-[#111111]">Razorpay</td>
                      <td className="px-4 py-3">
                        Online checkout payments, UPI/cards &amp; refunds
                      </td>
                      <td className="px-4 py-3 text-[#4A4647]">
                        Order amount, payment reference IDs, billing phone/email (Affordz never
                        stores raw card/UPI credentials)
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-[#111111]">
                        Supabase PostgreSQL &amp; Storage
                      </td>
                      <td className="px-4 py-3">
                        Core database hosting &amp; encrypted KYC/delivery verification media
                      </td>
                      <td className="px-4 py-3 text-[#4A4647]">
                        Account records, orders, ledger entries, KYC document images, Try &amp; Buy
                        handover/return verification photos
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-[#111111]">Cloudinary</td>
                      <td className="px-4 py-3">Product catalog &amp; storefront media CDN</td>
                      <td className="px-4 py-3 text-[#4A4647]">
                        Storefront images and user-uploaded profile media where applicable
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-[#111111]">
                4. Data Security &amp; Retention
              </h2>
              <p className="mt-2">
                All API traffic is encrypted in transit over HTTPS/TLS, and authentication is
                verified server-side via Firebase Admin SDK and role-based access controls. We
                retain active account data for as long as your account remains active. Upon account
                deletion, personal profile identifiers (name, phone number, email, avatar, saved
                addresses, live GPS coordinates, and device push tokens) are deleted or
                irreversibly anonymized immediately. Completed financial, GST/tax invoice, payment
                reconciliation, and delivery payout ledger records are retained for statutory
                periods mandated under Indian tax and commercial law, dissociated from your active
                profile identifiers.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-[#111111]">
                5. Account Deletion &amp; User Rights
              </h2>
              <p className="mt-2">
                Both Affordz Customer and Affordz Driver users can request immediate self-service
                account deletion directly inside the mobile apps or via our web instructions page.
                Visit{" "}
                <Link
                  href="/delete-account"
                  className="font-medium text-[#D94B17] underline underline-offset-2 hover:text-[#FF5A1F]"
                >
                  https://affordz.com/delete-account
                </Link>{" "}
                for step-by-step instructions or to submit a deletion request via support.
              </p>
            </section>

            <section className="rounded-xl border border-[#E4BEB3] bg-[#FFF0E8]/60 p-5">
              <h2 className="text-lg font-semibold text-[#111111]">
                6. Grievance Officer &amp; Statutory Contact (DPDP Act 2023 &amp; Consumer
                Protection E-Commerce Rules 2020)
              </h2>
              <p className="mt-2 text-sm text-[#3A0B00]">
                In accordance with the Digital Personal Data Protection Act, 2023 and the Consumer
                Protection (E-Commerce) Rules, 2020, you may contact our designated Grievance
                Officer for privacy inquiries, data correction/erasure requests, or complaints:
              </p>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-semibold text-[#111111]">Grievance Officer Email</dt>
                  <dd>
                    <a
                      href="mailto:grievance@affordz.in"
                      className="font-medium text-[#D94B17] underline underline-offset-2"
                    >
                      grievance@affordz.in
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#111111]">Customer &amp; Partner Support</dt>
                  <dd>
                    <a
                      href="mailto:concierge@affordz.in"
                      className="font-medium text-[#D94B17] underline underline-offset-2"
                    >
                      concierge@affordz.in
                    </a>
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-[#5B4038]">
                Grievance acknowledgments are issued within 48 hours and resolved within the
                statutory timeline prescribed under applicable Indian law.
              </p>
            </section>
          </div>
        </article>
      </main>

      <footer className="border-t border-[#E4E0DB] bg-white py-6">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-5 text-xs text-[#6B6667] sm:px-8">
          <p>&copy; {new Date().getFullYear()} Affordz. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/privacy-policy" className="hover:text-[#111111]">
              Privacy Policy
            </Link>
            <Link href="/delete-account" className="hover:text-[#111111]">
              Account Deletion
            </Link>
            <a href="mailto:concierge@affordz.in" className="hover:text-[#111111]">
              concierge@affordz.in
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
