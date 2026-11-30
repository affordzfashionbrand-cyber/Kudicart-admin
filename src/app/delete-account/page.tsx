import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Delete Account — Affordz",
  description:
    "How to delete your Affordz Customer (com.affordz) or Affordz Driver (com.affordz.driver) account and what personal data is deleted versus retained for statutory compliance.",
};

export default function DeleteAccountPage() {
  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111111]">
      <header className="border-b border-[#E4E0DB] bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-2.5">
            <span className="font-serif text-2xl font-bold tracking-tight text-[#111111]">
              Affordz
            </span>
            <span
              className="inline-block h-2 w-2 rounded-full bg-[#FF5A1F]"
              aria-hidden="true"
            />
            <span className="ml-2 rounded-full bg-[#F4F1EA] px-2.5 py-0.5 text-xs font-medium text-[#6B6667]">
              Account &amp; Data Deletion
            </span>
          </div>
          <nav className="flex items-center gap-4 text-sm font-medium">
            <Link
              href="/privacy-policy"
              className="text-[#6B6667] transition-colors hover:text-[#111111]"
            >
              Privacy Policy
            </Link>
            <Link
              href="/delete-account"
              className="text-[#D94B17] underline decoration-[#FF5A1F]/50 underline-offset-4"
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
              Self-Service &amp; Support Deletion Guide
            </p>
            <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-[#111111] sm:text-4xl">
              Delete Your Affordz Account
            </h1>
            <p className="mt-2 text-sm text-[#6B6667]">
              Applies to both <strong>Affordz</strong> (
              <code className="rounded bg-[#F4F1EA] px-1.5 py-0.5 font-mono text-xs text-[#111111]">
                com.affordz
              </code>
              ) and <strong>Affordz Driver</strong> (
              <code className="rounded bg-[#F4F1EA] px-1.5 py-0.5 font-mono text-xs text-[#111111]">
                com.affordz.driver
              </code>
              ).
            </p>
          </div>

          <div className="mt-8 space-y-8 text-[15px] leading-relaxed text-[#2F3130]">
            <section className="grid gap-5 sm:grid-cols-2">
              <div className="rounded-xl border border-[#E4E0DB] bg-[#F7F7F5] p-5">
                <span className="inline-block rounded-full bg-[#FFF0E8] px-2.5 py-0.5 text-xs font-semibold text-[#D94B17]">
                  Customer App &middot; com.affordz
                </span>
                <h2 className="mt-3 text-lg font-semibold text-[#111111]">
                  In-App Customer Account Deletion
                </h2>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[#4A4647]">
                  <li>Open the <strong>Affordz</strong> app and sign in to your account.</li>
                  <li>
                    Tap the <strong>Account</strong> tab, then open <strong>Settings</strong>.
                  </li>
                  <li>
                    Select <strong>Delete Account</strong> and confirm the permanent deletion
                    dialog.
                  </li>
                  <li>
                    Your session is signed out immediately and your personal profile is anonymized.
                  </li>
                </ol>
              </div>

              <div className="rounded-xl border border-[#E4E0DB] bg-[#F7F7F5] p-5">
                <span className="inline-block rounded-full bg-[#FFF0E8] px-2.5 py-0.5 text-xs font-semibold text-[#D94B17]">
                  Delivery Partner App &middot; com.affordz.driver
                </span>
                <h2 className="mt-3 text-lg font-semibold text-[#111111]">
                  In-App Driver Account Deletion
                </h2>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[#4A4647]">
                  <li>
                    Complete or hand off any active deliveries (deletion is blocked while an order
                    is <code className="font-mono text-xs">ASSIGNED</code>,{" "}
                    <code className="font-mono text-xs">PICKED_UP</code>,{" "}
                    <code className="font-mono text-xs">OUT_FOR_DELIVERY</code>, or{" "}
                    <code className="font-mono text-xs">RETURNING</code>).
                  </li>
                  <li>
                    Open the <strong>Affordz Driver</strong> app and navigate to{" "}
                    <strong>Profile &rarr; Legal &amp; App Info</strong>.
                  </li>
                  <li>
                    Tap <strong>Delete Driver Account</strong> and confirm the permanent deletion
                    prompt.
                  </li>
                  <li>
                    You are taken offline immediately, live GPS coordinates are cleared, and your
                    account is deactivated.
                  </li>
                </ol>
              </div>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-[#111111]">
                What Data Is Deleted vs. Retained
              </h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-[#E4E0DB] p-4">
                  <h3 className="font-semibold text-[#20885A]">
                    Deleted or Anonymized Immediately
                  </h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[#4A4647]">
                    <li>Full name, email address, phone number, and profile avatar.</li>
                    <li>Firebase authentication UID linkage (replaced with a non-recoverable stub).</li>
                    <li>Active FCM push notification device tokens (deactivated).</li>
                    <li>
                      Driver online status, availability timestamp, and live GPS coordinates
                      (latitude, longitude, heading).
                    </li>
                  </ul>
                </div>

                <div className="rounded-lg border border-[#E4E0DB] p-4">
                  <h3 className="font-semibold text-[#111111]">
                    Retained for Statutory &amp; Ledger Compliance
                  </h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[#4A4647]">
                    <li>
                      Historical order records, GST/tax invoices, and Razorpay payment/refund
                      references required under Indian GST and accounting laws.
                    </li>
                    <li>
                      Delivery partner payout, COD settlement, and commission ledger entries.
                    </li>
                    <li>
                      Security and account-deletion audit log entries (recording that deletion
                      occurred without retaining active contact PII).
                    </li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-[#E4BEB3] bg-[#FFF0E8]/60 p-5">
              <h2 className="text-lg font-semibold text-[#111111]">
                No Access to the App? Request Deletion via Support
              </h2>
              <p className="mt-2 text-sm text-[#3A0B00]">
                If you have already uninstalled the app or cannot sign in, send an account deletion
                request from your registered email address (or include your registered 10-digit
                Indian mobile number and app type: Customer or Driver) to:
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
                <a
                  href="mailto:concierge@affordz.in?subject=Affordz%20Account%20Deletion%20Request"
                  className="inline-flex items-center rounded-lg bg-[#FF5A1F] px-4 py-2 font-medium text-white transition-colors hover:bg-[#D94B17]"
                >
                  Email concierge@affordz.in
                </a>
                <span className="text-xs text-[#5B4038]">
                  Privacy escalations:{" "}
                  <a
                    href="mailto:grievance@affordz.in"
                    className="font-medium text-[#D94B17] underline"
                  >
                    grievance@affordz.in
                  </a>{" "}
                  &middot; Processed within 7 business days after ownership verification.
                </span>
              </div>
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
