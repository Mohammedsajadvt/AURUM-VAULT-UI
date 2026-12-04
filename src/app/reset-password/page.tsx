import { Suspense } from "react";
import { ResetPasswordView } from "@/components/ResetPasswordView";

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#09090b] flex items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#d4af37] border-t-transparent" />
        </div>
      }
    >
      <ResetPasswordView />
    </Suspense>
  );
}
