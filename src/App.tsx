/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { format, addHours, startOfDay, isWithinInterval, parseISO, setHours, getHours } from 'date-fns';
import { formatInTimeZone, toZonedTime } from 'date-fns-tz';
import { 
  Clock, 
  Globe, 
  Plus, 
  X, 
  Share2, 
  Copy, 
  Check, 
  Calendar,
  Info,
  ExternalLink
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Constants & Types ---

interface TimezoneOption {
  id: string;
  name: string;
  tz: string;
}

const DEFAULT_TIMEZONES: TimezoneOption[] = [
  { id: 'ny', name: 'New York', tz: 'America/New_York' },
  { id: 'london', name: 'London', tz: 'Europe/London' },
  { id: 'la', name: 'Los Angeles', tz: 'America/Los_Angeles' },
  { id: 'toronto', name: 'Toronto', tz: 'America/Toronto' },
  { id: 'berlin', name: 'Berlin', tz: 'Europe/Berlin' },
  { id: 'dubai', name: 'Dubai', tz: 'Asia/Dubai' },
  { id: 'sydney', name: 'Sydney', tz: 'Australia/Sydney' },
];

const WORKING_HOURS_START = 9;
const WORKING_HOURS_END = 17;

// --- Telegram SDK Helper ---
declare global {
  interface Window {
    show_10710783?: (config?: string | {
      type: string;
      inAppSettings?: {
        frequency: number;
        capping: number;
        interval: number;
        timeout: number;
        everyPage: boolean;
      }
    }) => Promise<void>;
    Telegram?: {
      WebApp: {
        version: string;
        isVersionAtLeast: (version: string) => boolean;
        ready: () => void;
        expand: () => void;
        close: () => void;
        MainButton: {
          text: string;
          show: () => void;
          hide: () => void;
          onClick: (callback: () => void) => void;
        };
        HapticFeedback: {
          impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
          notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
        };
        shareToStory: (media_url: string, params?: any) => void;
        switchInlineQuery: (query: string, choose_chat_types?: string[]) => void;
      };
    };
  }
}

export default function App() {
  const [selectedTzs, setSelectedTzs] = useState<TimezoneOption[]>([
    DEFAULT_TIMEZONES[0], // NY
    DEFAULT_TIMEZONES[1], // London
  ]);
  const [baseDate, setBaseDate] = useState<Date>(new Date());
  const [preferredStart, setPreferredStart] = useState(9);
  const [preferredEnd, setPreferredEnd] = useState(17);
  const [copied, setCopied] = useState(false);
  const [isPro, setIsPro] = useState(false);

  useEffect(() => {
    if (window.Telegram?.WebApp) {
      const webApp = window.Telegram.WebApp;
      webApp.ready();
      
      // expand() is supported since 6.0, but let's be safe
      if (webApp.expand) {
        webApp.expand();
      }
    }

    // Initialize In-App Interstitial
    if (typeof window.show_10710783 === 'function') {
      window.show_10710783({
        type: 'inApp',
        inAppSettings: {
          frequency: 2,
          capping: 0.1,
          interval: 30,
          timeout: 5,
          everyPage: false
        }
      });
    }
  }, []);

  // --- Logic ---

  const handleAdTrigger = () => {
    if (typeof window.show_10710783 === 'function') {
      window.show_10710783('pop').then(() => {
        // Reward function: Executed after user watches the ad
        setIsPro(true);
        
        const webApp = window.Telegram?.WebApp;
        if (webApp && webApp.isVersionAtLeast('6.1') && webApp.HapticFeedback) {
          webApp.HapticFeedback.notificationOccurred('success');
        }
      }).catch((err) => {
        console.error('Ad failed to show', err);
      });
    } else {
      // Fallback to smartlink if SDK function not ready
      window.open('https://your-monetag-smartlink-url.com', '_blank');
    }
  };

  const hoursArray = Array.from({ length: 24 }, (_, i) => i);

  const getOverlapStatus = (hour: number, tz: string) => {
    const date = setHours(startOfDay(baseDate), hour);
    const zonedDate = toZonedTime(date, tz);
    const zonedHour = getHours(zonedDate);
    
    if (zonedHour >= preferredStart && zonedHour < preferredEnd) {
      return 'working'; // Within preferred hours
    } else if (zonedHour >= 7 && zonedHour < 22) {
      return 'available'; // Reasonable hours (7am - 10pm)
    }
    return 'sleeping';
  };

  const suggestions = useMemo(() => {
    const results: { hour: number; score: number }[] = [];
    
    for (let h = 0; h < 24; h++) {
      let score = 0;
      let allAvailable = true;
      
      selectedTzs.forEach(tz => {
        const status = getOverlapStatus(h, tz.tz);
        if (status === 'working') score += 2;
        else if (status === 'available') score += 1;
        else allAvailable = false;
      });

      if (allAvailable) {
        results.push({ hour: h, score });
      }
    }

    return results.sort((a, b) => b.score - a.score).slice(0, 3);
  }, [selectedTzs, preferredStart, preferredEnd, baseDate]);

  const handleCopy = () => {
    if (suggestions.length === 0) return;
    
    const bestHour = suggestions[0].hour;
    const date = setHours(startOfDay(baseDate), bestHour);
    
    let text = `📅 Proposed Meeting Time:\n`;
    selectedTzs.forEach(tz => {
      text += `📍 ${tz.name}: ${formatInTimeZone(date, tz.tz, 'MMM d, h:mm a')}\n`;
    });
    
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    
    const webApp = window.Telegram?.WebApp;
    if (webApp && webApp.isVersionAtLeast('6.1') && webApp.HapticFeedback) {
      webApp.HapticFeedback.notificationOccurred('success');
    }
  };

  const handleShare = () => {
    if (suggestions.length === 0) return;
    const bestHour = suggestions[0].hour;
    const date = setHours(startOfDay(baseDate), bestHour);
    let text = `Meeting Suggestion:\n`;
    selectedTzs.forEach(tz => {
      text += `${tz.name}: ${formatInTimeZone(date, tz.tz, 'h:mm a')}\n`;
    });

    const webApp = window.Telegram?.WebApp;
    if (webApp) {
      if (webApp.isVersionAtLeast('6.7')) {
        webApp.switchInlineQuery(text);
      } else {
        // Fallback for older versions: just copy to clipboard (already done above)
        console.log('switchInlineQuery not supported on this version');
      }
    } else {
      handleCopy();
    }
  };

  const addTz = (tz: TimezoneOption) => {
    if (!selectedTzs.find(t => t.id === tz.id)) {
      setSelectedTzs([...selectedTzs, tz]);
    }
  };

  const removeTz = (id: string) => {
    setSelectedTzs(selectedTzs.filter(t => t.id !== id));
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1A1A1A] font-sans pb-20">
      {/* Header */}
      <header className="bg-white border-b border-black/5 px-6 py-8 sticky top-0 z-50">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0A0A0A]">Meeting Planner</h1>
            <p className="text-sm text-[#666] mt-1 italic font-serif">Global Timezone Sync</p>
          </div>
          <div className="bg-[#E9ECEF] p-2 rounded-full">
            <Globe className="w-6 h-6 text-[#495057]" />
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-8 space-y-8">
        
        {/* Timezone Selection */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-[#999]">Selected Timezones</h2>
            <span className="text-[10px] bg-black text-white px-2 py-0.5 rounded-full uppercase font-bold tracking-tighter">
              {selectedTzs.length} Active
            </span>
          </div>
          
          <div className="flex flex-wrap gap-2">
            <AnimatePresence>
              {selectedTzs.map(tz => (
                <motion.div 
                  key={tz.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="flex items-center gap-2 bg-white border border-black/10 px-3 py-2 rounded-xl shadow-sm"
                >
                  <span className="text-sm font-medium">{tz.name}</span>
                  <button 
                    onClick={() => removeTz(tz.id)}
                    className="p-1 hover:bg-red-50 rounded-full transition-colors"
                  >
                    <X className="w-3.5 h-3.5 text-red-400" />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
            
            {/* Add Dropdown or simple list for demo */}
            <div className="relative group">
              <button className="flex items-center gap-2 bg-black text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-zinc-800 transition-all active:scale-95 shadow-lg shadow-black/10">
                <Plus className="w-4 h-4" />
                Add City
              </button>
              <div className="absolute top-full left-0 mt-2 w-48 bg-white border border-black/10 rounded-2xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-40 p-2">
                {DEFAULT_TIMEZONES.filter(t => !selectedTzs.find(s => s.id === t.id)).map(tz => (
                  <button
                    key={tz.id}
                    onClick={() => addTz(tz)}
                    className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-zinc-50 transition-colors"
                  >
                    {tz.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Preferences */}
        <section className="bg-white rounded-3xl p-6 border border-black/5 shadow-sm space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-50 rounded-2xl flex items-center justify-center">
              <Clock className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <h3 className="font-semibold">Preferred Hours</h3>
              <p className="text-xs text-[#999]">Define your ideal working window</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold tracking-wider text-[#999]">Start Time</label>
              <select 
                value={preferredStart}
                onChange={(e) => setPreferredStart(Number(e.target.value))}
                className="w-full bg-[#F8F9FA] border-none rounded-xl px-4 py-3 text-sm font-medium focus:ring-2 focus:ring-black/5"
              >
                {hoursArray.map(h => (
                  <option key={h} value={h}>{h}:00</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold tracking-wider text-[#999]">End Time</label>
              <select 
                value={preferredEnd}
                onChange={(e) => setPreferredEnd(Number(e.target.value))}
                className="w-full bg-[#F8F9FA] border-none rounded-xl px-4 py-3 text-sm font-medium focus:ring-2 focus:ring-black/5"
              >
                {hoursArray.map(h => (
                  <option key={h} value={h}>{h}:00</option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Visual Timeline */}
        <section className="space-y-4 overflow-hidden">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-[#999]">Visual Timeline</h2>
          <div className="bg-white rounded-3xl border border-black/5 shadow-sm overflow-x-auto">
            <div className="min-w-[800px] p-6">
              <div className="grid grid-cols-[120px_1fr] gap-4">
                <div className="h-8"></div>
                <div className="flex justify-between px-2">
                  {[0, 6, 12, 18, 23].map(h => (
                    <span key={h} className="text-[10px] font-bold text-[#CCC]">{h}:00</span>
                  ))}
                </div>

                {selectedTzs.map(tz => (
                  <React.Fragment key={tz.id}>
                    <div className="flex items-center text-sm font-medium text-[#495057]">
                      {tz.name}
                    </div>
                    <div className="flex gap-1 h-8 items-center">
                      {hoursArray.map(h => {
                        const status = getOverlapStatus(h, tz.tz);
                        return (
                          <div 
                            key={h}
                            className={`flex-1 h-full rounded-sm transition-all ${
                              status === 'working' ? 'bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.3)]' :
                              status === 'available' ? 'bg-indigo-200' :
                              'bg-zinc-100'
                            }`}
                            title={`${h}:00 in ${tz.name}`}
                          />
                        );
                      })}
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Smart Suggestions */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-[#999]">Smart Suggestions</h2>
            <button 
              onClick={isPro ? undefined : handleAdTrigger}
              className={`text-[10px] font-bold flex items-center gap-1 transition-colors ${
                isPro ? 'text-emerald-600' : 'text-indigo-600 hover:text-indigo-700'
              }`}
            >
              {isPro ? (
                <>Pro Active <Check className="w-2.5 h-2.5" /></>
              ) : (
                <>Unlock Pro <ExternalLink className="w-2.5 h-2.5" /></>
              )}
            </button>
          </div>
          <div className="grid gap-3">
            {suggestions.length > 0 ? (
              suggestions.map((s, idx) => {
                const date = setHours(startOfDay(baseDate), s.hour);
                return (
                  <motion.div 
                    key={s.hour}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className={`p-5 rounded-3xl border flex items-center justify-between group cursor-pointer transition-all ${
                      idx === 0 ? 'bg-black text-white border-black shadow-xl scale-[1.02]' : 'bg-white border-black/5 hover:border-black/20'
                    }`}
                    onClick={handleCopy}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg ${
                        idx === 0 ? 'bg-white/20' : 'bg-zinc-100'
                      }`}>
                        {format(date, 'HH')}
                      </div>
                      <div>
                        <div className="font-bold flex items-center gap-2">
                          {format(date, 'h:mm a')}
                          {idx === 0 && <span className="text-[10px] bg-emerald-500 text-white px-2 py-0.5 rounded-full uppercase tracking-tighter">Best Match</span>}
                        </div>
                        <p className={`text-xs ${idx === 0 ? 'text-white/60' : 'text-[#999]'}`}>
                          Overlaps in all {selectedTzs.length} zones
                        </p>
                      </div>
                    </div>
                    <div className={`p-2 rounded-full transition-colors ${idx === 0 ? 'bg-white/10 group-hover:bg-white/20' : 'bg-zinc-50 group-hover:bg-zinc-100'}`}>
                      <Check className={`w-5 h-5 ${idx === 0 ? 'text-white' : 'text-zinc-400'}`} />
                    </div>
                  </motion.div>
                );
              })
            ) : (
              <div className="bg-white rounded-3xl p-8 border border-dashed border-black/10 text-center space-y-2">
                <Info className="w-8 h-8 text-zinc-300 mx-auto" />
                <p className="text-sm font-medium text-zinc-500">No perfect overlap found</p>
                <p className="text-xs text-zinc-400">Try adjusting your preferred hours</p>
              </div>
            )}
          </div>
        </section>

        {/* Monetized Section - Optimized for Tier 1 */}
        <section className="pt-4">
          <div 
            className="w-full bg-gradient-to-br from-indigo-50 to-white border border-indigo-100 rounded-3xl p-6 flex flex-col items-center text-center gap-4 shadow-sm"
          >
            <div className="w-12 h-12 bg-white rounded-2xl shadow-sm flex items-center justify-center">
              <Globe className="w-6 h-6 text-indigo-500" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-zinc-900">
                {isPro ? 'Thank you for your support!' : 'Support Free Development'}
              </h4>
              <p className="text-[11px] text-zinc-500 leading-relaxed max-w-[200px]">
                {isPro 
                  ? 'You have unlocked all premium suggestions and features.' 
                  : 'Help us keep this tool free for the remote community.'}
              </p>
            </div>
            
            {/* Monetag SDK Trigger */}
            <div id="ad-container" className="w-full min-h-[50px] flex items-center justify-center">
              <button 
                onClick={handleAdTrigger}
                className={`w-full py-3 border text-xs font-bold rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2 ${
                  isPro 
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-600' 
                    : 'bg-white border-indigo-200 text-indigo-600 hover:bg-indigo-50'
                }`}
              >
                {isPro ? 'Premium Active' : 'Explore Premium Tools'} 
                {isPro ? <Check className="w-3 h-3" /> : <ExternalLink className="w-3 h-3" />}
              </button>
            </div>
            
            <span className="text-[9px] uppercase font-bold tracking-[0.2em] text-zinc-300">Sponsored Content</span>
          </div>
        </section>

      </main>

      {/* Footer Actions */}
      <footer className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-xl border-t border-black/5 p-4 z-[100]">
        <div className="max-w-2xl mx-auto flex gap-3">
          <button 
            onClick={handleCopy}
            className="flex-1 bg-zinc-100 text-black font-bold py-4 rounded-2xl flex items-center justify-center gap-2 active:scale-95 transition-all"
          >
            {copied ? <Check className="w-5 h-5 text-emerald-600" /> : <Copy className="w-5 h-5" />}
            {copied ? 'Copied!' : 'Copy Plan'}
          </button>
          <button 
            onClick={handleShare}
            className="flex-1 bg-black text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 active:scale-95 transition-all shadow-lg shadow-black/20"
          >
            <Share2 className="w-5 h-5" />
            Share Time
          </button>
        </div>
      </footer>
    </div>
  );
}
