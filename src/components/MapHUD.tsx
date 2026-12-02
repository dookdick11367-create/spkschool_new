import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  MapPin,
  Moon,
  RotateCcw,
  Search,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import {
  CAMPUS_PLACES,
  CampusPlace,
  CampusZone,
} from '../data/campusData';

interface MapHUDProps {
  selectedId: string | null;
  timeOfDay: number;
  showLabels: boolean;
  onSelectPlace: (id: string) => void;
  onResetOverview: () => void;
  onChangeTimeOfDay: (hour: number) => void;
  onToggleLabels: () => void;
}

const ZONE_TABS: { id: 'all' | CampusZone; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'center', label: 'โซนกลาง' },
  { id: 'left', label: 'โซนซ้าย' },
  { id: 'right', label: 'โซนขวา' },
  { id: 'front', label: 'ด้านหน้า' },
];

function formatThaiTime(hourFloat: number): string {
  const h = Math.floor(hourFloat);
  const m = Math.round((hourFloat - h) * 60);
  const hh = String(m === 60 ? h + 1 : h).padStart(2, '0');
  const mm = String(m === 60 ? 0 : m).padStart(2, '0');
  return `${hh}:${mm} น.`;
}

export default function MapHUD({
  selectedId,
  timeOfDay,
  showLabels,
  onSelectPlace,
  onResetOverview,
  onChangeTimeOfDay,
  onToggleLabels,
}: MapHUDProps) {
  const [menuOpen, setMenuOpen] = useState(true);
  const [zoneFilter, setZoneFilter] = useState<'all' | CampusZone>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const isNightUI = timeOfDay >= 18.2 || timeOfDay <= 6.2;

  const filteredPlaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CAMPUS_PLACES.filter((p) => {
      const matchZone = zoneFilter === 'all' || p.zone === zoneFilter;
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.number.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.zoneLabel.toLowerCase().includes(q);
      return matchZone && matchQuery;
    });
  }, [zoneFilter, searchQuery]);

  const selectedPlace: CampusPlace | null = useMemo(
    () => CAMPUS_PLACES.find((p) => p.id === selectedId) ?? null,
    [selectedId]
  );

  const selectedIndex = useMemo(
    () => (selectedId ? CAMPUS_PLACES.findIndex((p) => p.id === selectedId) : -1),
    [selectedId]
  );

  const handleStepPlace = (delta: number) => {
    if (selectedIndex < 0) {
      onSelectPlace(CAMPUS_PLACES[0].id);
      return;
    }
    const nextIdx =
      (selectedIndex + delta + CAMPUS_PLACES.length) % CAMPUS_PLACES.length;
    onSelectPlace(CAMPUS_PLACES[nextIdx].id);
  };

  const panelBase = isNightUI
    ? 'bg-slate-900/95 text-slate-100 border-slate-700'
    : 'bg-white/95 text-slate-900 border-slate-200';

  const mutedText = isNightUI ? 'text-slate-400' : 'text-slate-500';
  const subtleSurface = isNightUI
    ? 'bg-slate-800 border-slate-700 text-slate-200'
    : 'bg-slate-100 border-slate-200 text-slate-700';

  const timePhaseLabel =
    timeOfDay >= 19.0 || timeOfDay < 6.0
      ? 'กลางคืน'
      : timeOfDay >= 16.5
        ? 'ยามเย็น'
        : 'กลางวัน';

  return (
    <>
      {/* LEFT PANEL: School Header + Building Selector Menu */}
      <aside
        aria-label="เมนูเลือกอาคารโรงเรียนสารคามพิทยาคม"
        className={`fixed top-4 left-4 z-30 flex flex-col rounded-2xl border shadow-xl transition-all duration-200 ${panelBase} ${
          menuOpen ? 'w-[304px] max-h-[calc(100vh-2rem)]' : 'w-auto'
        }`}
      >
        {/* Top School Title Row */}
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <h1 className="font-display text-base font-bold leading-tight truncate">
              โรงเรียนสารคามพิทยาคม
            </h1>
            <div className={`flex items-center gap-1.5 text-xs mt-0.5 ${mutedText}`}>
              <span>แผนที่ 3 มิติ</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">20 อาคาร</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            title={menuOpen ? 'ย่อเมนูอาคาร' : 'เปิดเมนูอาคาร'}
            aria-expanded={menuOpen}
            className={`shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors cursor-pointer ${
              isNightUI
                ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
            }`}
          >
            {menuOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>

        {menuOpen && (
          <div
            className={`flex flex-col min-h-0 border-t ${
              isNightUI ? 'border-slate-800' : 'border-slate-100'
            }`}
          >
            {/* Search Box + Overview Button */}
            <div className="px-3 pt-3 pb-2 space-y-2">
              <div className="relative">
                <Search
                  className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${mutedText}`}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อ หรือเลขอาคาร..."
                  className={`w-full pl-9 pr-8 py-2 text-sm rounded-xl border outline-none transition-colors ${
                    isNightUI
                      ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-sky-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-sky-500'
                  }`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="ล้างคำค้นหา"
                    className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded hover:opacity-80 cursor-pointer ${mutedText}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Zone Filter Tabs */}
              <div
                className={`flex items-center gap-1 p-1 rounded-xl border overflow-x-auto ${subtleSurface}`}
              >
                {ZONE_TABS.map((tab) => {
                  const active = zoneFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setZoneFilter(tab.id)}
                      className={`px-2 py-1 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-sky-600 text-white shadow-sm'
                          : isNightUI
                            ? 'text-slate-300 hover:text-white'
                            : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Building List */}
            <div className="campus-scroll overflow-y-auto px-3 pb-2 space-y-1 max-h-[calc(100vh-230px)]">
              {filteredPlaces.length === 0 ? (
                <div className={`py-6 text-center text-sm ${mutedText}`}>
                  ไม่พบอาคารที่ค้นหา
                </div>
              ) : (
                filteredPlaces.map((place) => {
                  const isActive = selectedId === place.id;
                  return (
                    <button
                      key={place.id}
                      type="button"
                      onClick={() => onSelectPlace(place.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                        isActive
                          ? isNightUI
                            ? 'bg-sky-600 text-white'
                            : 'bg-sky-600 text-white shadow-sm'
                          : isNightUI
                            ? 'hover:bg-slate-800 text-slate-200'
                            : 'hover:bg-slate-100 text-slate-800'
                      }`}
                    >
                      <span
                        className="inline-flex items-center justify-center w-6 h-6 rounded-lg text-xs font-bold font-mono-num text-white shrink-0"
                        style={{ backgroundColor: place.accentHex }}
                      >
                        {place.number}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium truncate leading-snug">
                          {place.name}
                        </div>
                        <div
                          className={`text-[11px] truncate ${
                            isActive ? 'text-sky-100' : mutedText
                          }`}
                        >
                          {place.zoneLabel} · {place.category}
                        </div>
                      </div>
                      <MapPin
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive ? 'text-white' : 'opacity-30'
                        }`}
                      />
                    </button>
                  );
                })
              )}
            </div>

            {/* Bottom Overview Action */}
            <div
              className={`p-3 border-t ${
                isNightUI ? 'border-slate-800' : 'border-slate-100'
              }`}
            >
              <button
                type="button"
                onClick={onResetOverview}
                className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
                  isNightUI
                    ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-100'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-800'
                }`}
              >
                <Compass className="w-4 h-4 text-sky-500" />
                <span className="whitespace-nowrap">มุมมองภาพรวมโรงเรียน</span>
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* RIGHT PANEL: Day / Night Time Control Bar */}
      <aside
        aria-label="แถบปรับเวลากลางวันและกลางคืน"
        className={`fixed top-4 right-4 z-30 w-[228px] rounded-2xl border shadow-xl p-3.5 transition-colors duration-200 ${panelBase}`}
      >
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            {timePhaseLabel === 'กลางคืน' ? (
              <Moon className="w-4 h-4 text-amber-400" />
            ) : timePhaseLabel === 'ยามเย็น' ? (
              <Sunset className="w-4 h-4 text-orange-500" />
            ) : (
              <Sun className="w-4 h-4 text-amber-500" />
            )}
            <span className="font-display text-sm font-semibold whitespace-nowrap">
              เวลา: {timePhaseLabel}
            </span>
          </div>
          <span className="font-mono-num text-xs font-semibold px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-300">
            {formatThaiTime(timeOfDay)}
          </span>
        </div>

        {/* Continuous Time Slider (06:00 - 22:30) */}
        <div className="mb-3">
          <input
            type="range"
            min={6}
            max={22.5}
            step={0.1}
            value={timeOfDay}
            onChange={(e) => onChangeTimeOfDay(parseFloat(e.target.value))}
            aria-label="เลื่อนปรับเวลาในโรงเรียน"
            className="w-full accent-sky-600 cursor-pointer h-2 rounded-lg"
          />
          <div className={`flex justify-between text-[11px] font-mono-num mt-1 ${mutedText}`}>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>22:30</span>
          </div>
        </div>

        {/* Quick Time Presets */}
        <div className={`grid grid-cols-3 gap-1 p-1 rounded-xl border mb-3 ${subtleSurface}`}>
          <button
            type="button"
            onClick={() => onChangeTimeOfDay(10.5)}
            className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              timeOfDay >= 7 && timeOfDay < 16.5
                ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
                : 'hover:opacity-80'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>กลางวัน</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTimeOfDay(17.75)}
            className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              timeOfDay >= 16.5 && timeOfDay < 19.0
                ? 'bg-orange-500 text-white font-semibold shadow-sm'
                : 'hover:opacity-80'
            }`}
          >
            <Sunset className="w-3.5 h-3.5" />
            <span>เย็น</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTimeOfDay(20.75)}
            className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              timeOfDay >= 19.0 || timeOfDay < 7.0
                ? 'bg-indigo-600 text-white font-semibold shadow-sm'
                : 'hover:opacity-80'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>กลางคืน</span>
          </button>
        </div>

        {/* Secondary Controls: Label Toggle & Camera Reset */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleLabels}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl text-xs font-medium border whitespace-nowrap transition-colors cursor-pointer ${
              isNightUI
                ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-200'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{showLabels ? 'ซ่อนป้ายชื่อ' : 'แสดงป้ายชื่อ'}</span>
          </button>

          <button
            type="button"
            onClick={onResetOverview}
            title="รีเซ็ตมุมมองกล้อง"
            className={`inline-flex items-center justify-center p-1.5 rounded-xl border transition-colors cursor-pointer ${
              isNightUI
                ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-200'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* BOTTOM SELECTED BUILDING DETAIL CARD */}
      {selectedPlace && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(520px,calc(100vw-2rem))] rounded-2xl border shadow-2xl p-4 transition-colors duration-200 ${panelBase}`}
        >
          <div className="flex items-start gap-3">
            <span
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl text-base font-bold font-mono-num text-white shrink-0 mt-0.5"
              style={{ backgroundColor: selectedPlace.accentHex }}
            >
              {selectedPlace.number}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold leading-snug truncate">
                  {selectedPlace.name}
                </h2>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStepPlace(-1)}
                    aria-label="อาคารก่อนหน้า"
                    className={`p-1.5 rounded-lg border cursor-pointer ${
                      isNightUI
                        ? 'border-slate-700 hover:bg-slate-800'
                        : 'border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepPlace(1)}
                    aria-label="อาคารถัดไป"
                    className={`p-1.5 rounded-lg border cursor-pointer ${
                      isNightUI
                        ? 'border-slate-700 hover:bg-slate-800'
                        : 'border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onResetOverview}
                    aria-label="ปิดรายละเอียด"
                    className={`p-1.5 rounded-lg border cursor-pointer ${
                      isNightUI
                        ? 'border-slate-700 hover:bg-slate-800'
                        : 'border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className={`text-xs mt-0.5 mb-1.5 ${mutedText}`}>
                <span>{selectedPlace.zoneLabel}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{selectedPlace.category}</span>
              </div>

              <p className={`text-sm leading-relaxed ${isNightUI ? 'text-slate-300' : 'text-slate-600'}`}>
                {selectedPlace.description}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Bottom-Right Camera Controls Hint (only when no card overlaps on small screens) */}
      <div
        className={`hidden md:flex fixed bottom-4 right-4 z-20 items-center gap-2 px-3 py-1.5 rounded-xl border text-xs pointer-events-none ${panelBase}`}
      >
        <span>ลากซ้าย: หมุน 360°</span>
        <span aria-hidden="true">·</span>
        <span>ลากขวา: เลื่อนแผนที่</span>
        <span aria-hidden="true">·</span>
        <span>สกรอลล์: ซูม</span>
      </div>
    </>
  );
}
