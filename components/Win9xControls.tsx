import React, { useState, useEffect, useRef, forwardRef } from 'react';
import { Theme } from '../types';

// Authentic Windows 9x/2000 Border Classes
export const BORDER_WINDOW = "border-t-[#ffffff] border-l-[#ffffff] border-r-[#000000] border-b-[#000000] border-2 shadow-[1px_1px_0px_0px_#dfdfdf_inset,-1px_-1px_0px_0px_#808080_inset]";
export const BORDER_OUTSET = "border-t-[#ffffff] border-l-[#ffffff] border-r-[#000000] border-b-[#000000] border-2 shadow-[1px_1px_0px_0px_#dfdfdf_inset,-1px_-1px_0px_0px_#808080_inset]";
export const BORDER_INSET = "border-t-[#808080] border-l-[#808080] border-r-[#ffffff] border-b-[#ffffff] border-2 shadow-[1px_1px_0px_0px_#000000_inset,-1px_-1px_0px_0px_#dfdfdf_inset]";

interface WindowProps {
  title: string;
  children: React.ReactNode;
  onClose?: () => void;
  onMinimize?: () => void;
  onMaximize?: () => void;
  isActive?: boolean;
  className?: string;
  width?: string;
  height?: string;
  icon?: React.ReactNode;
  theme?: Theme;
  initialX?: number;
  initialY?: number;
  resizable?: boolean;
  disableMobileFullScreen?: boolean;
  onMouseDown?: () => void;
  style?: React.CSSProperties;
  isMaximized?: boolean;
}

export const WinWindow: React.FC<WindowProps> = ({ 
  title, children, onClose, onMinimize, onMaximize, isActive = true, className = "", width = "300px", height = "auto", icon, theme, initialX, initialY, resizable = true, disableMobileFullScreen = false, onMouseDown, style, isMaximized = false
}) => {
  // Defaults set to Windows 2000 colors if theme is missing
  const activeColor = theme ? theme.windowTitleActive : '#0A246A';
  const activeColor2 = theme?.windowTitleActiveGradient ? theme.windowTitleActiveGradient : '#A6CAF0';
  const inactiveColor = theme ? theme.windowTitleInactive : '#808080';
  const bgColor = theme ? theme.buttonBg : '#D4D0C8';
  const textColor = theme ? theme.buttonText : '#000000';
  
  // Center calculation if no initial pos provided
  const startX = initialX ?? (window.innerWidth / 2 - (parseInt(width as string)||300)/2);
  const startY = initialY ?? (window.innerHeight / 2 - 200);

  const [position, setPosition] = useState({ x: startX, y: startY });
  const [size, setSize] = useState({ 
    w: typeof width === 'number' ? width : parseInt(width as string) || 300, 
    h: height === 'auto' ? undefined : (typeof height === 'number' ? height : parseInt(height as string) || 200) 
  });

  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const resizeStart = useRef({ x: 0, y: 0, w: 0, h: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging && !isMaximized) {
        setPosition({
          x: e.clientX - dragStart.current.x,
          y: e.clientY - dragStart.current.y
        });
      } else if (isResizing && !isMaximized) {
          const deltaX = e.clientX - resizeStart.current.x;
          const deltaY = e.clientY - resizeStart.current.y;
          setSize({
              w: Math.max(200, resizeStart.current.w + deltaX),
              h: Math.max(100, (resizeStart.current.h || 200) + deltaY)
          });
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
        if (isDragging && !isMaximized) {
            setPosition({
                x: e.touches[0].clientX - dragStart.current.x,
                y: e.touches[0].clientY - dragStart.current.y
            });
        }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizing(false);
    };

    if (isDragging || isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.addEventListener('touchmove', handleTouchMove);
      document.addEventListener('touchend', handleMouseUp);
    }
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('touchend', handleMouseUp);
    };
  }, [isDragging, isResizing, isMaximized]);

  const handleTitleMouseDown = (e: React.MouseEvent | React.TouchEvent) => {
    if (window.innerWidth < 768 && !disableMobileFullScreen) return;
    if (isMaximized) return; 
    if (onMouseDown) onMouseDown();
    
    let clientX, clientY;
    if ('touches' in e) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    } else {
        clientX = (e as React.MouseEvent).clientX;
        clientY = (e as React.MouseEvent).clientY;
    }

    dragStart.current = { x: clientX - position.x, y: clientY - position.y };
    setIsDragging(true);
  };

  const handleResizeMouseDown = (e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      resizeStart.current = { x: e.clientX, y: e.clientY, w: size.w, h: size.h || 200 };
      setIsResizing(true);
  }

  const isMobile = window.innerWidth < 768;
  const shouldUseMobileFullscreen = (isMobile && !disableMobileFullScreen) || isMaximized;
  
  const responsiveWidth = isMobile && !disableMobileFullScreen ? '95vw' : size.w;

  const finalStyle: React.CSSProperties = {
      ...style,
      backgroundColor: bgColor,
      color: textColor,
      left: shouldUseMobileFullscreen ? 0 : position.x,
      top: shouldUseMobileFullscreen ? 0 : position.y,
      width: shouldUseMobileFullscreen ? '100%' : responsiveWidth,
      height: shouldUseMobileFullscreen ? 'calc(100% - 28px)' : (size.h ?? 'auto'),
      position: shouldUseMobileFullscreen ? 'fixed' : 'absolute',
      zIndex: style?.zIndex
  };

  const titleGradient = isActive 
    ? `linear-gradient(90deg, ${activeColor} 0%, ${activeColor2} 100%)` 
    : inactiveColor;

  // Button styles for Win2k
  const btnStyle = `w-[16px] h-[14px] flex items-center justify-center bg-[#D4D0C8] border border-white border-b-black border-r-black active:border-black active:border-b-white active:border-r-white font-bold leading-none select-none`;

  return (
    <div 
      className={`p-[3px] flex flex-col ${BORDER_WINDOW} ${className} ${shouldUseMobileFullscreen ? 'z-[1000]' : ''} font-sans shadow-xl`}
      style={finalStyle}
      onMouseDown={onMouseDown}
    >
      {/* Title Bar */}
      <div 
        className={`flex items-center justify-between px-1 py-[1px] mb-[2px] select-none text-white h-[22px] overflow-hidden`}
        style={{ background: titleGradient, cursor: isMaximized ? 'default' : 'move' }}
        onMouseDown={handleTitleMouseDown}
        onTouchStart={handleTitleMouseDown}
        onDoubleClick={onMaximize}
      >
        <div className="flex items-center gap-1 font-bold text-[11px] tracking-wide overflow-hidden whitespace-nowrap pl-1 font-sans shadow-black drop-shadow-md">
           {icon && <span className="w-3 h-3 flex items-center justify-center mr-1">{icon}</span>}
           <span>{title}</span>
        </div>
        <div className="flex gap-[2px] items-center h-full">
          {onMinimize && (
            <button 
              onClick={(e) => { e.stopPropagation(); onMinimize(); }}
              className={`${btnStyle} flex items-end justify-center pb-[2px]`}
              title="Minimize"
            >
              <div className="w-[6px] h-[2px] bg-black"></div>
            </button>
          )}
          {onMaximize && (
            <button 
              onClick={(e) => { e.stopPropagation(); onMaximize(); }}
              className={btnStyle}
              title={isMaximized ? "Restore" : "Maximize"}
            >
              {isMaximized ? (
                  <div className="relative w-[9px] h-[9px]">
                      <div className="absolute top-0 right-0 w-[6px] h-[6px] border border-black bg-[#D4D0C8]"></div>
                      <div className="absolute bottom-0 left-0 w-[6px] h-[6px] border border-black bg-[#D4D0C8] z-10"></div>
                  </div>
              ) : (
                  <div className="w-[9px] h-[8px] border border-black border-t-2"></div>
              )}
            </button>
          )}
          {onClose && (
            <button 
              onClick={(e) => { e.stopPropagation(); onClose(); }}
              className={`${btnStyle} ml-[2px] text-[10px] font-sans pt-[1px]`}
              title="Close"
            >
              ✕
            </button>
          )}
        </div>
      </div>
      
      {/* Content */}
      <div className="flex-1 overflow-hidden flex flex-col relative select-text">
        {children}
      </div>

      {/* Resize Handle */}
      {resizable && !shouldUseMobileFullscreen && (
          <div 
            className="absolute bottom-0 right-0 w-4 h-4 cursor-se-resize z-50 flex items-end justify-end p-[1px]"
            onMouseDown={handleResizeMouseDown}
          >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                  <path d="M12 12L12 0" stroke="#808080" />
                  <path d="M9 12L12 9" stroke="#808080" />
                  <path d="M6 12L12 6" stroke="#808080" />
                  <path d="M3 12L12 3" stroke="#808080" />
                  <path d="M12 12L0 12" stroke="#808080" />
              </svg>
          </div>
      )}
    </div>
  );
};

export const WinButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'normal' | 'active', theme?: Theme }> = ({ 
  className = "", variant = 'normal', theme, ...props 
}) => {
  return (
    <button 
      className={`
        px-3 py-1 text-[11px] font-sans active:translate-y-[1px] active:translate-x-[1px]
        ${BORDER_OUTSET}
        active:border-t-[#808080] active:border-l-[#808080] active:border-r-white active:border-b-white
        active:shadow-none
        disabled:text-[#808080] disabled:active:translate-y-0
        ${variant === 'active' ? 'border-t-[#808080] border-l-[#808080] border-r-white border-b-white translate-y-[1px] translate-x-[1px] bg-gray-300 pattern-checkers' : ''}
        ${className}
      `}
      style={ theme ? { backgroundColor: theme.buttonBg, color: theme.buttonText } : { backgroundColor: '#D4D0C8', color: 'black' }}
      {...props} 
    />
  );
};

export const WinInput: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { theme?: Theme }> = ({ theme, ...props}) => {
  return (
    <input 
      className={`
        p-1 outline-none font-sans text-sm
        ${BORDER_INSET}
        ${props.className}
      `}
      style={{ 
        backgroundColor: theme ? theme.contentBg : 'white', 
        color: theme ? theme.contentText : 'black' 
      }}
      {...props}
    />
  );
};

export const WinTextArea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement> & { theme?: Theme }>(({ theme, className, ...props }, ref) => {
  return (
    <textarea 
      ref={ref}
      className={`
        p-1 outline-none font-sans text-sm resize-none
        ${BORDER_INSET}
        ${className || ''}
      `}
      style={{ 
        backgroundColor: theme ? theme.contentBg : 'white', 
        color: theme ? theme.contentText : 'black' 
      }}
      {...props}
    />
  );
});
WinTextArea.displayName = 'WinTextArea';

export const StatusBar: React.FC<{ text: string, theme?: Theme }> = ({ text, theme }) => (
  <div 
    className={`mt-[2px] px-1 py-[2px] text-[11px] truncate ${BORDER_INSET}`}
    style={{ 
        backgroundColor: theme ? theme.buttonBg : '#D4D0C8',
        color: theme ? theme.buttonText : '#606060' 
    }}
  >
    {text}
  </div>
);

export const FlowerIcon: React.FC<{ status: 'Online' | 'Offline' | 'Away' | 'DND', size?: string }> = ({ status, size = "w-4 h-4" }) => {
  const getColor = () => {
    switch(status) {
      case 'Online': return 'fill-[#008000]'; // Green
      case 'Offline': return 'fill-[#000000]'; // Black
      case 'Away': return 'fill-[#FFA500]'; // Orange/Yellow (Web Safe Orange)
      case 'DND': return 'fill-[#FF0000]'; // Red
      default: return 'fill-gray-400';
    }
  };

  return (
    <svg viewBox="0 0 24 24" className={`${size} ${getColor()} drop-shadow-sm`}>
      <path d="M12 2L14.5 9H22L16 13.5L18.5 21L12 16.5L5.5 21L8 13.5L2 9H9.5L12 2Z" stroke="black" strokeWidth="1" />
    </svg>
  );
};

export const AvatarIcon: React.FC<{ url?: string, status: string, size?: string }> = ({ url, status, size = "w-8 h-8" }) => {
    // Border color logic based on status
    const getBorderColor = () => {
        switch(status) {
            case 'Online': return 'border-[#008000]';
            case 'Away': return 'border-[#FFA500]';
            case 'DND': return 'border-[#FF0000]';
            case 'Offline': return 'border-[#000000]';
            default: return 'border-black';
        }
    };

    if (url && url.startsWith('data:')) {
        return (
            <img src={url} alt="av" className={`${size} border ${getBorderColor()} bg-gray-200 object-cover`} />
        );
    }
    
    return (
        <div className={`${size} flex items-center justify-center border ${getBorderColor()} bg-white`}>
            <FlowerIcon status={status as any} size="w-3/4 h-3/4" />
        </div>
    );
};

export const WinConnectivityIcon: React.FC<{ online: boolean }> = ({ online }) => {
    return (
        <div className="relative w-4 h-4">
            <div className={`absolute left-0 top-0 w-3 h-3 border border-gray-600 ${online ? 'bg-green-600' : 'bg-red-600'}`}></div>
            <div className={`absolute left-1 top-1 w-3 h-3 border border-gray-600 z-10 ${online ? 'bg-green-400' : 'bg-red-400'}`}></div>
        </div>
    );
}

export const WinSoundWave: React.FC<{ active: boolean }> = ({ active }) => {
    return (
        <div className="flex gap-[1px] items-end h-6 w-12 bg-black p-[1px]">
            {[1,2,3,4,5].map(i => (
                <div 
                    key={i} 
                    className={`w-2 bg-[#00ff00] transition-all duration-100 ${active ? 'animate-pulse' : 'h-1'}`} 
                    style={{ height: active ? `${Math.random() * 100}%` : '2px', animationDuration: `${Math.random() * 0.5 + 0.2}s` }} 
                />
            ))}
        </div>
    )
}

interface MenuProps {
  items: { label: string; onClick: () => void; icon?: string | React.ReactNode; separator?: boolean; disabled?: boolean }[];
  position: { x: number; y: number };
  onClose: () => void;
  width?: string;
  bottomAlign?: boolean;
  style?: React.CSSProperties;
}

export const WinMenu: React.FC<MenuProps> = ({ items, position, onClose, width = "150px", bottomAlign = false, style }) => {
  // Ensure menu stays within viewport
  const adjustedX = Math.min(position.x, window.innerWidth - parseInt(width) - 10);
  const adjustedY = bottomAlign 
    ? undefined 
    : Math.min(position.y, window.innerHeight - (items.length * 25) - 20);

  return (
    <>
      <div className="fixed inset-0 z-[3000]" onClick={onClose} onContextMenu={(e) => {e.preventDefault(); onClose();}} />
      <div 
        className={`fixed z-[3001] bg-[#D4D0C8] ${BORDER_OUTSET} p-[2px] flex flex-col shadow-xl`}
        style={{ 
          left: adjustedX,
          top: adjustedY,
          bottom: bottomAlign ? position.y : undefined,
          width,
          ...style 
        }}
      >
        {items.map((item, idx) => {
          if (item.separator) {
             return <div key={idx} className="h-[2px] bg-gray-500 border-b border-white my-1 mx-1" />;
          }
          return (
            <button
              key={idx}
              onClick={() => { if(!item.disabled) { item.onClick(); onClose(); } }}
              disabled={item.disabled}
              className={`text-left px-4 py-1 flex items-center gap-2 group text-sm ${item.disabled ? 'text-gray-500 hover:bg-transparent' : 'hover:bg-[#0A246A] hover:text-white text-black'}`}
            >
              {item.icon && <span className="text-center w-4 flex items-center justify-center">{item.icon}</span>}
              <span className={`text-sm ${item.disabled ? 'text-gray-500' : 'text-black group-hover:text-white'}`}>{item.label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
};

export const WinTreeView: React.FC<{ 
  data: any[], 
  selectedId: string | null, 
  onSelect: (id: string) => void,
  onContextMenu?: (e: React.MouseEvent, id: string) => void,
  theme?: Theme,
  className?: string
}> = ({ data, selectedId, onSelect, onContextMenu, theme, className }) => {
  const renderNode = (node: any, depth: number = 0) => {
    const isSelected = selectedId === node.id;
    return (
      <div key={node.id}>
        <div 
          className={`flex items-center gap-1 cursor-pointer py-[1px] ${isSelected ? 'bg-[#0A246A] text-white' : 'hover:bg-gray-200 text-black'}`}
          style={{ 
            paddingLeft: `${depth * 16 + 4}px`,
            border: isSelected ? '1px dotted white' : '1px solid transparent'
          }}
          onClick={(e) => { e.stopPropagation(); onSelect(node.id); }}
          onContextMenu={(e) => { if(onContextMenu) { e.preventDefault(); e.stopPropagation(); onContextMenu(e, node.id); } }}
        >
          {node.icon && <span className="w-4 h-4 flex items-center justify-center">{node.icon}</span>}
          <span className="text-xs font-sans whitespace-nowrap">{node.label}</span>
        </div>
        {node.children && node.children.map((child: any) => renderNode(child, depth + 1))}
      </div>
    );
  };

  return (
    <div 
        className={`bg-white ${BORDER_INSET} h-full overflow-y-auto p-1 ${className}`}
        style={{ 
            backgroundColor: theme ? theme.contentBg : 'white', 
            color: theme ? theme.contentText : 'black' 
        }}
    >
      {data.map(node => renderNode(node))}
    </div>
  );
};