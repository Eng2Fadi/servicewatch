import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { startLogin } from "@/const";
import { useIsMobile } from "@/hooks/useMobile";
import {
  Activity,
  BellRing,
  ChevronRight,
  Globe2,
  LayoutDashboard,
  LogOut,
  PanelLeft,
  Settings2,
  ShieldCheck,
  Siren,
} from "lucide-react";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";

const navigation = [
  { icon: LayoutDashboard, label: "نظرة عامة", path: "/" },
  { icon: Activity, label: "الخدمات", path: "/services" },
  { icon: BellRing, label: "التنبيهات", path: "/alerts" },
  { icon: Siren, label: "الحوادث", path: "/incidents" },
  { icon: Globe2, label: "صفحات الحالة", path: "/status-pages" },
];

const SIDEBAR_WIDTH_KEY = "servicewatch-sidebar-width";
const DEFAULT_WIDTH = 272;
const MIN_WIDTH = 224;
const MAX_WIDTH = 360;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarWidth, setSidebarWidth] = useState(() => Number(localStorage.getItem(SIDEBAR_WIDTH_KEY)) || DEFAULT_WIDTH);
  const { loading, user } = useAuth();

  useEffect(() => localStorage.setItem(SIDEBAR_WIDTH_KEY, String(sidebarWidth)), [sidebarWidth]);

  if (loading) return <DashboardLayoutSkeleton />;
  if (!user) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f6f8f7] p-6">
        <div className="w-full max-w-md rounded-[2rem] border border-emerald-950/10 bg-white p-9 text-center shadow-[0_24px_80px_-32px_rgba(9,45,35,.32)]">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-950 text-emerald-50"><Activity className="h-6 w-6" /></div>
          <p className="mt-7 text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">ServiceWatch</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-emerald-950">عملياتك تحت السيطرة.</h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">سجّل الدخول لإدارة فحوصات الخدمات والتنبيهات والحوادث وصفحات التوفر العامة.</p>
          <Button onClick={() => startLogin()} className="mt-7 h-11 w-full rounded-xl bg-emerald-800 text-white hover:bg-emerald-900">تسجيل الدخول إلى اللوحة</Button>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider style={{ "--sidebar-width": `${sidebarWidth}px` } as CSSProperties}>
      <DashboardLayoutContent setSidebarWidth={setSidebarWidth}>{children}</DashboardLayoutContent>
    </SidebarProvider>
  );
}

function DashboardLayoutContent({ children, setSidebarWidth }: { children: React.ReactNode; setSidebarWidth: (width: number) => void }) {
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const collapsed = state === "collapsed";
  const mobile = useIsMobile();
  const [resizing, setResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const items = user?.role === "owner" ? [...navigation, { icon: Settings2, label: "الإعدادات", path: "/settings" }] : navigation;
  const active = items.find(item => item.path === location);

  useEffect(() => {
    const move = (event: MouseEvent) => {
      if (!resizing || collapsed) return;
      const width = window.innerWidth - event.clientX;
      if (width >= MIN_WIDTH && width <= MAX_WIDTH) setSidebarWidth(width);
    };
    const up = () => setResizing(false);
    if (resizing) {
      document.addEventListener("mousemove", move);
      document.addEventListener("mouseup", up);
      document.body.style.cursor = "col-resize";
    }
    return () => {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      document.body.style.cursor = "";
    };
  }, [collapsed, resizing, setSidebarWidth]);

  return (
    <>
      <div ref={sidebarRef} className="relative">
        <Sidebar side="right" collapsible="icon" className="border-l border-emerald-950/8 bg-[#f4f7f5]" disableTransition={resizing}>
          <SidebarHeader className="h-20 px-3 py-4">
            <div className="flex items-center gap-3">
              <button onClick={toggleSidebar} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-emerald-950 transition-colors hover:bg-emerald-950/7" aria-label="تبديل التنقل"><PanelLeft className="h-4 w-4" /></button>
              {!collapsed && <div className="flex min-w-0 items-center gap-2.5"><div className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-900 text-white shadow-sm"><Activity className="h-4 w-4" /></div><div><p className="font-display text-base font-semibold tracking-tight text-emerald-950">ServiceWatch</p><p className="text-[10px] font-semibold tracking-[0.14em] text-emerald-700">غرفة التحكم</p></div></div>}
            </div>
          </SidebarHeader>
          <SidebarContent className="px-3 py-2">
            {!collapsed && <p className="px-3 pb-2 pt-1 text-[10px] font-bold tracking-[0.18em] text-emerald-950/40">مساحة العمل</p>}
            <SidebarMenu className="gap-1">
              {items.map(item => {
                const selected = location === item.path;
                return <SidebarMenuItem key={item.path}><SidebarMenuButton isActive={selected} onClick={() => setLocation(item.path)} tooltip={item.label} className="h-10 rounded-xl px-3 text-sm font-medium text-slate-600 transition-all data-[active=true]:bg-emerald-900 data-[active=true]:text-white hover:bg-emerald-950/7"><item.icon className="h-4 w-4" /><span>{item.label}</span>{selected && !collapsed && <ChevronRight className="ml-auto h-3.5 w-3.5 opacity-70" />}</SidebarMenuButton></SidebarMenuItem>;
              })}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter className="p-3">
            {!collapsed && <div className="mb-3 rounded-xl border border-emerald-950/8 bg-white/70 px-3 py-2.5"><div className="flex items-center gap-2 text-xs font-semibold text-emerald-900"><ShieldCheck className="h-3.5 w-3.5" />{user?.role === "owner" ? "مساحة المالك" : "مساحة المسؤول"}</div><p className="mt-1 text-[11px] leading-4 text-slate-500">بيانات المراقبة خاصة افتراضيًا.</p></div>}
            <DropdownMenu><DropdownMenuTrigger asChild><button className="flex w-full items-center gap-3 rounded-xl p-2 text-right transition-colors hover:bg-emerald-950/7"><Avatar className="h-8 w-8 border border-emerald-950/10"><AvatarFallback className="bg-white text-xs font-bold text-emerald-800">{user?.name?.slice(0, 1).toUpperCase() || "م"}</AvatarFallback></Avatar><div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden"><p className="truncate text-sm font-semibold text-emerald-950">{user?.name || "المشغّل"}</p><p className="truncate text-[11px] text-slate-500">{user?.role === "owner" ? "المالك" : user?.role === "admin" ? "مسؤول" : "مستخدم"}</p></div></button></DropdownMenuTrigger><DropdownMenuContent align="start" className="w-48"><DropdownMenuItem onClick={logout} className="cursor-pointer text-destructive focus:text-destructive"><LogOut className="ml-2 h-4 w-4" />تسجيل الخروج</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
          </SidebarFooter>
        </Sidebar>
        {!collapsed && <div className="absolute left-0 top-0 z-50 h-full w-1 cursor-col-resize hover:bg-emerald-700/20" onMouseDown={() => setResizing(true)} />}
      </div>
      <SidebarInset className="min-h-screen bg-[#fbfcfb]">
        {mobile && <header className="sticky top-0 z-40 flex h-15 items-center gap-3 border-b border-emerald-950/8 bg-[#fbfcfb]/90 px-4 backdrop-blur"><SidebarTrigger className="rounded-xl" /><span className="font-display font-semibold text-emerald-950">{active?.label || "ServiceWatch"}</span></header>}
        <main className="min-h-screen p-4 md:p-7 lg:p-9">{children}</main>
      </SidebarInset>
    </>
  );
}
