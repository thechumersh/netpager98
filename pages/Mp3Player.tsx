import React, { useState, useRef, useEffect } from 'react';
import { WinWindow, WinMenu, BORDER_INSET, WinButton } from '../components/Win9xControls';
import { Theme, UserFile, User } from '../types';
import { dbService } from '../services/mockDb';
import { ICONS } from '../utils/icons';

interface Mp3PlayerProps {
  onClose: () => void;
  onMinimize?: () => void;
  onMaximize?: () => void;
  isMaximized?: boolean;
  theme: Theme;
  isActive: boolean;
  onMouseDown: () => void;
  style?: React.CSSProperties;
  initialFile?: UserFile;
}

const Mp3Player: React.FC<Mp3PlayerProps> = ({ onClose, onMinimize, onMaximize, isMaximized, theme, isActive, onMouseDown, style, initialFile }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [playlist, setPlaylist] = useState<UserFile[]>(initialFile ? [initialFile] : []);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cloudPickerOpen, setCloudPickerOpen] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [showPlaylist, setShowPlaylist] = useState(true);
  
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  useEffect(() => {
      const uid = localStorage.getItem('retrochat_session_uid');
      if (uid) {
          const u = dbService.getUserById(uid);
          if (u) setCurrentUser(u);
      }
  }, []);

  useEffect(() => {
    if (initialFile && playlist.length === 0) {
        setPlaylist([initialFile]);
        playTrack(0);
    }
  }, [initialFile]);

  // Handle track change
  useEffect(() => {
      if (playlist.length > 0 && audioRef.current) {
          const track = playlist[currentIndex];
          if (audioRef.current.src !== track.data) {
              audioRef.current.src = track.data;
              audioRef.current.load();
              if (isPlaying) audioRef.current.play().catch(console.error);
          }
      }
  }, [currentIndex, playlist]);

  const playTrack = (index: number) => {
      if (index >= 0 && index < playlist.length) {
          setCurrentIndex(index);
          setIsPlaying(true);
          // Actual play triggered by useEffect above or manual call if src already set
          if (audioRef.current && audioRef.current.src === playlist[index].data) {
              audioRef.current.play().catch(console.error);
          }
      }
  };

  const nextTrack = () => {
      if (playlist.length === 0) return;
      if (shuffle) {
          const next = Math.floor(Math.random() * playlist.length);
          playTrack(next);
      } else {
          if (currentIndex < playlist.length - 1) {
              playTrack(currentIndex + 1);
          } else if (repeat) {
              playTrack(0);
          } else {
              setIsPlaying(false);
          }
      }
  };

  const prevTrack = () => {
      if (playlist.length === 0) return;
      if (currentTime > 3) {
          if (audioRef.current) audioRef.current.currentTime = 0;
      } else {
          if (currentIndex > 0) {
              playTrack(currentIndex - 1);
          } else {
              playTrack(playlist.length - 1);
          }
      }
  };

  const addToPlaylist = (file: UserFile) => {
      setPlaylist(prev => [...prev, file]);
      if (playlist.length === 0) {
          playTrack(0);
      }
  };

  const handleLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
          const result = ev.target?.result as string;
          addToPlaylist({
              id: `local-${Date.now()}`,
              name: file.name,
              type: file.type,
              size: file.size,
              data: result,
              uploadDate: Date.now()
          });
      };
      reader.readAsDataURL(file);
      setMenuOpen(false);
  };

  const handleCloudFileSelect = async (fileStub: UserFile) => {
      const uid = localStorage.getItem('retrochat_session_uid');
      if (!uid) return;
      const fullFile = await dbService.getFile(uid, fileStub.id);
      if (fullFile && fullFile.data) {
          addToPlaylist(fullFile);
          setCloudPickerOpen(false);
      } else {
          alert("Could not load file.");
      }
  };

  // Visualizer
  useEffect(() => {
      let animationId: number;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      
      const render = () => {
          if (!canvas || !ctx) return;
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          
          if (!isPlaying) return;

          const bars = 32;
          const barWidth = canvas.width / bars;
          for (let i = 0; i < bars; i++) {
              const height = Math.random() * canvas.height * 0.8; // Simulated
              // Green to Red gradient
              const gradient = ctx.createLinearGradient(0, canvas.height, 0, 0);
              gradient.addColorStop(0, '#00ff00');
              gradient.addColorStop(0.6, '#ffff00');
              gradient.addColorStop(1, '#ff0000');
              
              ctx.fillStyle = gradient;
              ctx.fillRect(i * barWidth + 1, canvas.height - height, barWidth - 2, height);
              
              // Peak box
              ctx.fillStyle = '#ff0000';
              ctx.fillRect(i * barWidth + 1, canvas.height - height - 2, barWidth - 2, 1);
          }
          animationId = requestAnimationFrame(render);
      };
      if (isPlaying) render();
      else if (ctx) {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      return () => cancelAnimationFrame(animationId);
  }, [isPlaying]);

  const formatTime = (time: number) => {
      const m = Math.floor(time / 60).toString().padStart(2, '0');
      const s = Math.floor(time % 60).toString().padStart(2, '0');
      return `${m}:${s}`;
  };

  const currentTrack = playlist[currentIndex];

  return (
    <>
    <WinWindow 
      title="WinAmp" 
      width="300px" 
      height="auto"
      onClose={() => { if(audioRef.current) audioRef.current.pause(); onClose(); }}
      onMinimize={onMinimize}
      theme={theme} 
      isActive={isActive}
      onMouseDown={onMouseDown}
      style={{...style, backgroundColor: '#202020', color: '#00ff00'}}
      resizable={false}
      icon={<img src={ICONS.APP_MEDIA} className="w-4 h-4"/>}
    >
      <div className="flex flex-col p-[2px] bg-[#282828] border-t-2 border-l-2 border-r-2 border-b-2 border-t-gray-500 border-l-gray-500 border-r-black border-b-black select-none relative font-mono">
          
          {/* Menu Btn */}
          <div className="absolute top-1 left-1 w-3 h-3 bg-gray-400 cursor-pointer z-10 border border-t-white border-l-white border-r-black border-b-black" onClick={(e) => { e.stopPropagation(); setMenuOpen(true); }}>
              <div className="w-1 h-1 bg-black m-[2px]"></div>
          </div>

          {/* Main Display */}
          <div className="bg-black border-t-2 border-l-2 border-r-2 border-b-2 border-t-black border-l-black border-r-gray-600 border-b-gray-600 h-20 mb-1 relative flex p-1">
               <div className="w-20 flex flex-col justify-center px-1 text-[#00ff00]">
                   <div className="text-[10px] leading-none mb-1">{isPlaying ? 'PLAYING' : 'STOPPED'}</div>
                   <div className="text-2xl tracking-widest font-lcd">{formatTime(currentTime)}</div>
                   <div className="text-[10px] leading-none mt-1">KBPS: 128</div>
                   <div className="text-[10px] leading-none">KHZ: 44</div>
               </div>
               <div className="flex-1 flex flex-col">
                   {/* Marquee */}
                   <div className="h-4 overflow-hidden border-b border-gray-700 mb-1 bg-[#101010]">
                       <div className="text-[#00ff00] text-[10px] whitespace-nowrap animate-marquee px-1">
                           {currentTrack ? `${currentIndex + 1}. ${currentTrack.name} *** NetPager Audio ***` : "NetAmp 98 - Local Network Player"}
                       </div>
                   </div>
                   {/* Spectrum */}
                   <canvas ref={canvasRef} className="flex-1 w-full bg-black border border-gray-800" height={40} width={180}></canvas>
               </div>
          </div>

          {/* Controls & Sliders */}
          <div className="flex flex-col gap-1 px-1">
              {/* Seek */}
              <input 
                type="range" min={0} max={duration || 100} value={currentTime} 
                onChange={(e) => { if(audioRef.current) audioRef.current.currentTime = Number(e.target.value); setCurrentTime(Number(e.target.value)); }}
                className="w-full h-2 bg-black appearance-none border-t border-l border-gray-600 border-b border-r border-white"
              />
              
              <div className="flex justify-between items-center mt-1">
                  {/* Buttons */}
                  <div className="flex gap-[1px]">
                      <button className="w-6 h-5 bg-[#c0c0c0] border-t border-l border-white border-b border-r border-black text-[10px] active:border-inset active:bg-gray-400" onClick={prevTrack}>|&lt;</button>
                      <button className="w-6 h-5 bg-[#c0c0c0] border-t border-l border-white border-b border-r border-black text-[10px] active:border-inset active:bg-gray-400" onClick={() => { if(audioRef.current) { if(isPlaying) audioRef.current.pause(); else audioRef.current.play(); setIsPlaying(!isPlaying); }}}>
                          {isPlaying ? '||' : '▶'}
                      </button>
                      <button className="w-6 h-5 bg-[#c0c0c0] border-t border-l border-white border-b border-r border-black text-[10px] active:border-inset active:bg-gray-400" onClick={() => { if(audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = 0; setIsPlaying(false); }}}>■</button>
                      <button className="w-6 h-5 bg-[#c0c0c0] border-t border-l border-white border-b border-r border-black text-[10px] active:border-inset active:bg-gray-400" onClick={nextTrack}>&gt;|</button>
                      <button className="w-6 h-5 bg-[#c0c0c0] border-t border-l border-white border-b border-r border-black text-[10px] active:border-inset active:bg-gray-400" onClick={() => setMenuOpen(true)}>⏏</button>
                  </div>

                  {/* Toggles */}
                  <div className="flex flex-col gap-[2px]">
                      <button className={`text-[8px] px-1 border ${shuffle ? 'text-green-400 bg-gray-800 border-inset border-gray-600' : 'text-black bg-[#c0c0c0] border-outset border-white'}`} onClick={() => setShuffle(!shuffle)}>SHUFFLE</button>
                      <button className={`text-[8px] px-1 border ${repeat ? 'text-green-400 bg-gray-800 border-inset border-gray-600' : 'text-black bg-[#c0c0c0] border-outset border-white'}`} onClick={() => setRepeat(!repeat)}>REPEAT</button>
                  </div>
              </div>

              {/* Volume */}
              <div className="flex items-center gap-1 mt-1">
                  <span className="text-[9px] text-[#c0c0c0]">VOL</span>
                  <input 
                    type="range" min={0} max={1} step={0.05} value={volume} 
                    onChange={(e) => { setVolume(Number(e.target.value)); if(audioRef.current) audioRef.current.volume = Number(e.target.value); }}
                    className="w-full h-2 bg-black appearance-none border-t border-l border-gray-600 border-b border-r border-white"
                  />
              </div>
          </div>

          {/* Playlist Toggle */}
          <div className="flex justify-end px-1 py-1">
              <button className="text-[9px] text-black bg-[#c0c0c0] border-t border-l border-white border-b border-r border-black px-2 active:border-inset" onClick={() => setShowPlaylist(!showPlaylist)}>PL</button>
          </div>

          {/* Playlist View */}
          {showPlaylist && (
              <div className="border-t-2 border-black mt-1 pt-1">
                  <div className="bg-black h-32 overflow-y-auto border-2 border-inset border-gray-600 p-1 text-[10px] font-sans">
                      {playlist.map((track, i) => (
                          <div 
                            key={i} 
                            className={`cursor-pointer truncate ${i === currentIndex ? 'text-white bg-blue-800' : 'text-[#00ff00] hover:text-white'}`}
                            onDoubleClick={() => playTrack(i)}
                          >
                              {i + 1}. {track.name}
                          </div>
                      ))}
                      {playlist.length === 0 && <div className="text-gray-500">Playlist empty. Drop files here (menu).</div>}
                  </div>
                  <div className="flex justify-between mt-1 text-[10px] text-white">
                      <div className="flex gap-1">
                        <button className="bg-[#c0c0c0] text-black px-1 border border-outset" onClick={() => fileInputRef.current?.click()}>+ FILE</button>
                        <button className="bg-[#c0c0c0] text-black px-1 border border-outset" onClick={() => setPlaylist([])}>- ALL</button>
                      </div>
                  </div>
              </div>
          )}
          
          <audio 
            ref={audioRef} 
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onDurationChange={(e) => setDuration(e.currentTarget.duration)}
            onEnded={nextTrack}
          />
          <input type="file" ref={fileInputRef} className="hidden" accept="audio/*" onChange={handleLocalFile} />
      </div>
    </WinWindow>

    {menuOpen && (
        <WinMenu 
            position={{ x: ((style as any)?.x || 0) + 10, y: ((style as any)?.y || 0) + 40 }}
            onClose={() => setMenuOpen(false)}
            items={[
                { label: 'Open File...', onClick: () => fileInputRef.current?.click() },
                { label: 'Open from NetDrive...', onClick: () => setCloudPickerOpen(true) },
                { label: 'Toggle Playlist', onClick: () => setShowPlaylist(!showPlaylist) },
                { label: 'Exit', onClick: onClose, separator: true }
            ]}
        />
    )}

    {cloudPickerOpen && currentUser && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50">
            <WinWindow title="Select Audio" width="350px" height="400px" theme={theme} onClose={() => setCloudPickerOpen(false)}>
                <div className="flex flex-col h-full p-2 bg-[#c0c0c0]" style={{backgroundColor: theme.buttonBg}}>
                     <div className={`flex-1 overflow-y-auto bg-white border-2 border-gray-500 p-2 mb-2 ${BORDER_INSET}`} style={{backgroundColor: theme.contentBg}}>
                         {currentUser.storedFiles?.filter(f => f.type.startsWith('audio/')).map(f => (
                             <div 
                                key={f.id} 
                                className="flex items-center gap-2 p-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                                onClick={() => handleCloudFileSelect(f)}
                             >
                                 <img src={ICONS.FILE_AUDIO} className="w-4 h-4"/>
                                 <span className="truncate text-xs">{f.name}</span>
                             </div>
                         ))}
                     </div>
                     <div className="flex justify-end">
                         <WinButton theme={theme} onClick={() => setCloudPickerOpen(false)}>Cancel</WinButton>
                     </div>
                </div>
            </WinWindow>
        </div>
    )}
    </>
  );
};

export default Mp3Player;