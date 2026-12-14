import React, { useRef, useState, useEffect } from 'react';
import { WinWindow, WinButton, WinSoundWave, BORDER_INSET } from '../components/Win9xControls';
import { Theme, Language, UserFile } from '../types';
import { t } from '../services/translations';

interface MediaPlayerProps {
  onClose: () => void;
  theme: Theme;
  language: Language;
  isActive: boolean;
  onMouseDown: () => void;
  style?: React.CSSProperties;
  initialFile?: UserFile;
}

const MediaPlayer: React.FC<MediaPlayerProps> = ({ onClose, theme, language, isActive, onMouseDown, style, initialFile }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  
  const isVideo = initialFile?.type.startsWith('video');

  useEffect(() => {
    const el = isVideo ? videoRef.current : audioRef.current;
    if (el) {
        el.addEventListener('timeupdate', () => setCurrentTime(el.currentTime));
        el.addEventListener('loadedmetadata', () => setDuration(el.duration));
        el.addEventListener('ended', () => setIsPlaying(false));
    }
  }, [initialFile]);

  const togglePlay = () => {
    const el = isVideo ? videoRef.current : audioRef.current;
    if (el) {
        if (isPlaying) {
            el.pause();
        } else {
            el.play();
        }
        setIsPlaying(!isPlaying);
    }
  };

  const stop = () => {
      const el = isVideo ? videoRef.current : audioRef.current;
      if (el) {
          el.pause();
          el.currentTime = 0;
          setIsPlaying(false);
      }
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
      const time = Number(e.target.value);
      const el = isVideo ? videoRef.current : audioRef.current;
      if (el) {
          el.currentTime = time;
          setCurrentTime(time);
      }
  }

  const formatTime = (time: number) => {
      const m = Math.floor(time / 60).toString().padStart(2, '0');
      const s = Math.floor(time % 60).toString().padStart(2, '0');
      return `${m}:${s}`;
  }

  return (
    <WinWindow 
      title={`NetPlayer - ${initialFile?.name || 'No File'}`}
      width={isVideo ? "400px" : "300px"}
      height="auto" 
      onClose={onClose} 
      theme={theme}
      isActive={isActive}
      onMouseDown={onMouseDown}
      style={style}
      icon={<span>💿</span>}
      resizable={false}
    >
      <div className="flex flex-col bg-[#c0c0c0] p-1 gap-1" style={{ backgroundColor: theme.buttonBg }}>
         
         {/* Screen Area */}
         <div className={`bg-black border-2 border-inset border-gray-600 flex items-center justify-center overflow-hidden ${isVideo ? 'h-60' : 'h-24'}`}>
             {initialFile ? (
                 isVideo ? (
                     <video ref={videoRef} src={initialFile.data} className="w-full h-full object-contain" />
                 ) : (
                     <div className="flex flex-col items-center gap-2 w-full px-4">
                         <div className="w-full flex justify-between items-end h-16 gap-[2px]">
                             {/* Retro Visualizer */}
                             {[...Array(15)].map((_, i) => (
                                 <div 
                                    key={i} 
                                    className={`flex-1 bg-green-500 transition-all duration-100 ${isPlaying ? 'animate-pulse' : 'h-[2px]'}`}
                                    style={{ 
                                        height: isPlaying ? `${Math.random() * 80 + 10}%` : '2px',
                                        animationDuration: `${Math.random() * 0.2 + 0.1}s`
                                    }}
                                 ></div>
                             ))}
                         </div>
                         <audio ref={audioRef} src={initialFile.data} />
                     </div>
                 )
             ) : (
                 <span className="text-green-500 font-mono text-xs">INSERT MEDIA...</span>
             )}
         </div>

         {/* LCD Display */}
         <div className="bg-[#004000] border-2 border-inset border-gray-500 p-1 flex justify-between font-mono text-green-400 text-xs">
             <span>{isPlaying ? 'PLAY' : 'STOP'}</span>
             <span>{initialFile?.type.startsWith('audio') ? 'MP3' : (initialFile?.type.startsWith('video') ? 'VID' : '---')}</span>
             <span>{formatTime(currentTime)} / {formatTime(duration || 0)}</span>
         </div>

         {/* Controls */}
         <div className="flex flex-col gap-1">
             <input 
                type="range" 
                min="0" 
                max={duration || 100} 
                value={currentTime} 
                onChange={handleSeek} 
                className="w-full h-4 cursor-pointer"
             />
             <div className="flex justify-center gap-1">
                 <WinButton theme={theme} onClick={togglePlay} className="w-16 font-bold">
                     {isPlaying ? '||' : '▶'}
                 </WinButton>
                 <WinButton theme={theme} onClick={stop} className="w-16 font-bold">
                     ■
                 </WinButton>
             </div>
         </div>

      </div>
    </WinWindow>
  );
};

export default MediaPlayer;
