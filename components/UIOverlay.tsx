import React, { useMemo } from 'react';
import { 
  Play, 
  Pause, 
  Navigation,
  Clock,
  Activity,
  MapPin,
  Thermometer,
  Wind,
  Eye,
  EyeOff,
  Users,
  Waves,
  Footprints,
  Home,
  Heart,
  Scale,
  Zap,
  Anchor
} from 'lucide-react';
import { penguins } from '../services/mockData';

interface UIOverlayProps {
  selectedPenguinIds: string[];
  onTogglePenguin: (id: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  isPlaying: boolean;
  setIsPlaying: (p: boolean) => void;
  progress: number;
  setProgress: (p: number) => void;
  playbackSpeed: number;
  setPlaybackSpeed: (s: number) => void;
}

const UIOverlay: React.FC<UIOverlayProps> = ({
  selectedPenguinIds,
  onTogglePenguin,
  onSelectAll,
  onDeselectAll,
  isPlaying,
  setIsPlaying,
  progress,
  setProgress,
  playbackSpeed,
  setPlaybackSpeed
}) => {
  
  const getJourneyPhase = () => {
    if (progress < 0.1) return { label: 'GROUP HUDDLE', icon: Users, color: 'text-amber-600' };
    if (progress < 0.3) return { label: 'FORMATION MARCH', icon: Footprints, color: 'text-slate-900' };
    if (progress < 0.7) return { label: 'FORAGING SWIM', icon: Waves, color: 'text-sky-700' };
    if (progress < 0.9) return { label: 'RETURN TREK', icon: Footprints, color: 'text-emerald-700' };
    return { label: 'REGROUPING', icon: Home, color: 'text-purple-700' };
  };

  const currentPhase = getJourneyPhase();
  const PhaseIcon = currentPhase.icon;

  const speedOptions = [1, 5, 10, 25];

  const focusedPenguin = useMemo(() => {
    if (selectedPenguinIds.length === 1) {
      return penguins.find(p => p.id === selectedPenguinIds[0]);
    }
    return null;
  }, [selectedPenguinIds]);

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4 md:p-8 font-light text-slate-900">
      
      {/* Top Section */}
      <div className="flex flex-col md:flex-row justify-between items-start pointer-events-auto gap-4 md:gap-0 w-full">
        
        {/* Left Column Container (Mobile: Full Width, Desktop: Auto) */}
        <div className="flex flex-col gap-4 md:gap-8 w-full md:w-auto overflow-hidden">
          
          {/* Header Row: Title & Mobile Env Data */}
          <div className="flex justify-between items-start w-full md:w-auto">
              
              {/* Title & Actions */}
              <div>
                <h1 className="text-3xl md:text-4xl tracking-tighter font-light mb-1 opacity-90 text-black drop-shadow-sm">
                  Penguin Story
                </h1>
                <div className="flex gap-4 text-xs tracking-widest opacity-60 uppercase font-semibold">
                  <button onClick={onSelectAll} className="hover:text-black transition-colors">Select All</button>
                  <button onClick={onDeselectAll} className="hover:text-black transition-colors">Clear</button>
                </div>
              </div>

              {/* Mobile Only: Environmental Data - Compact */}
              <div className="flex md:hidden flex-col items-end space-y-3 pt-1">
                  <div className="flex flex-col items-end">
                      <div className="text-2xl font-extralight tracking-tighter opacity-90 text-black leading-none">-24°</div>
                      <div className="flex items-center gap-1 opacity-60 text-[8px] font-medium">
                        <Thermometer className="w-3 h-3" />
                      </div>
                  </div>
                   <div className="flex flex-col items-end">
                      <div className="text-lg font-extralight tracking-tighter opacity-90 text-black leading-none">42 <span className="text-[10px] text-slate-700/60">km/h</span></div>
                      <div className="flex items-center gap-1 opacity-60 text-[8px] font-medium">
                        <Wind className="w-3 h-3" />
                      </div>
                  </div>
              </div>
          </div>

          {/* List - Horizontal scroll on mobile */}
          <div className="flex flex-row md:flex-col gap-4 overflow-x-auto md:overflow-visible pb-2 md:pb-0 w-full md:w-auto scrollbar-hide mask-fade-right">
            {penguins.map(p => {
              const isSelected = selectedPenguinIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => onTogglePenguin(p.id)}
                  className={`flex items-center gap-2 md:gap-4 shrink-0 group transition-all duration-300 ${
                    isSelected ? 'opacity-100 translate-y-[-2px] md:translate-y-0 md:translate-x-1' : 'opacity-40 hover:opacity-80'
                  }`}
                >
                  <div className="relative flex items-center justify-center">
                    <div 
                      className={`w-2 h-2 rounded-full shadow-sm transition-transform ${isSelected ? 'scale-125' : 'scale-100'}`} 
                      style={{ backgroundColor: p.color, }}
                    />
                  </div>
                  
                  <div className="text-left">
                    <div className="text-sm md:text-lg leading-none tracking-wide font-medium">{p.name}</div>
                    <div className="text-[8px] md:text-[10px] uppercase tracking-wider opacity-70 ml-px mt-0.5 whitespace-nowrap">{p.stats.species}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Environmental Data - Desktop Only */}
        <div className="hidden md:flex flex-col items-end space-y-6">
          <div className="flex flex-col items-end">
            <div className="text-3xl md:text-5xl font-extralight tracking-tighter opacity-90 text-black">-24°</div>
            <div className="flex items-center gap-2 opacity-60 text-xs md:text-sm font-medium">
               <span className="uppercase tracking-widest text-[8px] md:text-[10px]">Temperature</span>
               <Thermometer className="w-2 h-2 md:w-3 md:h-3" />
            </div>
          </div>
          
          <div className="flex flex-col items-end">
            <div className="text-xl md:text-3xl font-extralight tracking-tighter opacity-90 text-black">42 <span className="text-xs md:text-base text-slate-700/60">km/h</span></div>
            <div className="flex items-center gap-2 opacity-60 text-xs md:text-sm font-medium">
               <span className="uppercase tracking-widest text-[8px] md:text-[10px]">Wind Speed</span>
               <Wind className="w-2 h-2 md:w-3 md:h-3" />
            </div>
          </div>
        </div>
      </div>

      {/* Footer Controls - Floating Minimal */}
      <div className="pointer-events-auto pb-4 relative z-10">
        <div className="flex flex-col md:flex-row items-end gap-4 md:gap-6">
          
          <div className="flex w-full md:w-auto items-center justify-between md:justify-start gap-4">
             {/* Play/Pause */}
             <button
               onClick={() => setIsPlaying(!isPlaying)}
               className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-slate-900 text-white flex items-center justify-center hover:bg-slate-700 transition-transform active:scale-95 shadow-xl shrink-0"
             >
               {isPlaying ? <Pause className="w-4 h-4 md:w-5 md:h-5 fill-current" /> : <Play className="w-4 h-4 md:w-5 md:h-5 fill-current ml-1" />}
             </button>
             
             {/* Mobile Speed Controls (Moved here for better layout) */}
             <div className="flex md:hidden gap-2">
                 {speedOptions.map((speed) => (
                  <button
                    key={speed}
                    onClick={() => setPlaybackSpeed(speed)}
                    className={`text-[10px] font-bold px-2 py-1 rounded transition-colors ${
                      playbackSpeed === speed
                        ? 'bg-slate-900 text-white' 
                        : 'bg-slate-200 text-slate-500 hover:bg-slate-300'
                    }`}
                  >
                    {speed}x
                  </button>
                ))}
             </div>
          </div>

          {/* Timeline */}
          <div className="flex-grow w-full pb-3">
             <div className="flex justify-between items-end mb-2">
                <div className="flex items-center gap-2 text-xs md:text-sm font-bold tracking-wide">
                   <PhaseIcon className={`w-3 h-3 md:w-4 md:h-4 ${currentPhase.color}`} />
                   <span className="opacity-90">{currentPhase.label}</span>
                </div>
                <div className="hidden md:flex gap-2">
                   {speedOptions.map((speed) => (
                    <button
                      key={speed}
                      onClick={() => setPlaybackSpeed(speed)}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded transition-colors ${
                        playbackSpeed === speed
                          ? 'bg-slate-900 text-white' 
                          : 'bg-slate-200 text-slate-500 hover:bg-slate-300'
                      }`}
                    >
                      {speed}x
                    </button>
                  ))}
                </div>
             </div>

             {/* Minimal Progress Bar */}
             <div className="relative h-2 md:h-px w-full bg-transparent md:bg-slate-300 group cursor-pointer py-2 flex items-center"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = e.clientX - rect.left;
                    const newProgress = Math.max(0, Math.min(1, x / rect.width));
                    setProgress(newProgress);
                    setIsPlaying(false);
                  }}>
                {/* Visual Track */}
                <div className="absolute top-1/2 -translate-y-1/2 left-0 w-full h-1 md:h-px bg-slate-300 rounded-full" />
                <div 
                  className="absolute top-1/2 -translate-y-1/2 left-0 h-1.5 md:h-1 bg-slate-900 transition-all duration-75 rounded-full"
                  style={{ width: `${progress * 100}%` }}
                />
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.0001"
                  value={progress}
                  onChange={(e) => {
                    setProgress(parseFloat(e.target.value));
                    setIsPlaying(false);
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
             </div>
          </div>
        </div>
      </div>
      
      {/* Character Details Card - Pops up when single penguin selected */}
      {focusedPenguin && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 md:left-auto md:translate-x-0 md:right-8 md:-translate-y-1/2 pointer-events-none z-20 w-full px-4 md:w-auto md:px-0 flex justify-center">
            <div className="bg-slate-900/95 md:bg-slate-900/90 backdrop-blur-xl p-6 md:p-8 rounded-3xl text-white w-full max-w-[320px] md:w-80 pointer-events-auto border border-white/10 shadow-2xl transition-all duration-500 animate-[fadeIn_0.5s_ease-out]">
                
                {/* Header */}
                <div className="flex items-center gap-5 mb-6 md:mb-8">
                    <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl flex items-center justify-center bg-gradient-to-br from-white/10 to-white/5 border border-white/10 shadow-inner rotate-3 hover:rotate-0 transition-transform duration-500">
                         <div style={{ backgroundColor: focusedPenguin.color }} className="w-6 h-6 md:w-8 md:h-8 rounded-full shadow-[0_0_20px_currentColor] animate-pulse" />
                    </div>
                    <div>
                        <h2 className="text-2xl md:text-3xl font-light tracking-tight leading-none mb-1">{focusedPenguin.name}</h2>
                        <div className="text-[9px] md:text-[10px] uppercase tracking-[0.2em] opacity-50 font-bold text-sky-300 whitespace-nowrap overflow-hidden text-ellipsis max-w-[140px]">{focusedPenguin.stats.species}</div>
                    </div>
                </div>
                
                {/* Stats Grid */}
                <div className="grid grid-cols-2 gap-y-6 md:gap-y-8 gap-x-4">
                     <div className="flex flex-col gap-1 md:gap-1.5 group">
                        <span className="text-[8px] md:text-[9px] uppercase tracking-widest opacity-30 group-hover:opacity-60 transition-opacity">Heart Rate</span>
                        <div className="flex items-center gap-2 md:gap-3 text-xl md:text-2xl font-extralight">
                            <Heart className="w-4 h-4 md:w-5 md:h-5 text-rose-500 fill-rose-500/20 animate-pulse" />
                            {focusedPenguin.stats.heartRate}
                        </div>
                     </div>
                     
                     <div className="flex flex-col gap-1 md:gap-1.5 group">
                        <span className="text-[8px] md:text-[9px] uppercase tracking-widest opacity-30 group-hover:opacity-60 transition-opacity">Age</span>
                        <div className="flex items-center gap-2 md:gap-3 text-xl md:text-2xl font-extralight">
                            <div className="text-emerald-400 font-bold text-xs md:text-base">Yrs</div>
                            {focusedPenguin.stats.age}
                        </div>
                     </div>

                     <div className="flex flex-col gap-1 md:gap-1.5 group">
                        <span className="text-[8px] md:text-[9px] uppercase tracking-widest opacity-30 group-hover:opacity-60 transition-opacity">Weight</span>
                        <div className="flex items-center gap-2 md:gap-3 text-xl md:text-2xl font-extralight">
                            <Scale className="w-4 h-4 md:w-5 md:h-5 text-sky-400" />
                            {focusedPenguin.stats.weight} <span className="text-xs md:text-sm opacity-30">kg</span>
                        </div>
                     </div>

                     <div className="flex flex-col gap-1 md:gap-1.5 group">
                        <span className="text-[8px] md:text-[9px] uppercase tracking-widest opacity-30 group-hover:opacity-60 transition-opacity">Dive Depth</span>
                        <div className="flex items-center gap-2 md:gap-3 text-xl md:text-2xl font-extralight">
                            <Anchor className="w-4 h-4 md:w-5 md:h-5 text-amber-400" />
                            {focusedPenguin.stats.depth} <span className="text-xs md:text-sm opacity-30">m</span>
                        </div>
                     </div>
                </div>

                {/* Status Bar */}
                <div className="mt-6 md:mt-8 pt-4 md:pt-6 border-t border-white/5">
                    <div className="flex justify-between items-center text-[10px] md:text-xs">
                        <span className="uppercase tracking-widest opacity-30">Signal Status</span>
                        <span className="font-bold text-emerald-400 tracking-wider flex items-center gap-2 bg-emerald-400/10 px-2 md:px-3 py-1 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"/>
                            {focusedPenguin.stats.status}
                        </span>
                    </div>
                </div>
                
                {/* Close button for mobile */}
                <button 
                  onClick={onDeselectAll}
                  className="absolute top-4 right-4 text-white/20 hover:text-white md:hidden"
                >
                   <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
            </div>
        </div>
      )}
    </div>
  );
};

export default UIOverlay;