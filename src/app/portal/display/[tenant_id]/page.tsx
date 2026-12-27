'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { Volume2, VolumeX, Play, Users } from 'lucide-react';

export default function TvDisplayBoard() {
  const { tenant_id } = useParams();
  const [data, setData] = useState<any[]>([]);
  const [hasStarted, setHasStarted] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const lastAnnouncedRef = useRef<Record<string, number>>({});
  
  // Highlight state for visual pulse
  const [highlightedDoctor, setHighlightedDoctor] = useState<string | null>(null);

  // Play a simple ding sound using AudioContext
  const playDing = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.type = 'sine';
      
      osc.frequency.setValueAtTime(880, ctx.currentTime); // High pitch
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.5);
      
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1);
      
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 1);
    } catch (e) {
      console.error('Audio play failed', e);
    }
  }, [soundEnabled]);

  const speak = useCallback((doctorName: string, room: string, token: number) => {
    if (!soundEnabled || !window.speechSynthesis) return;
    
    // Stop any ongoing speech
    window.speechSynthesis.cancel();

    const text = `Token number ${token}, please proceed to ${room}`;
    const msg = new SpeechSynthesisUtterance(text);
    msg.rate = 0.9;
    msg.pitch = 1;
    // Try to find English voice
    const voices = window.speechSynthesis.getVoices();
    const enVoice = voices.find(v => v.lang.startsWith('en'));
    if (enVoice) msg.voice = enVoice;
    
    window.speechSynthesis.speak(msg);
  }, [soundEnabled]);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(`/api/portal/display?tenant_id=${tenant_id}`);
      const json = await res.json();
      if (json.success) {
        const newData = json.data;
        setData(newData);
        
        // Check for new tokens being called
        if (hasStarted) {
          let shouldAlert = false;
          let newlyCalledDoctor: any = null;

          newData.forEach((doc: any) => {
            if (doc.status === 'calling' && doc.display_token) {
              const prevToken = lastAnnouncedRef.current[doc.doctor_id];
              if (prevToken !== doc.display_token) {
                shouldAlert = true;
                newlyCalledDoctor = doc;
                lastAnnouncedRef.current[doc.doctor_id] = doc.display_token;
              }
            }
          });

          if (shouldAlert && newlyCalledDoctor) {
            playDing();
            setTimeout(() => {
              speak((newlyCalledDoctor as any).doctor_name, (newlyCalledDoctor as any).chamber_name, (newlyCalledDoctor as any).display_token);
            }, 800); // speak after ding
            
            setHighlightedDoctor((newlyCalledDoctor as any).doctor_id);
            setTimeout(() => setHighlightedDoctor(null), 5000); // clear highlight after 5s
          }
        }
      }
    } catch (error) {
      console.error('Error fetching display data:', error);
    }
  }, [hasStarted, tenant_id, playDing, speak]);

  useEffect(() => {
    if (!hasStarted) return;
    
    // Fetch immediately
    fetchData();
    
    // Then poll every 4 seconds
    const interval = setInterval(fetchData, 4000);
    return () => clearInterval(interval);
  }, [hasStarted, fetchData]);

  // Ensure voices are loaded
  useEffect(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  const handleStart = () => {
    setHasStarted(true);
    // Initialize AudioContext on user interaction
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    ctx.resume();
  };

  if (!hasStarted) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center text-slate-900">
        <h1 className="text-4xl font-bold mb-8">Waiting Room Display</h1>
        <button 
          onClick={handleStart}
          className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-4 rounded-2xl text-2xl font-semibold flex items-center gap-3 transition-transform hover:scale-105 active:scale-95"
        >
          <Play className="w-8 h-8" fill="currentColor" />
          Start Display Board
        </button>
        <p className="mt-4 text-slate-700">Requires interaction to enable sound notifications.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-slate-900 p-6 overflow-hidden flex flex-col">
      {/* Header */}
      <header className="flex justify-between items-center mb-8 bg-slate-50 p-6 rounded-2xl border border-slate-200">
        <div className="flex items-center gap-4">
          <div className="w-4 h-4 bg-green-500 rounded-full animate-pulse"></div>
          <h1 className="text-3xl font-bold tracking-tight">Live Queue Tracking</h1>
        </div>
        
        <div className="flex items-center gap-6">
          <div className="text-right">
            <div className="text-4xl font-mono font-bold">{new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</div>
            <div className="text-slate-700 font-medium">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</div>
          </div>
          <button 
            onClick={() => setSoundEnabled(!soundEnabled)}
            aria-label={soundEnabled ? "Disable audio announcements" : "Enable audio announcements"}
            className={`p-4 rounded-xl transition-colors ${soundEnabled ? 'bg-blue-100 text-blue-700 hover:bg-blue-200' : 'bg-red-100 text-red-700 hover:bg-red-200'}`}
          >
            {soundEnabled ? <Volume2 className="w-8 h-8" /> : <VolumeX className="w-8 h-8" />}
          </button>
        </div>
      </header>

      {/* Grid */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6 auto-rows-fr">
        {data.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center text-slate-600 min-h-[50vh]">
            <Users className="w-24 h-24 mb-6 opacity-30" />
            <h2 className="text-3xl font-bold">No doctors currently seeing patients today.</h2>
          </div>
        ) : (
          data.map((doc: any) => {
            const isCalling = doc.status === 'calling';
            const isHighlighted = highlightedDoctor === doc.doctor_id;
            
            return (
              <div 
                key={doc.doctor_id} 
                className={`
                  relative overflow-hidden rounded-3xl border-2 transition-all duration-500 flex flex-col
                  ${isHighlighted 
                    ? 'bg-blue-600 border-blue-400 text-white shadow-[0_0_50px_rgba(37,99,235,0.5)] scale-[1.02]' 
                    : 'bg-white border-slate-200 text-slate-900 shadow-lg'
                  }
                `}
              >
                {/* Blink Effect Overlay */}
                {isHighlighted && (
                  <div className="absolute inset-0 bg-white/10 animate-pulse pointer-events-none"></div>
                )}
                
                <div className={`p-6 border-b ${isHighlighted ? 'border-blue-400/30 bg-blue-700/50' : 'border-slate-100 bg-slate-50/80'}`}>
                  <h2 className="text-2xl font-black truncate pr-4">{doc.doctor_name}</h2>
                </div>
                
                <div className="flex-1 p-8 flex flex-col justify-center items-center relative">
                  <div className={`text-xl mb-2 font-bold tracking-wider uppercase ${isHighlighted ? 'text-blue-100' : 'text-slate-600'}`}>
                    Current Serial
                  </div>
                  
                  <div className={`text-9xl font-black font-mono tracking-tighter my-4 ${isHighlighted ? 'text-white' : (isCalling ? 'text-emerald-600' : 'text-slate-800')}`}>
                    {doc.display_token || '--'}
                  </div>
                  
                  <div className={`mt-auto inline-flex items-center gap-3 px-6 py-3 rounded-full text-2xl font-bold ${isHighlighted ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-900'}`}>
                    <span>Room:</span>
                    <span className={isHighlighted ? 'text-white font-extrabold underline' : 'text-blue-700 font-extrabold'}>{doc.chamber_name}</span>
                  </div>
                </div>

                {/* Footer Info */}
                <div className={`grid grid-cols-2 border-t divide-x ${isHighlighted ? 'bg-blue-700/40 border-blue-400/30 divide-blue-400/30' : 'bg-slate-50 border-slate-150 divide-slate-200'}`}>
                  <div className="p-4 text-center">
                    <div className={`text-xs uppercase tracking-wider mb-1 font-bold ${isHighlighted ? 'text-blue-100' : 'text-slate-600'}`}>Status</div>
                    <div className={`text-xl font-black ${isHighlighted ? 'text-white' : (isCalling ? 'text-emerald-600' : 'text-slate-800')}`}>
                      {doc.display_status_text}
                    </div>
                  </div>
                  <div className="p-4 text-center">
                    <div className={`text-xs uppercase tracking-wider mb-1 font-bold ${isHighlighted ? 'text-blue-100' : 'text-slate-600'}`}>Waiting</div>
                    <div className={`text-xl font-black ${isHighlighted ? 'text-amber-200' : 'text-amber-600'}`}>
                      {doc.total_waiting}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
