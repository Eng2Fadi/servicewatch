import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { QueryErrorState } from "@/components/QueryErrorState";
import { Activity, ArrowRight, Check, Clock3, Plus, TriangleAlert } from "lucide-react";
import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { useLocation } from "wouter";

const chartConfig = { response: { label: "زمن الاستجابة", color: "#047857" } } satisfies ChartConfig;

function formatUptime(value: number | null | undefined) { return value === null || value === undefined ? "—" : `${value.toFixed(2)}%`; }
function statusClass(state: string) { return state === "up" ? "bg-emerald-100 text-emerald-800" : state === "down" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"; }

export default function Home() {
  const [, navigate] = useLocation();
  const overview = trpc.dashboard.overview.useQuery({ windowHours: 24 });
  const data = overview.data;
  const responseData = data?.services.flatMap(item => item.history.map(point => ({ at: new Date(point.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), response: point.responseTimeMs ?? 0 }))).slice(-30) ?? [];

  if (overview.isError) return <QueryErrorState retry={() => overview.refetch()} />;

  return <div className="mx-auto max-w-[1500px] space-y-7">
    <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
      <div><p className="text-xs font-bold tracking-[0.2em] text-emerald-700">العمليات الحية</p><h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-emerald-950">كل ما يهمك، <span className="text-emerald-700">يعمل باستمرار.</span></h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">نظرة مركزة على التوفر وأداء الخدمات وما يحتاج إلى انتباهك.</p></div>
      <Button onClick={() => navigate("/services")} className="h-11 rounded-xl bg-emerald-800 px-5 text-white hover:bg-emerald-900"><Plus className="ml-2 h-4 w-4" />إضافة خدمة</Button>
    </header>

    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[
        { label: "الخدمات السليمة", value: data ? `${data.summary.healthyServices}/${data.summary.activeServices}` : "—", icon: Check, note: "تعمل حاليًا", tone: "emerald" },
        { label: "توفر 24 ساعة", value: formatUptime(data?.summary.overallUptimePercent), icon: Activity, note: "من الفحوصات المكتملة", tone: "teal" },
        { label: "متوسط الاستجابة", value: data?.summary.averageResponseTimeMs ? `${data.summary.averageResponseTimeMs} مللي ثانية` : "—", icon: Clock3, note: "للفحوصات الناجحة فقط", tone: "sky" },
        { label: "تحتاج انتباهًا", value: String(data?.summary.downServices ?? 0), icon: TriangleAlert, note: "خدمات متوقفة حاليًا", tone: "rose" },
      ].map(item => <Card key={item.label} className="overflow-hidden rounded-2xl border-emerald-950/8 bg-white shadow-[0_12px_35px_-28px_rgba(5,54,42,.35)]"><CardContent className="p-5"><div className="flex items-start justify-between"><p className="text-sm font-medium text-slate-500">{item.label}</p><div className={`grid h-9 w-9 place-items-center rounded-xl ${item.tone === "rose" ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-700"}`}><item.icon className="h-4 w-4" /></div></div><p className="mt-5 font-display text-3xl font-semibold tracking-tight text-emerald-950">{item.value}</p><p className="mt-1 text-xs text-slate-400">{item.note}</p></CardContent></Card>)}
    </section>

    <section className="grid gap-5 xl:grid-cols-[1.4fr_.85fr]">
      <Card className="rounded-2xl border-emerald-950/8 bg-white shadow-[0_12px_35px_-28px_rgba(5,54,42,.35)]"><CardContent className="p-6"><div className="flex items-center justify-between"><div><p className="font-display text-xl font-semibold text-emerald-950">زمن الاستجابة</p><p className="mt-1 text-sm text-slate-500">أحدث الفحوصات الناجحة للخدمات المراقبة.</p></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">آخر 24 ساعة</span></div>{responseData.length ? <ChartContainer config={chartConfig} className="mt-6 h-64 w-full"><AreaChart data={responseData}><defs><linearGradient id="responseGradient" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#047857" stopOpacity={0.22} /><stop offset="100%" stopColor="#047857" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} strokeDasharray="3 3" /><XAxis dataKey="at" axisLine={false} tickLine={false} minTickGap={40} /><YAxis axisLine={false} tickLine={false} width={34} /><Tooltip contentStyle={{ borderRadius: 12, borderColor: "#d7e5de" }} /><Area type="monotone" dataKey="response" stroke="#047857" strokeWidth={2.5} fill="url(#responseGradient)" /></AreaChart></ChartContainer> : <div className="mt-6 grid h-64 place-items-center rounded-xl border border-dashed border-emerald-950/15 bg-[#f7faf8] text-center"><div><Activity className="mx-auto h-5 w-5 text-emerald-700" /><p className="mt-2 text-sm font-semibold text-emerald-950">لا توجد قياسات بعد</p><p className="mt-1 text-xs text-slate-500">أضف خدمة وشغّل أول فحص للبدء.</p></div></div>}</CardContent></Card>
      <Card className="rounded-2xl border-emerald-950/8 bg-[#123b31] text-white shadow-[0_18px_40px_-28px_rgba(5,54,42,.55)]"><CardContent className="p-6"><p className="text-xs font-bold tracking-[0.2em] text-emerald-200">أحدث الحوادث</p><h2 className="mt-2 font-display text-2xl font-semibold">السجل أمامك دائمًا.</h2><div className="mt-6 space-y-4">{data?.incidents.length ? data.incidents.slice(0, 3).map(item => <div key={item.incident.id} className="border-b border-white/10 pb-3 last:border-0"><div className="flex items-center justify-between gap-3"><p className="truncate text-sm font-semibold">{item.service.name}</p><span className="text-[10px] tracking-wider text-emerald-200">{item.incident.state === "open" ? "مفتوحة" : "تمت المعالجة"}</span></div><p className="mt-1 text-xs text-emerald-50/60">بدأت في {new Date(item.incident.startedAt).toLocaleString("ar")}</p></div>) : <p className="text-sm leading-6 text-emerald-50/65">لم تُسجّل أي حوادث بعد. سيظهر سجل الأحداث هنا عند تغيّر حالة أي خدمة.</p>}</div><button onClick={() => navigate("/incidents")} className="mt-6 flex items-center gap-2 text-sm font-semibold text-emerald-100 hover:text-white">عرض سجل الحوادث <ArrowRight className="h-4 w-4" /></button></CardContent></Card>
    </section>

    <section><div className="mb-3 flex items-end justify-between"><div><p className="font-display text-2xl font-semibold text-emerald-950">Service fleet</p><p className="mt-1 text-sm text-slate-500">Latest availability and 24-hour measurement context.</p></div><button onClick={() => navigate("/services")} className="hidden items-center gap-1 text-sm font-semibold text-emerald-800 sm:flex">Manage services <ArrowRight className="h-4 w-4" /></button></div><div className="overflow-hidden rounded-2xl border border-emerald-950/8 bg-white">{overview.isLoading ? <div className="p-8 text-sm text-slate-500">Loading live monitoring data…</div> : data?.services.length ? data.services.map(item => <div key={item.service.id} className="grid gap-3 border-b border-emerald-950/7 px-5 py-4 last:border-0 md:grid-cols-[1.3fr_.55fr_.5fr_.5fr] md:items-center"><div className="flex items-center gap-3"><span className={`h-2.5 w-2.5 rounded-full ${item.service.state === "up" ? "bg-emerald-500" : item.service.state === "down" ? "bg-rose-500" : "bg-amber-400"}`} /><div><p className="font-semibold text-emerald-950">{item.service.name}</p><p className="mt-0.5 truncate text-xs text-slate-500">{item.service.monitorType.toUpperCase()} · {item.service.target}</p></div></div><div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</p><span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${statusClass(item.service.state)}`}>{item.service.state}</span></div><div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Uptime</p><p className="mt-1 text-sm font-semibold text-emerald-950">{formatUptime(item.uptimePercent)}</p></div><div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Response</p><p className="mt-1 text-sm font-semibold text-emerald-950">{item.averageResponseTimeMs ? `${item.averageResponseTimeMs} ms` : "—"}</p></div></div>) : <div className="p-8 text-center"><p className="font-semibold text-emerald-950">Your fleet is empty.</p><p className="mt-1 text-sm text-slate-500">Create a HTTP/HTTPS or TCP monitor to start building operational history.</p><Button variant="outline" onClick={() => navigate("/services")} className="mt-4 rounded-xl">Configure first service</Button></div>}</div></section>
  </div>;
}
