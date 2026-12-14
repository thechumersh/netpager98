import React, { useState } from 'react';
import { WinWindow, WinButton } from '../components/Win9xControls';
import { Theme, UserFile } from '../types';

interface ImageViewerProps {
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

const ImageViewer: React.FC<ImageViewerProps> = ({ onClose, onMinimize, onMaximize, isMaximized, theme, isActive, onMouseDown, style, initialFile }) => {
  const [zoom, setZoom] = useState(1);

  if (!initialFile) return null;

  return (
    <WinWindow 
      title={`Image Viewer - ${initialFile.name}`} 
      width="600px" 
      height="500px" 
      onClose={onClose}
      onMinimize={onMinimize}
      onMaximize={onMaximize}
      isMaximized={isMaximized}
      theme={theme}
      isActive={isActive}
      onMouseDown={onMouseDown}
      style={style}
      icon={<span>🖼️</span>}
    >
      <div className="flex flex-col h-full bg-[#c0c0c0]" style={{ backgroundColor: theme.buttonBg }}>
         
         {/* Toolbar */}
         <div className="flex gap-2 p-1 border-b border-gray-400">
             <WinButton theme={theme} onClick={() => setZoom(z => Math.max(0.1, z - 0.1))} className="w-8">-</WinButton>
             <div className="flex items-center text-xs w-12 justify-center bg-white border border-gray-500">
                 {Math.round(zoom * 100)}%
             </div>
             <WinButton theme={theme} onClick={() => setZoom(z => z + 0.1)} className="w-8">+</WinButton>
             <div className="w-[1px] bg-gray-400 mx-1"></div>
             <WinButton theme={theme} onClick={() => setZoom(1)}>100%</WinButton>
             <WinButton theme={theme} onClick={() => setZoom(0.5)}>50%</WinButton>
             <WinButton theme={theme} onClick={() => setZoom(2)}>200%</WinButton>
         </div>

         {/* Image Area */}
         <div className="flex-1 overflow-auto bg-[#808080] p-1 flex items-center justify-center border-t border-white">
             {initialFile.data ? (
                 <img 
                    src={initialFile.data} 
                    alt={initialFile.name} 
                    style={{ transform: `scale(${zoom})`, transformOrigin: 'top left', transition: 'transform 0.1s' }}
                    className="shadow-lg border border-black bg-white"
                 />
             ) : (
                 <div className="text-white">Image data not found.</div>
             )}
         </div>
         
         {/* Status Bar */}
         <div className="text-xs px-2 py-1 border-t border-gray-400 flex justify-between">
             <span>{initialFile.name}</span>
             <span>{(initialFile.size / 1024).toFixed(1)} KB</span>
         </div>
      </div>
    </WinWindow>
  );
};

export default ImageViewer;
