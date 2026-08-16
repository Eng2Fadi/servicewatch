import { Button } from "@/components/ui/button";
import { RefreshCw, TriangleAlert } from "lucide-react";

export function QueryErrorState({ title = "البيانات غير متاحة مؤقتًا", description = "تعذر تحميل أحدث بيانات المراقبة. يرجى المحاولة مرة أخرى.", retry, compact = false }: { title?: string; description?: string; retry: () => void; compact?: boolean }) {
  return <div className={`${compact ? "p-8" : "min-h-[58vh] p-8"} grid place-items-center rounded-2xl border border-amber-200 bg-amber-50/65 text-center`}><div className="max-w-sm"><div className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-amber-700"><TriangleAlert className="h-5 w-5" /></div><h2 className="mt-4 font-display text-2xl font-semibold text-emerald-950">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{description}</p><Button variant="outline" onClick={retry} className="mt-5 rounded-xl border-amber-300 bg-white"><RefreshCw className="ml-2 h-4 w-4" />إعادة المحاولة</Button></div></div>;
}
