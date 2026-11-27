import { TravelObject } from '../components/ui/TravelObject';
import '../styles/work-areas.css';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import { cn, generateId } from '../utils/helpers';
import toast from 'react-hot-toast';
import {
  Building2, ArrowLeft, Download, Copy, Loader2, Minus, Plus, Trash2,
  AlertTriangle, LayoutGrid, Zap, MapPin, Info, Star,
} from 'lucide-react';
import { INLAND_HOTELS, INLAND_SUPPLIER, type InlandHotel, type InlandRoom } from '../services/inlandData';
import { quoteInlandStay, hotelsByCity, suggestSeason, fmtINR, type MarkupMode, type RateColumn } from '../services/inlandRates';
import { bandHotels, formatClientExport, isQuotable, topMealPlanLabels, flattenBandedWall, budgetStatus, compareByBudgetFit, type WallEntry, type QuotableRow } from '../services/rateWall';
import { buildInlandWall, inlandCities } from '../services/inlandWall';
import { RateWallControls, type JumpChip } from '../components/ratewall/RateWallControls';
import { RateWallCard } from '../components/ratewall/RateWallCard';
import { RateWallTray } from '../components/ratewall/RateWallTray';

type Mode = 'package' | 'rates';
const CITY_MAP = hotelsByCity();
// Package mode lists the busiest cities first; the wall lists them
// alphabetically, because there the agent already knows the city they want.
const CITIES = Object.keys(CITY_MAP).sort((a, b) => CITY_MAP[b].length - CITY_MAP[a].length);
const WALL_CITIES = inlandCities();
const nightsLabel = (n: number) => `${n}N/${n + 1}D`;

function roomsForSeason(hotel: InlandHotel, season: 'H1' | 'H2' | null): InlandRoom[] {
  const hasSeasons = hotel.rooms.some(r => r.season);
  if (!hasSeasons) return hotel.rooms;
  return hotel.rooms.filter(r => r.season === season);
}

function columnCount(room: InlandRoom): 1 | 2 {
  return (room.axisLabels[1] !== undefined) ? 2 : 1;
}

// Local numeric arithmetic only — toISOString() forces UTC and in IST renders
// the day before the one on screen.
const todayISO = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// The sheet's contract year runs April → March, and nine hotels print their
// rooms as two half-year blocks while twenty more carry a season axis. So the
// check-in date silently decides WHICH ROOMS EXIST on the wall, not just what
// they cost — a jump straight to the other half is the one date move on this
// supplier an agent actually makes. (Inland prints no dated festive windows,
// so there is nothing else to jump to; its festive wording is prose on the
// hotel, shown on the card.)
function seasonJump(checkIn: string): JumpChip[] {
  const y = Number(checkIn.slice(0, 4));
  const m = Number(checkIn.slice(5, 7));
  if (suggestSeason(checkIn) === 'H1') return [{ label: 'Oct–Mar rates', date: `${y}-10-15` }];
  // Oct–Dec is contract year y, Jan–Mar is contract year y-1; the next April
  // is y+1 in the first case and y in the second. Always forward, never back
  // into a half-year the agent has already passed.
  return [{ label: 'Apr–Sep rates', date: `${m >= 10 ? y + 1 : y}-04-15` }];
}

const Stepper: React.FC<{ value: number; set: (n: number) => void; min?: number; max?: number }> = ({ value, set, min = 0, max = 20 }) => {
  const { theme, getTextColor } = useTheme();
  return (
    <div className={cn('flex items-center rounded-lg border', theme === 'light' ? 'border-slate-200 bg-white' : 'border-white/10 bg-white/5')}>
      <button onClick={() => set(Math.max(min, value - 1))} className="px-2.5 py-2 opacity-60 hover:opacity-100 active:scale-90 transition"><Minus size={13} /></button>
      <span className={cn('flex-1 text-center text-sm font-bold tabular-nums', getTextColor())}>{value}</span>
      <button onClick={() => set(Math.min(max, value + 1))} className="px-2.5 py-2 opacity-60 hover:opacity-100 active:scale-90 transition"><Plus size={13} /></button>
    </div>
  );
};

interface Leg {
  id: string;
  city: string;
  hotelId: string;
  season: 'H1' | 'H2';
  roomIdx: number;
  column: RateColumn;
  nights: number;
  rooms: number;
  extraPersons: number;
}

const newLeg = (): Leg => {
  const city = CITIES[0];
  const hotel = CITY_MAP[city][0];
  return { id: generateId(), city, hotelId: hotel.id, season: 'H1', roomIdx: 0, column: 1, nights: 1, rooms: 1, extraPersons: 0 };
};

export const InlandBuilder: React.FC = () => {
  const navigate = useNavigate();
  const { theme, getTextColor, getSecondaryTextColor, getInputClass, getBorderClass } = useTheme();

  const [mode, setMode] = useState<Mode>('rates');
  const [clientName, setClientName] = useState('');
  const [markupMode, setMarkupMode] = useState<MarkupMode>('percent');
  const [markupValue, setMarkupValue] = useState(15);
  const [pdfBusy, setPdfBusy] = useState(false);

  // ── Package mode ──
  const [legs, setLegs] = useState<Leg[]>([newLeg()]);
  const updateLeg = (id: string, patch: Partial<Leg>) => setLegs(p => p.map(l => l.id === id ? { ...l, ...patch } : l));
  const addLeg = () => setLegs(p => [...p, newLeg()]);
  const removeLeg = (id: string) => setLegs(p => p.length > 1 ? p.filter(l => l.id !== id) : p);

  const legQuotes = useMemo(() => legs.map(leg => {
    const hotel = INLAND_HOTELS.find(h => h.id === leg.hotelId);
    if (!hotel) return null;
    const pool = roomsForSeason(hotel, leg.season);
    const room = pool[leg.roomIdx] || pool[0];
    if (!room) return null;
    const quote = quoteInlandStay({ hotel, room, column: leg.column, nights: leg.nights, rooms: leg.rooms, extraPersons: leg.extraPersons, markupMode, markupValue });
    return { leg, hotel, room, quote };
  }).filter((x): x is NonNullable<typeof x> => x != null), [legs, markupMode, markupValue]);

  const packageTotal = useMemo(() => legQuotes.reduce((acc, l) => l.quote.isOnRequest ? acc : {
    netCost: acc.netCost + l.quote.netCost,
    sellingPrice: acc.sellingPrice + l.quote.sellingPrice,
  }, { netCost: 0, sellingPrice: 0 }), [legQuotes]);
  const anyOnRequest = legQuotes.some(l => l.quote.isOnRequest);

  // ── Rate wall mode ──
  const [wall, setWall] = useState({ city: WALL_CITIES[0] as string, checkIn: todayISO(), nights: 1, rooms: 1, pax: 2, extraMattress: 0, budgetPerPerson: undefined as number | undefined, hideOverBudget: false });
  // Rooms auto-suggests ceil(guests/2) as guests changes, but only while
  // the agent hasn't diverged from the last suggestion — once they set
  // rooms manually, this stops touching it.
  const suggestedRoomsRef = useRef(wall.rooms);
  useEffect(() => {
    const suggestion = Math.max(1, Math.ceil(wall.pax / 2));
    if (wall.rooms === suggestedRoomsRef.current && wall.rooms !== suggestion) {
      setWall(w => ({ ...w, rooms: suggestion }));
    }
    suggestedRoomsRef.current = suggestion;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wall.pax]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const togglePick = (key: string) => setPicked(p => { const n = new Set(p); n.has(key) ? n.delete(key) : n.add(key); return n; });

  const wallEntries = useMemo(() => buildInlandWall({
    city: wall.city, checkIn: wall.checkIn, nights: wall.nights,
    rooms: wall.rooms, pax: wall.pax, extraMattress: wall.extraMattress, markupMode, markupValue,
  }), [wall, markupMode, markupValue]);

  const banded = useMemo(() => bandHotels(wallEntries), [wallEntries]);
  const flatEntries = useMemo(() => flattenBandedWall(banded), [banded]);

  const totalBudget = wall.budgetPerPerson ? wall.budgetPerPerson * wall.pax : undefined;

  // With a budget entered, the question stops being "what's cheap relative
  // to the rest of this city" (the tier order) and becomes "what fits what
  // THIS customer told me" — so the whole wall re-sorts by budget fit while
  // a budget is set, and reverts to tier order the moment it's cleared.
  const budgetCounts = useMemo(() => {
    if (!totalBudget) return null;
    const counts = { bestFit: 0, under: 0, over: 0 };
    for (const { entry } of flatEntries) {
      const b = budgetStatus(entry.cheapestSelling, totalBudget);
      if (!b) continue;
      if (b.bucket === 'best-fit') counts.bestFit++;
      else if (b.bucket === 'under') counts.under++;
      else counts.over++;
    }
    return counts;
  }, [flatEntries, totalBudget]);

  const visibleEntries = useMemo(() => {
    let list = flatEntries;
    if (wall.hideOverBudget && totalBudget) {
      list = list.filter(({ entry }) => {
        const b = budgetStatus(entry.cheapestSelling, totalBudget);
        return !b || b.fits;
      });
    }
    if (totalBudget) {
      list = [...list].sort((a, b) => compareByBudgetFit(a.entry, b.entry, totalBudget));
    }
    return list;
  }, [flatEntries, wall.hideOverBudget, totalBudget]);

  // Quick-pick default so a card never opens on an arbitrary plan — but this
  // only sets what the dropdown SHOWS first; every plan stays one click away,
  // and ticking is keyed to the row itself, so switching this never loses a
  // selection already made under a different plan.
  const planChoices = useMemo(() => topMealPlanLabels(wallEntries), [wallEntries]);
  const [preferredPlan, setPreferredPlan] = useState<string | undefined>('CPAI');

  const jumps = useMemo(() => seasonJump(wall.checkIn), [wall.checkIn]);

  const pickedSelections = useMemo(() => {
    // isQuotable rather than row.quotable — the repo's tsconfig omits strict, so
    // the boolean discriminant alone will not narrow row to QuotableRow.
    const out: { entry: WallEntry; row: QuotableRow }[] = [];
    for (const entry of wallEntries) {
      for (const row of entry.rows) {
        if (isQuotable(row) && picked.has(row.key)) out.push({ entry, row });
      }
    }
    return out.sort((a, b) => a.row.sellingTotal - b.row.sellingTotal);
  }, [wallEntries, picked]);

  const pickedTotal = pickedSelections.reduce((s, x) => s + x.row.sellingTotal, 0);

  const wallCheckOut = useMemo(() => {
    const [y, m, d] = wall.checkIn.split('-').map(Number);
    const dt = new Date(y, m - 1, d + wall.nights);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }, [wall.checkIn, wall.nights]);

  const cityLabel = wall.city === 'ALL' ? 'Gujarat' : wall.city;

  // ── Output builders ──
  const buildPackageText = (): string => {
    if (!legQuotes.length) return '';
    const L: string[] = ['*THE TOURISM EXPERTS*', '*Gujarat Package Quotation*', ''];
    if (clientName) L.push(`Guest: ${clientName}`);
    L.push('');
    legQuotes.forEach((l, i) => {
      L.push(`*${i + 1}. ${l.hotel.name}* (${l.hotel.city})`);
      L.push(`${l.room.name} · ${l.quote.columnLabel || ''} · ${nightsLabel(l.leg.nights)} · ${l.leg.rooms} room(s)`);
      L.push(l.quote.isOnRequest ? 'Price: On Request — please contact us to confirm' : `Price: ${fmtINR(l.quote.sellingPrice)}`);
      L.push('');
    });
    if (!anyOnRequest) L.push(`*GRAND TOTAL: ${fmtINR(packageTotal.sellingPrice)}*`);
    L.push('');
    L.push('_Rates as quoted. Subject to availability at time of booking._');
    L.push('The Tourism Experts');
    return L.join('\n');
  };

  // mealLabel is deliberately omitted: an Inland selection can mix meal plans,
  // weekday/weekend splits and occupancy rates, and each line prints its own
  // label, so there is no single plan to state up top.
  const buildRatesText = (): string => formatClientExport(pickedSelections, {
    supplierName: INLAND_SUPPLIER.name,
    cityLabel,
    clientName,
    checkIn: wall.checkIn,
    checkOut: wallCheckOut,
    nights: wall.nights,
    rooms: wall.rooms,
    pax: wall.pax,
    inclusions: 'GST included',
  });

  const activeText = mode === 'package' ? buildPackageText : buildRatesText;

  const copyText = () => {
    const t = activeText();
    if (!t) { toast.error('Add at least one hotel first.'); return; }
    navigator.clipboard.writeText(t).then(() => toast.success('Copied — paste into WhatsApp!'), () => toast.error('Copy failed'));
  };
  const openWhatsApp = () => {
    const t = activeText();
    if (!t) { toast.error('Add at least one hotel first.'); return; }
    window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank');
  };

  const downloadPdf = async () => {
    if (pdfBusy) return;
    const rows = mode === 'package'
      ? legQuotes.map(l => ({ title: `${l.hotel.name} (${l.hotel.city})`, sub: `${l.room.name} · ${l.quote.columnLabel || ''} · ${nightsLabel(l.leg.nights)} · ${l.leg.rooms} room(s)`, price: l.quote.isOnRequest ? 'On Request' : fmtINR(l.quote.sellingPrice) }))
      : pickedSelections.map(s => ({ title: s.entry.hotelName, sub: `${s.row.roomName}${s.row.planLabel ? ' · ' + s.row.planLabel : ''}`, price: fmtINR(s.row.sellingTotal) }));
    if (!rows.length) { toast.error('Add at least one hotel first.'); return; }
    setPdfBusy(true);
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const W = 210; let y = 0;
      const slate = [15, 23, 42] as const; const muted = [100, 116, 139] as const;

      doc.setFillColor(15, 23, 42); doc.rect(0, 0, W, 30, 'F');
      doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(17);
      doc.text('THE TOURISM EXPERTS', 14, 14);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(203, 213, 225);
      doc.text(mode === 'package' ? 'Gujarat Package Quotation' : `${cityLabel} — Hotel Options`, 14, 22);
      y = 40;

      doc.setTextColor(...slate); doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
      doc.text(clientName || 'Guest Quotation', 14, y); y += 9;

      rows.forEach((r, i) => {
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...slate);
        doc.text(`${i + 1}. ${r.title}`, 14, y); y += 5.5;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...muted);
        doc.text(r.sub, 14, y); y += 5.5;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...slate);
        doc.text(r.price, W - 14, y - 5.5, { align: 'right' });
        doc.setDrawColor(226, 232, 240); doc.line(14, y, W - 14, y); y += 6;
      });

      if (mode === 'package' && !anyOnRequest) {
        y += 3;
        doc.setFillColor(240, 244, 248); doc.rect(14, y - 4, W - 28, 12, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...slate);
        doc.text('GRAND TOTAL', 18, y + 3.5);
        doc.text(fmtINR(packageTotal.sellingPrice), W - 18, y + 3.5, { align: 'right' });
      }

      doc.save(`${mode === 'package' ? 'Gujarat Package' : cityLabel + ' Options'} — ${clientName || 'Guest'}.pdf`);
      toast.success('PDF downloaded');
    } catch (e: any) {
      toast.error('PDF failed: ' + (e?.message || 'error'));
    } finally {
      setPdfBusy(false);
    }
  };

  const inputCls = cn('w-full px-3 py-2 rounded-lg border outline-none text-sm', getInputClass());
  const compactInput = cn('px-2 py-1.5 rounded-lg border outline-none text-[13px]', getInputClass());
  const labelCls = cn('text-[10.5px] font-bold uppercase tracking-wider mb-1 block', theme === 'light' ? 'text-slate-500' : 'text-white/50');
  const miniLabel = cn('text-[10px] font-bold uppercase tracking-wider mb-0.5 block', theme === 'light' ? 'text-slate-500' : 'text-white/50');

  // The header's running total follows whichever mode is on screen, because the
  // export buttons beside it do too.
  const headerCount = mode === 'package' ? legQuotes.length : pickedSelections.length;
  const headerTotal = mode === 'package' ? packageTotal.sellingPrice : pickedTotal;
  const headerTotalUnknown = mode === 'package' && anyOnRequest;

  const headerBtn = cn('flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-bold border active:scale-[0.97] transition-all',
    theme === 'light' ? 'bg-white border-slate-200 text-slate-700 hover:border-slate-400 hover:shadow-sm' : 'bg-white/5 border-white/10 text-white/80 hover:border-white/30 hover:bg-white/10');

  return (
    <div className="quote-desk animate-in fade-in duration-500 pb-16">
      <div className="work-heading quote-heading flex items-center gap-2.5 mb-3 flex-wrap">
        <button aria-label="Back to itinerary hub" onClick={() => navigate('/builder')} title="Back to the builder list" className="opacity-50 hover:opacity-100 active:scale-90 transition"><ArrowLeft size={18} /></button>
        <span className="quote-heading-object" aria-hidden="true"><TravelObject kind="map" size={38}/></span>
        <div className="quote-identity mr-1">
          <h1 className={cn('text-[17px] font-bold tracking-tight leading-none', getTextColor())}>{INLAND_SUPPLIER.name}</h1>
          <p className={cn('text-[10px] mt-1 leading-none', getSecondaryTextColor())}>Season {INLAND_SUPPLIER.season} · {INLAND_SUPPLIER.location} · {INLAND_HOTELS.length} hotels · GST included</p>
        </div>

        <div className={cn('quote-modes inline-flex p-0.5 rounded-lg border', theme === 'light' ? 'bg-white border-slate-200' : 'bg-white/5 border-white/10')}>
          {([['package', 'Build Package', LayoutGrid], ['rates', 'Rates', Zap]] as [Mode, string, any][]).map(([m, label, Icon]) => (
            <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}
              className={cn('flex items-center gap-1 px-2.5 py-1 rounded-md text-[12px] font-bold transition-all active:scale-[0.98]',
                mode === m ? 'bg-slate-900 text-white' : cn(theme === 'light' ? 'text-slate-500 hover:text-slate-800' : 'text-white/50 hover:text-white/80'))}>
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>

        <div className="quote-actions ml-auto flex items-center gap-2 flex-wrap">
          <span className={cn('text-[11.5px] font-semibold tabular-nums', headerCount ? getTextColor() : getSecondaryTextColor())}>
            {headerCount === 0
              ? (mode === 'rates' ? 'Tick any rate to add it' : 'No stops added')
              : `${headerCount} selected · ${headerTotalUnknown ? 'On request' : fmtINR(headerTotal)}`}
          </span>
          <button onClick={copyText} title="Copy the quotation as WhatsApp-ready text — exports carry final rates only, never net or margin" className={headerBtn}>
            <Copy size={13} /> Copy
          </button>
          <button onClick={downloadPdf} disabled={pdfBusy} title="Download the quotation as a PDF — exports carry final rates only, never net or margin"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11.5px] font-bold hover:bg-slate-800 active:scale-[0.97] transition disabled:opacity-60">
            {pdfBusy ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />} PDF
          </button>
          <button onClick={openWhatsApp} title="Open WhatsApp with the quotation — exports carry final rates only, never net or margin"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11.5px] font-bold hover:bg-emerald-500 active:scale-[0.97] transition">
            Send
          </button>
        </div>
      </div>

      <div className={cn('flex flex-wrap items-end gap-x-4 gap-y-2 rounded-xl border px-3 py-2.5 mb-3',
        theme === 'light' ? 'bg-white border-slate-200' : 'bg-white/5 border-white/10')}>
        <div className="flex-1 min-w-[200px]">
          <label className={miniLabel}>Guest name</label>
          <input value={clientName} onChange={e => setClientName(e.target.value)} placeholder="e.g. Mr. Avnish Hirani" className={cn(compactInput, 'w-full')} />
        </div>
        <div>
          <label className={miniLabel}>Markup</label>
          <div className={cn('flex rounded-lg border overflow-hidden', getBorderClass())}>
            {(['percent', 'flat'] as MarkupMode[]).map(m => (
              <button key={m} onClick={() => setMarkupMode(m)}
                className={cn('px-2.5 py-1.5 text-[12px] font-bold transition', markupMode === m ? 'bg-slate-900 text-white' : cn(theme === 'light' ? 'bg-white text-slate-500' : 'bg-white/5 text-white/50'))}>
                {m === 'percent' ? '%' : '₹ flat/room-night'}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className={miniLabel}>{markupMode === 'percent' ? 'Markup %' : 'Markup ₹/room/night'}</label>
          <input type="number" inputMode="decimal" min={0} value={markupValue}
            onChange={e => setMarkupValue(Math.max(0, Number(e.target.value) || 0))} className={cn(compactInput, 'font-mono w-28')} />
        </div>
        {mode === 'rates' && planChoices.length > 0 && (
          <div>
            <label className={miniLabel}>Default rate</label>
            <div className="flex items-center gap-1 flex-wrap">
              {planChoices.map(p => (
                <button key={p} type="button" onClick={() => setPreferredPlan(p)}
                  className={cn('px-2 py-1 rounded-md border text-[11px] font-bold transition',
                    preferredPlan === p ? 'bg-slate-900 text-white border-slate-900' : cn(theme === 'light' ? 'bg-white text-slate-500 border-slate-200' : 'bg-white/5 text-white/50 border-white/10'))}>
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {mode === 'package' ? (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 space-y-4">
            <div className={cn('flex items-start gap-2 p-3 rounded-xl', theme === 'light' ? 'bg-sky-50 text-sky-800' : 'bg-sky-500/10 text-sky-300')}>
              <Info size={15} className="shrink-0 mt-0.5" />
              <p className="text-[11.5px] leading-relaxed">
                This sheet's two rate columns mean different things per hotel — weekday/weekend, single/double, two meal plans, or two seasons.
                Pick whichever column matches the printed label shown for that room; nothing is guessed from the date.
              </p>
            </div>

            <div className="space-y-3">
              {legs.map((leg, idx) => {
                const cHotels = CITY_MAP[leg.city] || [];
                const hotel = cHotels.find(h => h.id === leg.hotelId) || cHotels[0];
                const hasSeasons = hotel?.rooms.some(r => r.season);
                const pool = hotel ? roomsForSeason(hotel, leg.season) : [];
                const room = pool[leg.roomIdx] || pool[0];
                const cols = room ? columnCount(room) : 1;
                return (
                  <div key={leg.id} className={cn('rounded-2xl border p-4 space-y-3', theme === 'light' ? 'bg-white border-slate-200' : 'bg-white/5 border-white/10')}>
                    <div className="flex items-center justify-between">
                      <span className={cn('text-[11px] font-bold uppercase tracking-wide', getSecondaryTextColor())}>Stop {idx + 1}</span>
                      {legs.length > 1 && <button onClick={() => removeLeg(leg.id)} className="text-rose-500 hover:text-rose-600"><Trash2 size={14} /></button>}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>City</label>
                        <select value={leg.city} className={cn(inputCls, '[&>option]:text-black')}
                          onChange={e => { const city = e.target.value; const h = CITY_MAP[city][0]; updateLeg(leg.id, { city, hotelId: h.id, roomIdx: 0, column: 1, season: 'H1' }); }}>
                          {CITIES.map(c => <option key={c} value={c}>{c} ({CITY_MAP[c].length})</option>)}
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>Hotel</label>
                        <select value={leg.hotelId} className={cn(inputCls, '[&>option]:text-black')}
                          onChange={e => updateLeg(leg.id, { hotelId: e.target.value, roomIdx: 0, column: 1, season: 'H1' })}>
                          {cHotels.map(h => <option key={h.id} value={h.id}>{h.name}{h.isOnCallOnly ? ' (On Call)' : ''}</option>)}
                        </select>
                      </div>
                    </div>

                    {hotel?.isOnCallOnly ? (
                      <div className={cn('text-[11.5px] px-2.5 py-2 rounded-lg', theme === 'light' ? 'bg-amber-50 text-amber-700' : 'bg-amber-500/10 text-amber-300')}>
                        This hotel has no printed rates — call the supplier directly to confirm pricing.
                      </div>
                    ) : (
                      <>
                        {hasSeasons && (
                          <div>
                            <label className={labelCls}>Season</label>
                            <div className={cn('flex rounded-lg border overflow-hidden', getBorderClass())}>
                              {(['H1', 'H2'] as const).map(s => (
                                <button key={s} onClick={() => updateLeg(leg.id, { season: s, roomIdx: 0 })}
                                  className={cn('flex-1 py-2 text-[12px] font-bold transition', leg.season === s ? 'bg-slate-800 text-white' : cn(theme === 'light' ? 'bg-white text-slate-500' : 'bg-white/5 text-white/50'))}>
                                  {s === 'H1' ? 'Apr–Sep' : 'Oct–Mar'}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className={labelCls}>Room type</label>
                            <select value={leg.roomIdx} className={cn(inputCls, '[&>option]:text-black')}
                              onChange={e => updateLeg(leg.id, { roomIdx: Number(e.target.value), column: 1 })}>
                              {pool.map((r, ri) => <option key={ri} value={ri}>{r.name}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className={labelCls}>Rate ({room ? [room.axisLabels[0], room.axisLabels[1]].filter(Boolean).join(' vs ') : ''})</label>
                            <select value={leg.column} className={cn(inputCls, '[&>option]:text-black')}
                              onChange={e => updateLeg(leg.id, { column: Number(e.target.value) as RateColumn })}>
                              <option value={1}>{room?.axisLabels[0] || 'Rate'}{room?.onRequest1 ? ' (On Request)' : ''}</option>
                              {cols === 2 && <option value={2}>{room?.axisLabels[1]}{room?.onRequest2 ? ' (On Request)' : ''}</option>}
                            </select>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                          <div>
                            <label className={labelCls}>Nights</label>
                            <Stepper value={leg.nights} set={n => updateLeg(leg.id, { nights: n })} min={1} max={14} />
                          </div>
                          <div>
                            <label className={labelCls}>Rooms</label>
                            <Stepper value={leg.rooms} set={n => updateLeg(leg.id, { rooms: n })} min={1} max={20} />
                          </div>
                          <div>
                            <label className={labelCls}>Extra persons</label>
                            <Stepper value={leg.extraPersons} set={n => updateLeg(leg.id, { extraPersons: n })} />
                          </div>
                        </div>
                      </>
                    )}
                    {hotel?.needsReview?.length ? (
                      <div className={cn('text-[10.5px] px-2.5 py-2 rounded-lg flex items-start gap-1.5', theme === 'light' ? 'bg-amber-50 text-amber-700' : 'bg-amber-500/10 text-amber-300')}>
                        <AlertTriangle size={12} className="shrink-0 mt-0.5" />
                        <span>{hotel.needsReview.join(' · ')}</span>
                      </div>
                    ) : null}
                    {hotel?.remark ? (
                      <div className={cn('text-[10.5px] px-2.5 py-2 rounded-lg', theme === 'light' ? 'bg-slate-50 text-slate-500' : 'bg-white/5 text-white/50')}>
                        {hotel.remark}
                      </div>
                    ) : null}
                  </div>
                );
              })}
              <button onClick={addLeg}
                className={cn('w-full py-2.5 rounded-xl text-[13px] font-bold border border-dashed transition active:scale-[0.98]',
                  theme === 'light' ? 'border-slate-300 text-slate-500 hover:border-slate-400 hover:text-slate-700' : 'border-white/20 text-white/50 hover:border-white/40')}>
                + Add another city / hotel
              </button>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className={cn('rounded-2xl border p-5 lg:sticky lg:top-4', theme === 'light' ? 'bg-white border-slate-200 shadow-[0_8px_30px_-8px_rgba(15,23,42,0.12)]' : 'bg-white/5 border-white/10')}>
              <div className="flex items-center gap-2 mb-4">
                <MapPin size={16} className="opacity-60" />
                <span className={cn('font-bold text-sm', getTextColor())}>Package Summary</span>
              </div>

              <div className="space-y-2.5">
                {legQuotes.map(l => (
                  <div key={l.leg.id} className={cn('flex justify-between items-start text-[12.5px] pb-2 border-b', getBorderClass())}>
                    <div className="pr-2">
                      <div className={cn('font-semibold', getTextColor())}>{l.hotel.name}</div>
                      <div className={getSecondaryTextColor()}>{l.room.name} · {nightsLabel(l.leg.nights)}</div>
                    </div>
                    <span className={cn('font-mono font-bold shrink-0', l.quote.isOnRequest ? 'text-amber-500' : getTextColor())}>
                      {l.quote.isOnRequest ? 'On Req.' : fmtINR(l.quote.sellingPrice)}
                    </span>
                  </div>
                ))}
                {anyOnRequest && (
                  <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
                    <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                    <p className="text-[11px] leading-relaxed">One or more selections are On Request — confirm with the supplier before quoting a total.</p>
                  </div>
                )}
                {!anyOnRequest && legQuotes.length > 0 && (
                  <div className={cn('flex justify-between items-center mt-2 p-3 rounded-xl', theme === 'light' ? 'bg-slate-900 text-white' : 'bg-white/10')}>
                    <span className="text-[13px] font-bold uppercase tracking-wide">Grand Total</span>
                    <span className="text-xl font-bold font-mono">{fmtINR(packageTotal.sellingPrice)}</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-4">
                <button onClick={downloadPdf} disabled={pdfBusy}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-slate-900 text-white text-[13px] font-bold hover:bg-slate-800 active:scale-[0.97] transition disabled:opacity-60">
                  {pdfBusy ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} PDF
                </button>
                <button onClick={copyText}
                  className={cn('flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-[13px] font-bold border active:scale-[0.97] transition',
                    theme === 'light' ? 'bg-white border-slate-200 text-slate-700 hover:border-slate-400' : 'bg-white/5 border-white/10 text-white/80')}>
                  <Copy size={15} /> Copy
                </button>
              </div>
              <button onClick={openWhatsApp}
                className="w-full flex items-center justify-center gap-1.5 py-2.5 mt-2 rounded-lg bg-emerald-600 text-white text-[13px] font-bold hover:bg-emerald-500 active:scale-[0.97] transition">
                Share on WhatsApp
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row lg:items-start gap-3">
        <div className="flex-1 min-w-0 space-y-3">
          <RateWallControls
            jumps={jumps}
            allLabel="All Gujarat"
            values={wall}
            cities={WALL_CITIES}
            onChange={patch => { setWall(w => ({ ...w, ...patch })); if (patch.city) setPicked(new Set()); }}
          />

          {flatEntries.length === 0 && (
            <p className={cn('text-[12px] text-center py-8', getSecondaryTextColor())}>
              No hotels listed for {cityLabel} on these dates.
            </p>
          )}

          {flatEntries.length > 0 && visibleEntries.length === 0 && (
            <p className={cn('text-[12px] text-center py-8', getSecondaryTextColor())}>
              Nothing fits that budget for {cityLabel} on these dates. Turn off "Hide over budget" to see everything.
            </p>
          )}

          {/* Answers "which five are under, which are the best fit, which are
              over, and by how much" without the agent having to scan and
              count every badge by eye — the wall is already sorted this way,
              this just states the totals up front. */}
          {budgetCounts && (budgetCounts.bestFit + budgetCounts.under + budgetCounts.over > 0) && (
            <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold px-0.5 -mt-1',
              getSecondaryTextColor())}>
              {budgetCounts.bestFit > 0 && (
                <span className="flex items-center gap-1 text-emerald-600">
                  <Star size={11} className="fill-current shrink-0" /> {budgetCounts.bestFit} best fit
                </span>
              )}
              {budgetCounts.under > 0 && <span>{budgetCounts.under} under budget</span>}
              {budgetCounts.over > 0 && <span className="text-rose-500">{budgetCounts.over} over budget</span>}
            </div>
          )}

          {/* One flowing grid across every tier — a band with only 1-2 hotels
              no longer leaves the rest of that row empty while the next tier
              starts on a new line. The tier is now a badge ON each card
              (see flattenBandedWall in rateWall.ts) rather than a section
              header above a group of cards. */}
          <div className="crm-rate-grid">
            {visibleEntries.map(({ entry, bandId, bandLabel }) => (
              <RateWallCard key={entry.hotelId} entry={entry} preferredPlan={preferredPlan}
                budget={budgetStatus(entry.cheapestSelling, totalBudget)}
                bandTone={
                  bandId === 'premium' ? 'border-l-violet-400'
                    : bandId === 'mid' ? 'border-l-sky-400'
                    : bandId === 'similar' ? 'border-l-slate-400'
                    : bandId === 'onrequest' ? 'border-l-amber-400'
                    : 'border-l-emerald-400'
                }
                bandBadgeLabel={bandLabel || undefined}
                bandBadgeClass={
                  bandId === 'premium' ? 'bg-violet-100 text-violet-700'
                    : bandId === 'mid' ? 'bg-sky-100 text-sky-700'
                    : bandId === 'similar' ? 'bg-slate-100 text-slate-700'
                    : bandId === 'onrequest' ? 'bg-amber-100 text-amber-700'
                    : 'bg-emerald-100 text-emerald-700'
                }
                selectedKeys={picked} onToggle={togglePick} />
            ))}
          </div>
        </div>
        <RateWallTray
          selections={pickedSelections}
          onRemove={togglePick}
          total={pickedTotal}
          onCopy={copyText}
          onPdf={downloadPdf}
          onSend={openWhatsApp}
          pdfBusy={pdfBusy}
        />
        </div>
      )}
    </div>
  );
};
