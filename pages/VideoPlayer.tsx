import React, { useState, useRef, useEffect } from 'react';
import { WinWindow, BORDER_INSET, WinMenu, WinButton, BORDER_OUTSET } from '../components/Win9xControls';
import { Theme, UserFile, User } from '../types';
import { dbService } from '../services/mockDb';
import { ICONS } from '../utils/icons';

interface VideoPlayerProps {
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

const VideoPlayer: React.FC<VideoPlayerProps> = ({ onClose, onMinimize, onMaximize, isMaximized, theme, isActive, onMouseDown, style, initialFile }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  
  const [currentFile, setCurrentFile] = useState<UserFile | undefined>(initialFile);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cloudPickerOpen, setCloudPickerOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  useEffect(() => {
      const uid = localStorage.getItem('retrochat_session_uid');
      if (uid) {
          const u = dbService.getUserById(uid);
          if (u) setCurrentUser(u);
      }
  }, []);

  useEffect(() => {
    if (initialFile) {
        loadVideo(initialFile);
    }
  }, [initialFile]);

  const loadVideo = (file: UserFile) => {
      setCurrentFile(file);
      if (videoRef.current) {
          videoRef.current.src = file.data;
          videoRef.current.load();
          setIsPlaying(true);
          videoRef.current.play().catch(e => console.error("Auto-play blocked", e));
      }
  }

  const handleLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      
      const reader = new FileReader();
      reader.onload = (ev) => {
          const result = ev.target?.result as string;
          loadVideo({
              id: 'local',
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
          loadVideo(fullFile);
          setCloudPickerOpen(false);
      } else {
          alert("Could not load file.");
      }
  };

  const togglePlay = () => {
    if (videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play();
        setIsPlaying(true);
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
      const time = Number(e.target.value);
      if (videoRef.current) {
          videoRef.current.currentTime = time;
          setCurrentTime(time);
      }
  };

  const formatTime = (time: number) => {
      const m = Math.floor(time / 60).toString().padStart(2, '0');
      const s = Math.floor(time % 60).toString().padStart(2, '0');
      return `${m}:${s}`;
  }

  return (
    <>
    <WinWindow 
      title="NetMedia Player" 
      width="500px" 
      height="auto"
      onClose={onClose}
      onMinimize={onMinimize}
      onMaximize={onMaximize}
      isMaximized={isMaximized}
      theme={theme}
      isActive={isActive}
      onMouseDown={onMouseDown}
      style={style}
      icon={<img src={ICONS.APP_MEDIA} className="w-4 h-4"/>}
    >
      <div className="flex flex-col bg-[#c0c0c0] p-[2px] h-full" style={{ backgroundColor: theme.buttonBg }}>
         
         {/* Menu Bar */}
         <div className="flex gap-2 text-sm px-1 border-b border-gray-400 pb-1 relative select-none" style={{color: 'black'}}>
             <span className="cursor-pointer hover:bg-[#0A246A] hover:text-white px-1" onClick={(e) => { e.stopPropagation(); setMenuOpen(true); }}>File</span>
             <span className="cursor-pointer hover:bg-[#0A246A] hover:text-white px-1">View</span>
             <span className="cursor-pointer hover:bg-[#0A246A] hover:text-white px-1">Play</span>
             <span className="cursor-pointer hover:bg-[#0A246A] hover:text-white px-1">Favorites</span>
             <span className="cursor-pointer hover:bg-[#0A246A] hover:text-white px-1">Help</span>
         </div>

         {/* Video Area */}
         <div className="bg-black aspect-video flex items-center justify-center mb-1 overflow-hidden relative border-2 border-inset border-gray-600">
             <video 
                ref={videoRef}
                className="w-full h-full object-contain"
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onDurationChange={(e) => setDuration(e.currentTarget.duration)}
                onEnded={() => setIsPlaying(false)}
                onClick={togglePlay}
             />
             {!currentFile && (
                 <div className="absolute flex flex-col items-center">
                     <img src={ICONS.WIN_LOGO} className="w-16 h-16 grayscale opacity-20 mb-2"/>
                     <div className="text-gray-500 text-sm">NetMedia Player 6.4</div>
                 </div>
             )}
         </div>

         {/* Controls Area */}
         <div className="flex flex-col p-1 border-t border-white">
             
             {/* Main Buttons Row */}
             <div className="flex justify-between items-center mb-2">
                 {/* Playback Controls */}
                 <div className="flex gap-1">
                     <WinButton theme={theme} className="w-8 h-6 px-0 text-lg leading-none" onClick={togglePlay} title="Play/Pause">
                         {isPlaying ? '||' : '▶'}
                     </WinButton>
                     <WinButton theme={theme} className="w-8 h-6 px-0 text-sm font-bold" onClick={() => {if(videoRef.current) {videoRef.current.pause(); videoRef.current.currentTime=0; setIsPlaying(false);}}} title="Stop">
                         ■
                     </WinButton>
                     <div className="w-2"></div>
                     <WinButton theme={theme} className="w-6 h-6 px-0 text-xs" onClick={() => {if(videoRef.current) videoRef.current.currentTime -= 5;}} title="Rewind">
                         «
                     </WinButton>
                     <WinButton theme={theme} className="w-6 h-6 px-0 text-xs" onClick={() => {if(videoRef.current) videoRef.current.currentTime += 5;}} title="Fast Forward">
                         »
                     </WinButton>
                 </div>

                 {/* Volume */}
                 <div className="flex items-center gap-2">
                     <img src={ICONS.SPEAKER_VOL} className="w-3 h-3" />
                     <input 
                        type="range" min={0} max={1} step={0.1} value={volume} 
                        onChange={(e) => { setVolume(Number(e.target.value)); if(videoRef.current) videoRef.current.volume = Number(e.target.value); }}
                        className="w-16 h-2"
                     />
                 </div>
             </div>

             {/* Seek Bar */}
             <div className="flex items-center gap-1 mb-1">
                 <span className="text-[10px] w-8">{formatTime(currentTime)}</span>
                 <input 
                    type="range" 
                    min="0" max={duration || 100} 
                    value={currentTime} 
                    onChange={handleSeek}
                    className="w-full h-4"
                 />
                 <span className="text-[10px] w-8 text-right">{formatTime(duration)}</span>
             </div>

             {/* Status Bar */}
             <div className={`text-xs border border-gray-500 border-inset px-2 py-1 flex justify-between bg-[#D4D0C8] shadow-inner`} style={{color: 'black'}}>
                 <span className="truncate flex-1">{currentFile ? (isPlaying ? 'Playing...' : 'Paused') : 'Ready'}</span>
                 <span className="font-mono text-[10px]">{currentFile ? currentFile.name : ''}</span>
             </div>
         </div>
      </div>
      <input type="file" ref={fileInputRef} className="hidden" accept="video/*" onChange={handleLocalFile} />
    </WinWindow>

    {menuOpen && (
        <WinMenu 
            position={{ x: ((style as any)?.x || 0) + 10, y: ((style as any)?.y || 0) + 30 }}
            onClose={() => setMenuOpen(false)}
            items={[
                { label: 'Open File...', onClick: () => fileInputRef.current?.click() },
                { label: 'Open from NetDrive...', onClick: () => setCloudPickerOpen(true) },
                { label: 'Full Screen', onClick: () => videoRef.current?.requestFullscreen() },
                { label: 'Exit', onClick: onClose, separator: true }
            ]}
        />
    )}

    {cloudPickerOpen && currentUser && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50">
            <WinWindow title="Select Video" width="350px" height="400px" theme={theme} onClose={() => setCloudPickerOpen(false)}>
                <div className="flex flex-col h-full p-2 bg-[#c0c0c0]" style={{backgroundColor: theme.buttonBg}}>
                     <div className={`flex-1 overflow-y-auto bg-white border-2 border-gray-500 p-2 mb-2 ${BORDER_INSET}`} style={{backgroundColor: theme.contentBg}}>
                         {currentUser.storedFiles?.filter(f => f.type.startsWith('video/')).map(f => (
                             <div 
                                key={f.id} 
                                className="flex items-center gap-2 p-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                                onClick={() => handleCloudFileSelect(f)}
                             >
                                 <img src={ICONS.FILE_VIDEO} className="w-4 h-4"/>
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

export default VideoPlayer;