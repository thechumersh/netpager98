import React, { useRef, useState, useEffect } from 'react';
import { WinWindow, WinButton, WinMenu, WinInput } from '../components/Win9xControls';
import { Theme, UserFile, User } from '../types';
import { dbService } from '../services/mockDb';
import { ICONS } from '../utils/icons';

interface NetPaintProps {
  onClose: () => void;
  theme: Theme;
  isActive: boolean;
  onMouseDown: () => void;
  style?: React.CSSProperties;
  initialFile?: UserFile;
}

type ToolType = 'PEN' | 'ERASER' | 'LINE' | 'RECT' | 'CIRCLE' | 'FILL';

const NetPaint: React.FC<NetPaintProps> = ({ onClose, theme, isActive, onMouseDown, style, initialFile }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // State
  const [color, setColor] = useState('#000000');
  const [tool, setTool] = useState<ToolType>('PEN');
  const [lineWidth, setLineWidth] = useState(2);
  const [isDrawing, setIsDrawing] = useState(false);
  const [menuOpen, setMenuOpen] = useState<{ type: string, x: number, y: number } | null>(null);
  const [showResize, setShowResize] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ w: 600, h: 400 });
  const [resizeInput, setResizeInput] = useState({ w: 600, h: 400 });
  
  // User data for cloud save
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // For Shapes: Store the starting point
  const [startPos, setStartPos] = useState<{x: number, y: number} | null>(null);
  // Store canvas image data to restore when dragging shapes (ghosting effect)
  const [snapshot, setSnapshot] = useState<ImageData | null>(null);

  useEffect(() => {
      // Get current user for cloud save capability
      const uid = localStorage.getItem('retrochat_session_uid');
      if (uid) {
          const u = dbService.getUserById(uid);
          if (u) setCurrentUser(u);
      }
  }, []);

  // Initialize Canvas & Load File
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx && !initialFile) {
            // New Canvas
            canvas.width = 600;
            canvas.height = 400;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else if (ctx && initialFile) {
            // Load image
            const img = new Image();
            img.onload = () => {
                // Resize canvas to fit image exactly so it's not cropped
                canvas.width = img.width;
                canvas.height = img.height;
                setCanvasSize({ w: img.width, h: img.height });
                setResizeInput({ w: img.width, h: img.height });
                
                ctx.drawImage(img, 0, 0);
            };
            img.src = initialFile.data;
        }
    }
  }, [initialFile]);

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      
      let clientX, clientY;
      if ('touches' in e) {
          clientX = e.touches[0].clientX;
          clientY = e.touches[0].clientY;
      } else {
          clientX = (e as React.MouseEvent).clientX;
          clientY = (e as React.MouseEvent).clientY;
      }
      return { x: clientX - rect.left, y: clientY - rect.top };
  }

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    if ('touches' in e) e.stopPropagation(); 
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    const coords = getCoordinates(e);
    
    setStartPos(coords);
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    
    // Save state for shapes
    setSnapshot(ctx.getImageData(0, 0, canvas.width, canvas.height));
    
    if (tool === 'FILL') {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        setIsDrawing(false);
    }
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    if ('touches' in e) e.preventDefault();

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);

    if (tool === 'PEN' || tool === 'ERASER') {
        ctx.lineTo(x, y);
        ctx.strokeStyle = tool === 'ERASER' ? '#ffffff' : color;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.stroke();
    } else if (snapshot && startPos) {
        // Restore cleanup
        ctx.putImageData(snapshot, 0, 0);
        
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        
        if (tool === 'LINE') {
            ctx.moveTo(startPos.x, startPos.y);
            ctx.lineTo(x, y);
            ctx.stroke();
        } else if (tool === 'RECT') {
            ctx.strokeRect(startPos.x, startPos.y, x - startPos.x, y - startPos.y);
        } else if (tool === 'CIRCLE') {
            const radius = Math.sqrt(Math.pow(x - startPos.x, 2) + Math.pow(y - startPos.y, 2));
            ctx.arc(startPos.x, startPos.y, radius, 0, 2 * Math.PI);
            ctx.stroke();
        }
    }
  };

  const stopDraw = () => {
    setIsDrawing(false);
    setSnapshot(null);
    setStartPos(null);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    setMenuOpen(null);
  };

  const saveImage = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const link = document.createElement('a');
      link.download = 'NetPaint.png';
      link.href = canvas.toDataURL();
      link.click();
      setMenuOpen(null);
  };

  const saveToCloud = async () => {
      const canvas = canvasRef.current;
      if (!canvas || !currentUser) return;
      
      const name = prompt("Save as filename:", "drawing.png");
      if (!name) return;

      const dataUrl = canvas.toDataURL('image/png');
      try {
          await dbService.saveDocument(currentUser.id, name, dataUrl, 'image/png');
          alert("Saved to NetDrive!");
      } catch (e: any) {
          alert("Error saving: " + e.message);
      }
      setMenuOpen(null);
  };

  const handleResizeCanvas = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Save current content
      const savedData = ctx.getImageData(0,0, canvas.width, canvas.height);
      
      // Resize
      canvas.width = resizeInput.w;
      canvas.height = resizeInput.h;
      setCanvasSize(resizeInput);

      // Restore content (white bg first)
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.putImageData(savedData, 0, 0);
      
      setShowResize(false);
      setMenuOpen(null);
  };
  
  const ToolButton = ({ t, icon }: { t: ToolType, icon: string }) => (
      <button 
        className={`w-6 h-6 border-2 flex items-center justify-center text-xs ${tool === t ? 'bg-gray-400 border-gray-600 border-inset' : 'bg-[#c0c0c0] border-white border-outset'}`}
        onClick={() => setTool(t)}
        title={t}
      >
        {icon}
      </button>
  );

  return (
    <>
    <WinWindow 
      title="NetPaint" 
      width="650px" 
      height="500px" 
      onClose={onClose} 
      theme={theme}
      isActive={isActive}
      onMouseDown={onMouseDown}
      style={style}
      icon={<img src={ICONS.APP_PAINT} className="w-4 h-4" alt="icon"/>}
    >
      <div className="flex flex-col gap-1 p-1 h-full bg-[#c0c0c0]" style={{backgroundColor: theme.buttonBg}}>
        
        {/* Menu Bar */}
        <div className="flex gap-3 px-2 py-1 bg-[#c0c0c0] text-sm border-b border-gray-400 select-none items-center relative">
            <span className="cursor-pointer hover:bg-[#000080] hover:text-white px-1" onClick={(e) => { e.stopPropagation(); setMenuOpen({ type: 'FILE', x: e.clientX, y: e.clientY }); }}>File</span>
            <span className="cursor-pointer hover:bg-[#000080] hover:text-white px-1" onClick={(e) => { e.stopPropagation(); setMenuOpen({ type: 'EDIT', x: e.clientX, y: e.clientY }); }}>Edit</span>
            <span className="cursor-pointer hover:bg-[#000080] hover:text-white px-1">View</span>
            <span className="cursor-pointer hover:bg-[#000080] hover:text-white px-1">Image</span>
            <span className="cursor-pointer hover:bg-[#000080] hover:text-white px-1">Colors</span>
            <span className="cursor-pointer hover:bg-[#000080] hover:text-white px-1">Help</span>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap gap-2 p-1 border-b border-gray-500 mb-1 items-center bg-[#c0c0c0]">
           <div className="flex flex-col gap-1 p-1 border border-gray-400">
             <div className="flex gap-1">
                <ToolButton t="PEN" icon="✏️" />
                <ToolButton t="ERASER" icon="🧽" />
                <ToolButton t="FILL" icon="🌊" />
             </div>
             <div className="flex gap-1">
                <ToolButton t="LINE" icon="📏" />
                <ToolButton t="RECT" icon="⬜" />
                <ToolButton t="CIRCLE" icon="⚪" />
             </div>
           </div>
           
           <div className="w-[2px] bg-gray-500 h-10 mx-1 hidden md:block"></div>
           
           {/* Line Width */}
           <div className="flex gap-1 items-center">
                {[1, 3, 5, 8].map(size => (
                    <div 
                        key={size}
                        className={`w-6 h-6 border cursor-pointer flex items-center justify-center ${lineWidth === size ? 'bg-white border-black' : 'hover:bg-gray-300'}`}
                        onClick={() => setLineWidth(size)}
                    >
                        <div className="bg-black rounded-full" style={{ width: size, height: size }}></div>
                    </div>
                ))}
           </div>

           <div className="w-[2px] bg-gray-500 h-10 mx-1 hidden md:block"></div>
           
           {/* Colors */}
           <div className="grid grid-cols-8 md:grid-cols-8 gap-1 w-auto">
              {['#000000', '#808080', '#800000', '#808000', '#008000', '#008080', '#000080', '#800080', '#ffffff', '#c0c0c0', '#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff'].map(c => (
                  <div 
                    key={c}
                    className={`w-4 h-4 cursor-pointer border ${color === c ? 'border-white outline outline-1 outline-black' : 'border-gray-600'}`}
                    style={{ backgroundColor: c }}
                    onClick={() => setColor(c)}
                  ></div>
              ))}
           </div>
        </div>

        {/* Canvas Area */}
        <div ref={containerRef} className="bg-gray-500 p-1 flex-1 overflow-auto border-2 border-inset border-white relative touch-none shadow-inner">
            <canvas 
                ref={canvasRef}
                className="bg-white cursor-crosshair block shadow-lg"
                onMouseDown={startDraw}
                onMouseMove={draw}
                onMouseUp={stopDraw}
                onMouseLeave={stopDraw}
                onTouchStart={startDraw}
                onTouchMove={draw}
                onTouchEnd={stopDraw}
            />
        </div>
        
        <div className="text-xs border-t border-gray-400 pt-1 flex justify-between px-1" style={{color: theme.buttonText}}>
            <span>{tool} Tool</span>
            <span>{canvasRef.current ? `${canvasSize.w} x ${canvasSize.h}px` : ''}</span>
        </div>
      </div>
    </WinWindow>

    {menuOpen && (
        <WinMenu 
            position={{ x: menuOpen.x, y: menuOpen.y }}
            onClose={() => setMenuOpen(null)}
            items={menuOpen.type === 'FILE' ? [
                { label: 'New (Clear)', onClick: clearCanvas },
                { label: 'Save (Download)', onClick: saveImage },
                { label: 'Save to NetDrive...', onClick: saveToCloud, disabled: !currentUser },
                { label: 'Exit', onClick: onClose, separator: true }
            ] : [
                { label: 'Resize Canvas...', onClick: () => setShowResize(true) }
            ]}
        />
    )}

    {showResize && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50">
            <WinWindow title="Attributes" width="250px" theme={theme} onClose={() => setShowResize(false)}>
                <div className="p-4 flex flex-col gap-3">
                    <div className="flex gap-2 items-center">
                        <label className="w-16 text-xs">Width:</label>
                        <WinInput theme={theme} type="number" value={resizeInput.w} onChange={(e) => setResizeInput({...resizeInput, w: parseInt(e.target.value)})} />
                    </div>
                    <div className="flex gap-2 items-center">
                        <label className="w-16 text-xs">Height:</label>
                        <WinInput theme={theme} type="number" value={resizeInput.h} onChange={(e) => setResizeInput({...resizeInput, h: parseInt(e.target.value)})} />
                    </div>
                    <div className="flex justify-end gap-2 mt-2">
                        <WinButton theme={theme} onClick={() => setShowResize(false)}>Cancel</WinButton>
                        <WinButton theme={theme} onClick={handleResizeCanvas} className="font-bold">OK</WinButton>
                    </div>
                </div>
            </WinWindow>
        </div>
    )}
    </>
  );
};

export default NetPaint;