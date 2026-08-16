import { QueryErrorState } from "@/components/QueryErrorState";
import { trpc } from "@/lib/trpc";
import { Activity, CheckCircle2, CircleAlert, ExternalLink } from "lucide-react";

function uptime(results: Array<{ state: string }>) {
  return results.length ? `${((results.filter(item => item.state === "up").length / results.length) * 100).toFixed(2)}%` : "—";
}

function stateLabel(state: string) {
  return state === "up" ? "تعمل" : state === "down" ? "متوقفة" : "قيد الانتظار";
}

export default function PublicStatusPage({ slug }: { slug: string }) {
  const status = trpc.statusPages.publicBySlug.useQuery({ slug });
  if (status.isLoading) return <div className="grid min-h-screen place-items-center bg-[#f5f8f6] text-sm text-emerald-800">يجري تحميل الحالة العامة…</div>;
  if (status.isError) return <main className="min-h-screen bg-[#f5f8f6] p-6"><QueryErrorState title="الحالة الحية غير متاحة مؤقتًا" description="تعذر تحميل أحدث معلومات التوفر. يرجى المحاولة بعد قليل." retry={() => status.refetch()} /></main>;
  if (!status.data) return <div className="grid min-h-screen place-items-center bg-[#f5f8f6] p-6 text-center"><div><CircleAlert className="mx-auto h-7 w-7 text-amber-600" /><h1 className="mt-4 font-display text-3xl font-semibold text-emerald-950">صفحة الحالة غير متاحة</h1><p className="mt-2 text-sm text-slate-500">هذه الصفحة غير موجودة أو غير منشورة حاليًا.</p></div></div>;

  const { page, services, serviceHistory } = status.data;
  const healthy = services.length > 0 && services.every(item => item.service.state === "up");
  return <main className="min-h-screen bg-[#f5f8f6] px-5 py-10 text-slate-800"><div className="mx-auto max-w-4xl">
    <header className="flex flex-col gap-6 border-b border-emerald-950/10 pb-8 sm:flex-row sm:items-start sm:justify-between">
      <div><div className="flex items-center gap-2 text-emerald-800"><span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-900 text-white"><Activity className="h-4 w-4" /></span><span className="text-xs font-bold tracking-[0.2em]">حالة ServiceWatch</span></div><h1 className="mt-5 font-display text-4xl font-semibold tracking-tight text-emerald-950">{page.title}</h1>{page.description && <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{page.description}</p>}</div>
      <div className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${healthy ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"}`}>{healthy ? <CheckCircle2 className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}{healthy ? "جميع الأنظمة تعمل" : services.length ? "تم رصد تعطل في خدمة" : "لا توجد خدمات منشورة"}</div>
    </header>
    <section className="mt-8 overflow-hidden rounded-2xl border border-emerald-950/10 bg-white shadow-[0_18px_45px_-35px_rgba(5,54,42,.4)]">
      {services.length ? services.map(item => { const history = serviceHistory.find(entry => entry.serviceId === item.service.id); const current = item.service.state; return <article key={item.service.id} className="border-b border-emerald-950/8 p-5 last:border-0"><div className="flex flex-col gap-4 sm:flex-row sm:items-center"><div className={`h-2.5 w-2.5 shrink-0 rounded-full ${current === "up" ? "bg-emerald-500" : current === "down" ? "bg-rose-500" : "bg-amber-400"}`} /><div className="flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-emerald-950">{item.service.name}</h2><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider ${current === "up" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{stateLabel(current)}</span></div><p className="mt-1 text-sm text-slate-500">مراقبة {item.service.monitorType.toUpperCase()}</p></div><div className="flex gap-5 text-sm"><div><p className="text-[10px] font-bold tracking-wider text-slate-400">توفر 90 يومًا</p><p className="mt-1 font-semibold text-emerald-950">{uptime(history?.results || [])}</p></div><div><p className="text-[10px] font-bold tracking-wider text-slate-400">آخر فحص</p><p className="mt-1 font-semibold text-emerald-950">{item.service.lastCheckedAt ? new Date(item.service.lastCheckedAt).toLocaleString("ar") : "قيد الانتظار"}</p></div></div></div>{history?.results.length ? <div className="mt-4 flex gap-1" dir="ltr">{history.results.slice(-48).map((result, index) => <span key={`${result.checkedAt}-${index}`} title={`${stateLabel(result.state)} · ${new Date(result.checkedAt).toLocaleString("ar")}`} className={`h-7 flex-1 rounded-sm ${result.state === "up" ? "bg-emerald-400" : result.state === "down" ? "bg-rose-400" : "bg-amber-300"}`} />)}</div> : null}</article>; }) : <div className="p-10 text-center text-sm text-slate-500">لا توجد خدمات عامة مضافة إلى صفحة الحالة هذه بعد.</div>}
    </section>
    <footer className="mt-7 flex items-center justify-between text-xs text-slate-400"><span>تُحدَّث من فحوصات المراقبة الحية</span><span className="flex items-center gap-1">بواسطة ServiceWatch <ExternalLink className="h-3 w-3" /></span></footer>
  </div></main>;
}
