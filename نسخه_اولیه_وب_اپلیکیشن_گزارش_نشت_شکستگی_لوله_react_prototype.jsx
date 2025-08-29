import React, { useEffect, useMemo, useRef, useState } from "react";
// UI & Icons (available per canvas runtime)
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle2, MapPin, Upload, Camera, FileDown, RefreshCcw } from "lucide-react";

// ---- Types ----
const STATUS = {
  pending: { label: "در انتظار بررسی", tone: "bg-yellow-100 text-yellow-800" },
  in_progress: { label: "در حال رسیدگی", tone: "bg-blue-100 text-blue-800" },
  fixed: { label: "رفع شده", tone: "bg-green-100 text-green-800" },
  rejected: { label: "رد شده", tone: "bg-red-100 text-red-800" },
};

function clsx(...arr){
  return arr.filter(Boolean).join(" ");
}

function nowISO(){
  return new Date().toISOString();
}

function readFileAsDataURL(file){
  return new Promise((resolve,reject)=>{
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  })
}

// ---- Storage helpers ----
const LS_KEY = "leak-reports-v1";
function loadReports(){
  try{ return JSON.parse(localStorage.getItem(LS_KEY) || "[]"); }catch{ return []; }
}
function saveReports(list){
  localStorage.setItem(LS_KEY, JSON.stringify(list));
}

// ---- Components ----
function StatusBadge({value}){
  const s = STATUS[value] || STATUS.pending;
  return <span className={clsx("inline-flex items-center px-2 py-1 rounded-full text-xs font-medium", s.tone)}>{s.label}</span>
}

function EmptyState({ title, desc, icon }){
  const Icon = icon || AlertCircle;
  return (
    <div className="w-full text-center py-10 text-gray-600">
      <Icon className="mx-auto mb-3" />
      <div className="font-semibold mb-1">{title}</div>
      <div className="text-sm">{desc}</div>
    </div>
  );
}

function Field({label, children, hint}){
  return (
    <div className="space-y-1">
      <div className="text-sm font-medium text-gray-800">{label}</div>
      {children}
      {hint && <div className="text-xs text-gray-500">{hint}</div>}
    </div>
  )
}

function useGeolocate(){
  const [loc,setLoc] = useState({ loading:false, error:null, lat:null, lng:null, accuracy:null });
  const get = ()=>{
    if(!navigator.geolocation){
      setLoc({loading:false, error:"دسترسی به موقعیت در این مرورگر پشتیبانی نمی‌شود.", lat:null, lng:null});
      return;
    }
    setLoc(s=>({...s, loading:true, error:null}));
    navigator.geolocation.getCurrentPosition(
      (pos)=>{
        const { latitude, longitude, accuracy } = pos.coords;
        setLoc({loading:false, error:null, lat:latitude, lng:longitude, accuracy});
      },
      (err)=>{
        setLoc({loading:false, error: err?.message || "خطا در دریافت موقعیت", lat:null, lng:null});
      },
      { enableHighAccuracy:true, timeout:10000 }
    )
  }
  return { ...loc, get };
}

function mapURL(lat,lng){
  if(lat==null || lng==null) return null;
  // Use OpenStreetMap static view via iframe URL
  return `https://www.openstreetmap.org/export/embed.html?layer=mapnik&marker=${lat}%2C${lng}&bbox=${lng-0.01}%2C${lat-0.01}%2C${lng+0.01}%2C${lat+0.01}`;
}

function PersianDate({iso}){
  try{
    const d = new Date(iso);
    return <>{new Intl.DateTimeFormat("fa-IR", { dateStyle:"medium", timeStyle:"short" }).format(d)}</>
  }catch{
    return <>-</>;
  }
}

function ExportJSONButton({data, filename="reports.json"}){
  const onClick = ()=>{
    const blob = new Blob([JSON.stringify(data, null, 2)], {type:"application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  }
  return <Button variant="outline" onClick={onClick} className="gap-2"><FileDown className="h-4 w-4"/>خروجی JSON</Button>
}

function ResetDataButton(){
  return <Button variant="ghost" onClick={()=>{ if(confirm("حذف همه گزارش‌ها؟")){ saveReports([]); location.reload(); } }} className="gap-2 text-red-600"><RefreshCcw className="h-4 w-4"/>حذف داده محلی</Button>
}

function CitizenApp({reports,setReports}){
  const [desc,setDesc] = useState("");
  const [image,setImage] = useState(null);
  const [address,setAddress] = useState("");
  const { loading, error, lat, lng, accuracy, get } = useGeolocate();

  const handleImage = async (e)=>{
    const f = e.target.files?.[0];
    if(!f) return;
    const dataURL = await readFileAsDataURL(f);
    setImage(dataURL);
  };

  const submit = ()=>{
    if(!desc.trim()){
      alert("لطفاً توضیح کوتاه وارد کنید");
      return;
    }
    const item = {
      id: crypto.randomUUID(),
      createdAt: nowISO(),
      desc: desc.trim(),
      image,
      lat, lng,
      address: address.trim() || null,
      status: "pending",
      history: [{ at: nowISO(), action: "ثبت گزارش" }],
    };
    const next = [item, ...reports];
    setReports(next); saveReports(next);
    setDesc(""); setImage(null); setAddress("");
    alert("گزارش با موفقیت ثبت شد.");
  }

  const myReports = reports; // در این نمونه همه گزارش‌ها "گزارش‌های من" فرض شده‌اند

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <Card className="order-2 md:order-1">
        <CardHeader>
          <CardTitle className="text-lg">ثبت گزارش جدید</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field label="توضیح کوتاه">
            <Textarea dir="rtl" placeholder="مثلاً: نشت شدید در مقابل پلاک ۱۲" value={desc} onChange={e=>setDesc(e.target.value)} />
          </Field>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="موقعیت مکانی">
              <div className="flex items-center gap-2">
                <Button type="button" onClick={get} className="gap-2"><MapPin className="h-4 w-4"/>دریافت موقعیت GPS</Button>
                {loading && <span className="text-xs text-gray-500">در حال دریافت…</span>}
              </div>
              {error && <div className="text-xs text-red-600 mt-1">{String(error)}</div>}
              {(lat!=null && lng!=null) && (
                <div className="text-xs text-gray-700 mt-2">عرض: {lat.toFixed(5)} ، طول: {lng.toFixed(5)} {accuracy && <>(±{Math.round(accuracy)}m)</>}</div>
              )}
              {mapURL(lat,lng) && (
                <div className="mt-2 rounded-xl overflow-hidden border">
                  <iframe src={mapURL(lat,lng)} title="map" className="w-full h-56" />
                </div>
              )}
            </Field>
            <Field label="نشانی تقریبی (اختیاری)" hint="مثلاً: خیابان ولیعصر، کوچه سوم">
              <Input dir="rtl" value={address} onChange={e=>setAddress(e.target.value)} placeholder="نشانی"/>
            </Field>
          </div>

          <Field label="تصویر (اختیاری)">
            <label className="flex items-center justify-center border rounded-xl p-6 cursor-pointer hover:bg-gray-50">
              <input type="file" accept="image/*" className="hidden" onChange={handleImage} />
              <div className="flex items-center gap-2 text-gray-700"><Upload className="h-5 w-5"/>بارگذاری تصویر</div>
            </label>
            {image && (
              <div className="mt-2">
                <img src={image} alt="uploaded" className="max-h-48 rounded-xl border"/>
              </div>
            )}
          </Field>

          <div className="flex justify-end">
            <Button onClick={submit} className="gap-2"><CheckCircle2 className="h-4 w-4"/>ارسال گزارش</Button>
          </div>
        </CardContent>
      </Card>

      <Card className="order-1 md:order-2">
        <CardHeader>
          <CardTitle className="text-lg">گزارش‌های من</CardTitle>
        </CardHeader>
        <CardContent>
          {myReports.length === 0 ? (
            <EmptyState title="گزارشی ثبت نشده" desc="از فرم کنار، گزارش جدید ثبت کنید." />
          ) : (
            <ul className="divide-y">
              {myReports.map(r=> (
                <li key={r.id} className="py-3 flex items-start gap-3">
                  <div className="shrink-0 mt-1"><StatusBadge value={r.status}/></div>
                  <div className="flex-1">
                    <div className="font-medium text-gray-900 mb-1 line-clamp-2" dir="rtl">{r.desc}</div>
                    <div className="text-xs text-gray-500 flex flex-wrap gap-x-3 gap-y-1">
                      <span>ثبت: <PersianDate iso={r.createdAt}/></span>
                      {(r.lat!=null && r.lng!=null) && <span>({r.lat.toFixed(4)}, {r.lng.toFixed(4)})</span>}
                      {r.address && <span dir="rtl">نشانی: {r.address}</span>}
                    </div>
                    {r.image && <img src={r.image} alt="report" className="mt-2 max-h-40 rounded-lg border"/>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function AdminPanel({reports,setReports}){
  const [statusFilter,setStatusFilter] = useState("all");
  const filtered = useMemo(()=>{
    if(statusFilter==="all") return reports;
    return reports.filter(r=> r.status===statusFilter);
  }, [reports, statusFilter]);

  const setStatus = (id, status)=>{
    const next = reports.map(r=> r.id===id? { ...r, status, history:[...r.history, { at:nowISO(), action:`تغییر وضعیت به ${STATUS[status]?.label || status}` }]} : r);
    setReports(next); saveReports(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-56" dir="rtl"><SelectValue placeholder="فیلتر وضعیت"/></SelectTrigger>
          <SelectContent align="end">
            <SelectItem value="all">همه وضعیت‌ها</SelectItem>
            <SelectItem value="pending">در انتظار بررسی</SelectItem>
            <SelectItem value="in_progress">در حال رسیدگی</SelectItem>
            <SelectItem value="fixed">رفع شده</SelectItem>
            <SelectItem value="rejected">رد شده</SelectItem>
          </SelectContent>
        </Select>
        <ExportJSONButton data={filtered} />
        <ResetDataButton />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-lg">لیست گزارش‌ها ({filtered.length})</CardTitle></CardHeader>
        <CardContent>
          {filtered.length===0 ? <EmptyState title="موردی یافت نشد" desc="فیلتر را تغییر دهید یا گزارش جدید ثبت کنید."/> : (
            <ul className="divide-y">
              {filtered.map(r=> (
                <li key={r.id} className="py-4"> 
                  <div className="flex items-start gap-4">
                    <div className="min-w-24"><StatusBadge value={r.status}/></div>
                    <div className="flex-1">
                      <div className="font-medium" dir="rtl">{r.desc}</div>
                      <div className="text-xs text-gray-500 flex flex-wrap gap-x-3 gap-y-1 mt-1">
                        <span>ثبت: <PersianDate iso={r.createdAt}/></span>
                        {(r.lat!=null && r.lng!=null) && <span>GPS: {r.lat.toFixed(5)}, {r.lng.toFixed(5)}</span>}
                        {r.address && <span dir="rtl">نشانی: {r.address}</span>}
                      </div>
                      {r.image && <img src={r.image} alt="report" className="mt-2 max-h-40 rounded-lg border"/>}
                      {(r.lat!=null && r.lng!=null) && (
                        <div className="mt-2 rounded-xl overflow-hidden border">
                          <iframe src={mapURL(r.lat,r.lng)} title={`map-${r.id}`} className="w-full h-56" />
                        </div>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2" dir="rtl">
                        <Button size="sm" variant="secondary" onClick={()=>setStatus(r.id,"pending")}>در انتظار بررسی</Button>
                        <Button size="sm" variant="secondary" onClick={()=>setStatus(r.id,"in_progress")}>در حال رسیدگی</Button>
                        <Button size="sm" variant="secondary" onClick={()=>setStatus(r.id,"fixed")}>رفع شده</Button>
                        <Button size="sm" variant="destructive" onClick={()=>setStatus(r.id,"rejected")}>رد شده</Button>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function App(){
  const [tab,setTab] = useState("citizen");
  const [reports,setReports] = useState(()=>loadReports());

  useEffect(()=>{
    document.documentElement.dir = "rtl"; // enforce RTL
  },[]);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur border-b">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-2xl bg-blue-600 text-white grid place-items-center font-bold">آب</div>
            <div className="font-bold">سامانه گزارش نشت/شکستگی لوله</div>
          </div>
          <Tabs value={tab} onValueChange={setTab} className="hidden md:block">
            <TabsList>
              <TabsTrigger value="citizen">بخش شهروند</TabsTrigger>
              <TabsTrigger value="admin">پنل سازمان</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        <div className="md:hidden mb-4">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="w-full grid grid-cols-2">
              <TabsTrigger value="citizen">شهروند</TabsTrigger>
              <TabsTrigger value="admin">سازمان</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {tab === "citizen" ? (
          <CitizenApp reports={reports} setReports={setReports} />
        ) : (
          <AdminPanel reports={reports} setReports={setReports} />
        )}

        <div className="mt-8 text-xs text-gray-500 leading-relaxed" dir="rtl">
          <p className="mb-1">این یک نسخه اولیه وب‌اپلیکیشن است که به‌صورت آفلاین (localStorage) داده‌ها را نگه می‌دارد. برای دمو و ارائه به سازمان آب مناسب است.</p>
          <ul className="list-disc pr-5 space-y-1">
            <li>دکمه «دریافت موقعیت GPS» با اجازه کاربر، مختصات را ثبت می‌کند و روی نقشه OpenStreetMap نمایش می‌دهد.</li>
            <li>در «پنل سازمان» می‌توانید وضعیت هر گزارش را تغییر دهید و فایل JSON خروجی بگیرید.</li>
            <li>برای نسخه عملیاتی، کافی است به‌جای localStorage یک API سمت سرور (مثلاً Node.js/Django + PostgreSQL) متصل شود.</li>
          </ul>
        </div>
      </main>

      <footer className="py-6 text-center text-xs text-gray-500">نسخه نمایشی — طراحی ساده و رسمی</footer>
    </div>
  );
}
