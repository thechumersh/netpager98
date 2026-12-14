import React, { useState, useEffect, useRef } from 'react';
import { WinWindow, WinButton } from '../components/Win9xControls';
import { Theme } from '../types';
import { ICONS } from '../utils/icons';

interface DateTimePropertiesProps {
  onClose: () => void;
  onMinimize?: () => void;
  theme: Theme;
  isActive: boolean;
  onMouseDown: () => void;
  style?: React.CSSProperties;
}

const ClockCanvas: React.FC<{ size: number }> = ({ size }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const drawClock = () => {
            const now = new Date();
            const radius = size / 2;
            
            // Clear
            ctx.clearRect(0, 0, size, size);
            
            ctx.save();
            ctx.translate(radius, radius);
            
            // Face
            ctx.beginPath();
            ctx.arc(0, 0, radius - 2, 0, 2 * Math.PI);
            ctx.fillStyle = 'white';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#808080';
            ctx.stroke();

            // Ticks
            for (let i = 0; i < 12; i++) {
                ctx.beginPath();
                ctx.rotate(Math.PI / 6);
                ctx.moveTo(0, -radius + 5);
                ctx.lineTo(0, -radius + 10);
                ctx.strokeStyle = 'black';
                ctx.stroke();
            }
            
            // Hands
            const sec = now.getSeconds();
            const min = now.getMinutes();
            const hr = now.getHours();

            // Hour
            ctx.save();
            ctx.rotate((Math.PI / 6) * hr + (Math.PI / 360) * min + (Math.PI / 21600) * sec);
            ctx.lineWidth = 4;
            ctx.strokeStyle = 'black';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -radius * 0.5);
            ctx.stroke();
            ctx.restore();

            // Minute
            ctx.save();
            ctx.rotate((Math.PI / 30) * min + (Math.PI / 1800) * sec);
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'black';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -radius * 0.7);
            ctx.stroke();
            ctx.restore();

            // Second
            ctx.save();
            ctx.rotate((Math.PI / 30) * sec);
            ctx.lineWidth = 1;
            ctx.strokeStyle = 'red';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -radius * 0.85);
            ctx.stroke();
            ctx.restore();

            ctx.restore();
        };

        const timer = setInterval(drawClock, 1000);
        drawClock();
        return () => clearInterval(timer);
    }, [size]);

    return <canvas ref={canvasRef} width={size} height={size} />;
}

const DateTimeProperties: React.FC<DateTimePropertiesProps> = ({ onClose, onMinimize, theme, isActive, onMouseDown, style }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  
  // Calendar logic
  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();
  
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  const changeMonth = (delta: number) => {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + delta, 1));
  }

  return (
    <WinWindow 
        title="Date/Time Properties"
        onClose={onClose}
        onMinimize={onMinimize}
        theme={theme} 
        width="450px" 
        height="350px"
        isActive={isActive}
        onMouseDown={onMouseDown}
        icon={<img src={ICONS.DATE} className="w-4 h-4" alt="icon"/>}
        style={style}
        resizable={false}
    >
        <div className="flex flex-col h-full bg-[#c0c0c0] p-2 gap-2" style={{backgroundColor: theme.buttonBg, color: theme.buttonText}}>
            
            <div className="flex gap-[2px] border-b border-white -mb-[2px] relative z-10 px-1 select-none">
                <div className={`px-3 py-1 border-t-2 border-l-2 border-r-2 rounded-t-sm pb-1 -mb-1 relative top-[2px] bg-[#c0c0c0] z-20 font-bold border-white border-r-black border-b-[#c0c0c0]`}>
                    Date & Time
                </div>
            </div>

            <div 
                className={`border-2 border-t-white border-l-white border-r-[#808080] border-b-[#808080] p-4 flex-1 bg-[#c0c0c0] shadow-[1px_1px_0px_0px_black]`}
                style={{backgroundColor: theme.buttonBg}}
            >
                <div className="flex gap-4 h-full">
                    {/* Calendar Section */}
                    <div className="flex flex-col flex-1 gap-2">
                        <div className="flex justify-between items-center px-1">
                            <label className="text-xs">Date</label>
                        </div>
                        <div className="border border-gray-500 bg-white p-2 h-full flex flex-col">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-xs font-bold text-black">{monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</span>
                                <div className="flex gap-1">
                                    <button onClick={() => changeMonth(-1)} className="text-xs px-1 border border-gray-400 bg-gray-200">{'<'}</button>
                                    <button onClick={() => changeMonth(1)} className="text-xs px-1 border border-gray-400 bg-gray-200">{'>'}</button>
                                </div>
                            </div>
                            <div className="grid grid-cols-7 text-[10px] text-center gap-1 text-black">
                                <div>S</div><div>M</div><div>T</div><div>W</div><div>T</div><div>F</div><div>S</div>
                                {Array.from({ length: firstDay }).map((_, i) => <div key={`empty-${i}`}></div>)}
                                {Array.from({ length: daysInMonth }).map((_, i) => {
                                    const d = i + 1;
                                    const isToday = d === new Date().getDate() && currentDate.getMonth() === new Date().getMonth();
                                    return (
                                        <div key={d} className={`cursor-default ${isToday ? 'bg-blue-800 text-white' : ''}`}>
                                            {d}
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Clock Section */}
                    <div className="flex flex-col gap-2 w-32 items-center pt-4">
                        <label className="text-xs self-start px-2">Time</label>
                        <div className="border border-gray-500 p-4 bg-white shadow-inner">
                            <ClockCanvas size={80} />
                        </div>
                        <input 
                            type="text" 
                            className="w-24 text-center border border-gray-500 bg-white p-1 text-black"
                            readOnly 
                            value={new Date().toLocaleTimeString()}
                        />
                        <div className="text-xs text-center mt-2 text-gray-600">
                            Current time zone: System Local
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
                <WinButton theme={theme} onClick={onClose} className="w-20 font-bold">OK</WinButton>
                <WinButton theme={theme} onClick={onClose} className="w-20">Cancel</WinButton>
            </div>
        </div>
    </WinWindow>
  );
};

export default DateTimeProperties;
