import { ServiceEditor } from "@/components/ServiceEditor";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QueryErrorState } from "@/components/QueryErrorState";
import { Switch } from "@/components/ui/switch";
import { trpc } from "@/lib/trpc";
import { Loader2, Pause, Play, Plus, RadioTower, RefreshCw, Trash2 } from "lucide-react";
import { FormEvent, useState } from "react";
import { toast } from "sonner";

type Protocol = "http" | "tcp";
const initial = { name: "", monitorType: "http" as Protocol, target: "", port: "", expectedStatusCode: "200", checkIntervalSeconds: "300", timeoutMs: "10000", isPublic: false };

export default function ServicesPage() {
  const utils = trpc.useUtils();
  const services = trpc.services.list.useQuery();
  const manualCheck = trpc.monitoring.runServiceNow.useMutation({
    onSuccess: () => { toast.success("اكتمل الفحص اليدوي"); utils.services.list.invalidate(); utils.dashboard.overview.invalidate(); },
    onError: error => toast.error(error.message),
  });
  const remove = trpc.services.delete.useMutation({
    onSuccess: () => { toast.success("حُذفت الخدمة"); utils.services.list.invalidate(); },
    onError: error => toast.error(error.message),
  });
  const toggle = trpc.services.update.useMutation({ onSuccess: () => utils.services.list.invalidate(), onError: error => toast.error(error.message) });
  const create = trpc.services.create.useMutation({
    onSuccess: () => { toast.success("أُضيفت الخدمة إلى أسطولك"); utils.services.list.invalidate(); utils.dashboard.overview.invalidate(); },
    onError: error => toast.error(error.message),
  });
  const [form, setForm] = useState(initial);

  if (services.isError) return <QueryErrorState title="دليل الخدمات غير متاح" description="تعذر تحميل الخدمات المراقبة حاليًا." retry={() => services.refetch()} />;

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate({
      name: form.name, description: null, monitorType: form.monitorType, target: form.target,
      port: form.monitorType === "tcp" ? Number(form.port) : null,
      expectedStatusCode: form.monitorType === "http" ? Number(form.expectedStatusCode) : null,
      checkIntervalSeconds: Number(form.checkIntervalSeconds), timeoutMs: Number(form.timeoutMs),
      isActive: true, isPublic: form.isPublic,
    }, { onSuccess: () => setForm(initial) });
  }

  return <div className="mx-auto max-w-[1400px] space-y-7">
    <header>
      <p className="text-xs font-bold tracking-[0.2em] text-emerald-700">دليل المراقبات</p>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-emerald-950">الخدمات والفحوصات</h1>
      <p className="mt-2 text-sm text-slate-500">حدّد ما تراقبه وكيف تصل إليه وإشارة النجاح التي تعتمد عليها.</p>
    </header>
    <div className="grid gap-6 xl:grid-cols-[1.45fr_.8fr]">
      <Card className="rounded-2xl border-emerald-950/8 bg-white">
        <CardContent className="p-0">
          {services.isLoading ? <div className="p-8 text-sm text-slate-500">يجري تحميل الخدمات…</div> : services.data?.length ? services.data.map(service => <div key={service.id} className="flex flex-col gap-4 border-b border-emerald-950/7 p-5 last:border-0 sm:flex-row sm:items-center">
            <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${service.state === "up" ? "bg-emerald-50 text-emerald-700" : service.state === "down" ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-700"}`}><RadioTower className="h-4 w-4" /></div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-emerald-950">{service.name}</p><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-600">{service.monitorType.toUpperCase()}</span>{service.isPublic && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold tracking-wider text-emerald-700">عام</span>}</div>
              <p className="mt-1 truncate text-sm text-slate-500">{service.target}{service.port ? `:${service.port}` : ""} · كل {service.checkIntervalSeconds} ثانية</p>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" onClick={() => manualCheck.mutate({ serviceId: service.id })} disabled={manualCheck.isPending} className="rounded-lg"><RefreshCw className={`ml-1.5 h-3.5 w-3.5 ${manualCheck.isPending ? "animate-spin" : ""}`} />فحص</Button>
              <ServiceEditor service={service} />
              <Button variant="ghost" size="icon" onClick={() => toggle.mutate({ serviceId: service.id, patch: { isActive: !service.isActive } })} aria-label={service.isActive ? "إيقاف الخدمة" : "استئناف الخدمة"}>{service.isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</Button>
              <Button variant="ghost" size="icon" onClick={() => { if (confirm(`حذف ${service.name}؟`)) remove.mutate({ serviceId: service.id }); }} aria-label="حذف الخدمة" className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"><Trash2 className="h-4 w-4" /></Button>
            </div>
          </div>) : <div className="p-10 text-center"><RadioTower className="mx-auto h-6 w-6 text-emerald-700" /><p className="mt-3 font-semibold text-emerald-950">لا توجد خدمات مهيأة</p><p className="mt-1 text-sm text-slate-500">استخدم النموذج لإنشاء أول مراقبة.</p></div>}
        </CardContent>
      </Card>
      <Card className="h-fit rounded-2xl border-emerald-950/8 bg-[#f4f8f5]"><CardContent className="p-6">
        <div className="flex items-center gap-2"><div className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-800 text-white"><Plus className="h-4 w-4" /></div><div><h2 className="font-display text-xl font-semibold text-emerald-950">مراقبة جديدة</h2><p className="text-xs text-slate-500">ابدأ بإشارة صحة دقيقة.</p></div></div>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <div><Label htmlFor="service-name">الاسم</Label><Input id="service-name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="واجهة API العامة" className="mt-1.5 rounded-xl bg-white" required /></div>
          <div className="grid grid-cols-2 gap-3"><div><Label>نوع الفحص</Label><select value={form.monitorType} onChange={e => setForm({ ...form, monitorType: e.target.value as Protocol })} className="mt-1.5 h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"><option value="http">HTTP / HTTPS</option><option value="tcp">منفذ TCP</option></select></div><div><Label>الفاصل بالثواني</Label><Input type="number" min="60" value={form.checkIntervalSeconds} onChange={e => setForm({ ...form, checkIntervalSeconds: e.target.value })} className="mt-1.5 rounded-xl bg-white" required /></div></div>
          <div><Label>{form.monitorType === "http" ? "رابط الفحص" : "اسم المضيف"}</Label><Input value={form.target} onChange={e => setForm({ ...form, target: e.target.value })} placeholder={form.monitorType === "http" ? "https://api.example.com/health" : "db.example.com"} className="mt-1.5 rounded-xl bg-white" required /></div>
          <div className="grid grid-cols-2 gap-3">{form.monitorType === "tcp" ? <div><Label>المنفذ</Label><Input type="number" min="1" max="65535" value={form.port} onChange={e => setForm({ ...form, port: e.target.value })} className="mt-1.5 rounded-xl bg-white" required /></div> : <div><Label>الرمز المتوقع</Label><Input type="number" min="100" max="599" value={form.expectedStatusCode} onChange={e => setForm({ ...form, expectedStatusCode: e.target.value })} className="mt-1.5 rounded-xl bg-white" required /></div>}<div><Label>المهلة بالمللي ثانية</Label><Input type="number" min="500" value={form.timeoutMs} onChange={e => setForm({ ...form, timeoutMs: e.target.value })} className="mt-1.5 rounded-xl bg-white" required /></div></div>
          <div className="flex items-center justify-between rounded-xl border border-emerald-950/8 bg-white px-3 py-2.5"><div><p className="text-sm font-semibold text-emerald-950">إظهار في الصفحة العامة</p><p className="text-[11px] text-slate-500">لا تظهر إلا بعد إسنادها إلى صفحة حالة.</p></div><Switch checked={form.isPublic} onCheckedChange={isPublic => setForm({ ...form, isPublic })} /></div>
          <Button type="submit" disabled={create.isPending} className="h-10 w-full rounded-xl bg-emerald-800 text-white hover:bg-emerald-900">{create.isPending && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}إنشاء المراقبة</Button>
        </form>
      </CardContent></Card>
    </div>
  </div>;
}
