"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/login");
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F7F5]">
      <div className="flex flex-col items-center gap-3">
        <img
          src="/affordz-logo.png"
          alt="Affordz"
          className="h-10 w-10 object-contain"
        />
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[#FF5A1F] text-xl animate-spin">
            progress_activity
          </span>
          <span className="text-sm font-medium text-[#6B6667]">Loading Affordz Ops...</span>
        </div>
      </div>
    </div>
  );
}
