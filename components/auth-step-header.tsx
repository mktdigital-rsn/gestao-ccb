import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

export function AuthStepHeader({
  title,
  subtitle,
  onBack,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onBack?: () => void;
}) {
  return (
    <div className="flex items-center gap-4">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Voltar"
          className="rounded-full p-2 transition-colors hover:bg-white/5"
        >
          <ChevronLeft aria-hidden="true" className="size-6 text-white/75" />
        </button>
      )}
      <div className="min-w-0">
        <h2 className="auth-title">{title}</h2>
        {subtitle && <p className="auth-description">{subtitle}</p>}
      </div>
    </div>
  );
}
