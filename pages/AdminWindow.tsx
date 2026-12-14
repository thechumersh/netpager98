import React, { useEffect, useState, useRef } from 'react';
import { User, UserRole, SystemLog, ServerConfig, Theme, Language, Ticket, SystemStats } from '../types';
import { dbService } from '../services/mockDb';
import { WinWindow, WinButton, WinTextArea, WinTreeView, WinInput, BORDER_INSET } from '../components/Win9xControls';
import { t } from '../services/translations';

interface AdminWindowProps {
  onClose: () => void;
  user: User;
  theme?: Theme;
  language?: Language;
}

// Helper to draw the green-on-black graphs
const TelemetryGraph: React.FC<{ data: number[], max: number, label: string, color?: string }> = ({ data, max, label, color = '#00ff00' }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Grid
        ctx.strokeStyle = '#003300';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for(let i=0; i<canvas.width; i+=20) { ctx.moveTo(i,0); ctx.lineTo(i, canvas.height); }
        for(let i=0; i<canvas.height; i+=20) { ctx.moveTo(0,i); ctx.lineTo(canvas.width, i); }
        ctx.stroke();

        if (data.length === 0) return;

        // Line
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        
        const step = canvas.width / 50; // Show last 50 points
        
        data.forEach((val, i) => {
            const x = i * step;
            const y = canvas.height - ((val / max) * canvas.height);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.stroke();
        
        // Label
        ctx.fillStyle = color;
        ctx.font = '10px monospace';
        ctx.fillText(label, 5, 12);
        ctx.fillText(data[data.length-1].toFixed(1), canvas.width - 40, 12);

    }, [data, max, label, color]);

    return <canvas ref={canvasRef} width={300} height={100} className="border border-gray-500 w-full" />;
};

const AdminWindow: React.FC<AdminWindowProps> = ({ onClose, user, theme, language: _language = 'en' }) => {
  const language = _language as Language;
  const [activeSection, setActiveSection] = useState<string>('users');
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [config, setConfig] = useState<ServerConfig>({ maintenanceMode: false, motd: '', registrationOpen: true });
  const [broadcastMsg, setBroadcastMsg] = useState('');
  
  // Telemetry State
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [loadHistory, setLoadHistory] = useState<number[]>(new Array(50).fill(0));
  const [memHistory, setMemHistory] = useState<number[]>(new Array(50).fill(0));

  const [punishUser, setPunishUser] = useState<User | null>(null);
  const [punishType, setPunishType] = useState<'BAN' | 'MUTE' | 'DELETE'>('BAN');
  const [punishDuration, setPunishDuration] = useState<number>(3600000); // 1hr default
  const [punishReason, setPunishReason] = useState('');

  const [resetPasswordTarget, setResetPasswordTarget] = useState<User | null>(null);
  const [newAdminPassword, setNewAdminPassword] = useState('');

  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketSort, setTicketSort] = useState<'NEWEST' | 'OLDEST' | 'OPEN'>('NEWEST');

  const refreshData = () => {
    setUsers(dbService.getUsers());
    setLogs(dbService.getLogs());
    setConfig(dbService.getConfig());
    setTickets(dbService.getTickets());
  };

  useEffect(() => {
    refreshData();
    const unsubscribe = dbService.onChange(refreshData);
    
    // Telemetry Polling
    const pollStats = () => dbService.requestStats(user.id);
    const stopStats = dbService.onStatsUpdate((newStats) => {
        setStats(newStats);
        // Simulate varying load for visual effect if backend doesn't provide dynamic enough data
        const load = Math.random() * 20 + 5 + (newStats.usersOnline * 2);
        const mem = newStats.memoryUsage.heapUsed / 1024 / 1024;
        
        setLoadHistory(prev => [...prev.slice(1), load]);
        setMemHistory(prev => [...prev.slice(1), mem]);
    });
    
    // Initial poll and interval
    pollStats();
    const interval = setInterval(pollStats, 2000);

    return () => {
        unsubscribe();
        stopStats();
        clearInterval(interval);
    };
  }, []);

  const handleAction = (action: string, id: string, payload?: any) => {
    const target = users.find(u => u.id === id);
    if (target && target.role === 'admin' && user.role !== 'admin') {
        alert("PERMISSION DENIED: Cannot modify Administrator.");
        return;
    }

    if (action === 'role') {
      dbService.changeUserRole(user.id, id, payload);
    } else if (action === 'open_sanction') {
      if (target) {
          setPunishUser(target);
          setPunishReason('');
      }
    } else if (action === 'lift_ban') {
      if(confirm(`Unban ${target?.username}?`)) dbService.liftSanction(user.id, id, 'BAN');
    } else if (action === 'lift_mute') {
      if(confirm(`Unmute ${target?.username}?`)) dbService.liftSanction(user.id, id, 'MUTE');
    } else if (action === 'reset_pass') {
      if (target) {
          setResetPasswordTarget(target);
          setNewAdminPassword('');
      }
    }
  };

  const applyPunishment = () => {
      if (!punishUser) return;
      if (punishType === 'DELETE') {
          if (confirm(`Are you sure you want to PERMANENTLY DELETE ${punishUser.username}?`)) {
              dbService.deleteUser(user.id, punishUser.id);
          }
      } else {
          if (!punishReason.trim()) {
              alert("Please provide a reason.");
              return;
          }
          dbService.punishUser(user.id, punishUser.id, punishType, punishDuration, punishReason);
      }
      setPunishUser(null);
  }

  const handlePasswordResetSubmit = () => {
      if (!resetPasswordTarget || !newAdminPassword.trim()) return;
      dbService.resetUserPassword(user.id, resetPasswordTarget.id, newAdminPassword);
      alert(`Password for ${resetPasswordTarget.username} has been reset.`);
      setResetPasswordTarget(null);
  };

  const handleTicket = (id: string, status: Ticket['status']) => {
      dbService.resolveTicket(id, status);
  };

  const updateServerConfig = (key: keyof ServerConfig, value: any) => {
    const newConfig = { ...config, [key]: value };
    dbService.updateConfig(user.id, newConfig);
    setConfig(newConfig);
  };

  const handleBroadcast = () => {
    if (!broadcastMsg) return;
    dbService.sendBroadcast(user.id, broadcastMsg);
    setBroadcastMsg('');
    alert("Broadcast sent to all clients.");
  };

  const formatBytes = (bytes: number) => {
      if (bytes === 0) return '0 B';
      const k = 1024;
      const sizes = ['B', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
  
  const formatUptime = (sec: number) => {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      return `${h}h ${m}m`;
  }

  const getFilteredTickets = () => {
      let filtered = [...tickets];
      
      if (ticketSearch) {
          const lower = ticketSearch.toLowerCase();
          filtered = filtered.filter(t => 
             t.id.includes(lower) || 
             t.reason.toLowerCase().includes(lower) ||
             t.category.toLowerCase().includes(lower)
          );
      }

      if (ticketSort === 'NEWEST') {
          filtered.sort((a,b) => b.timestamp - a.timestamp);
      } else if (ticketSort === 'OLDEST') {
          filtered.sort((a,b) => a.timestamp - b.timestamp);
      } else if (ticketSort === 'OPEN') {
          filtered.sort((a,b) => {
              if (a.status === 'OPEN' && b.status !== 'OPEN') return -1;
              if (a.status !== 'OPEN' && b.status === 'OPEN') return 1;
              return b.timestamp - a.timestamp;
          });
      }

      return filtered;
  };

  const treeData = [
    {
      id: 'root', label: 'NetPager Server', icon: '💻',
      children: [
        { id: 'telemetry', label: t('sysop.telemetry', language), icon: '📈' },
        { id: 'users', label: t('sysop.users', language), icon: '👥' },
        { id: 'tickets', label: t('sysop.tickets', language), icon: '🎫' },
        { id: 'logs', label: t('sysop.logs', language), icon: '🛡️' },
        { id: 'config', label: t('sysop.config', language), icon: '⚙️' },
        { id: 'broadcast', label: t('sysop.broadcast', language), icon: '📡' },
      ]
    }
  ];
  
  const contentStyle = { 
      backgroundColor: theme ? theme.contentBg : 'white', 
      color: theme ? theme.contentText : 'black' 
  };
  
  const tableBorder = theme && theme.name === 'High Contrast' ? 'border-white' : 'border-gray-400';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 md:p-2">
      <WinWindow 
        title={`${t('sysop.console', language)} - [${user.username}]`} 
        width="800px" 
        height="600px" 
        onClose={onClose}
        icon={<span>🖥️</span>}
        theme={theme}
      >
        <div className="flex flex-col h-full" style={{ backgroundColor: theme?.buttonBg }}>
            <div className="flex-1 flex flex-col md:flex-row p-1 gap-1 overflow-hidden" style={{ backgroundColor: theme?.buttonBg }}>
                <div className="w-full h-32 md:h-auto md:w-48 flex-shrink-0">
                    <WinTreeView 
                        data={treeData} 
                        selectedId={activeSection} 
                        onSelect={setActiveSection} 
                        theme={theme}
                    />
                </div>

                <div 
                    className="flex-1 border-2 border-t-[#808080] border-l-[#808080] border-b-white border-r-white overflow-auto p-2"
                    style={contentStyle}
                >
                    
                    {activeSection === 'telemetry' && stats && (
                        <div className="flex flex-col gap-4 h-full">
                            <h3 className="font-bold border-b mb-2" style={{ borderColor: theme?.buttonText }}>{t('sysop.telemetry', language)}</h3>
                            {/* Graphs and data (Same as before) */}
                             <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                <div className={`p-2 border ${tableBorder} flex flex-col items-center bg-gray-100 text-black`}>
                                    <span className="text-xs text-gray-600">{t('telemetry.users', language)}</span>
                                    <span className="font-bold text-xl">{stats.usersTotal} <span className="text-xs font-normal">({stats.usersOnline} ON)</span></span>
                                </div>
                                <div className={`p-2 border ${tableBorder} flex flex-col items-center bg-gray-100 text-black`}>
                                    <span className="text-xs text-gray-600">{t('telemetry.msgs', language)}</span>
                                    <span className="font-bold text-xl">{stats.messagesTotal}</span>
                                </div>
                                <div className={`p-2 border ${tableBorder} flex flex-col items-center bg-gray-100 text-black`}>
                                    <span className="text-xs text-gray-600">{t('telemetry.storage', language)}</span>
                                    <span className="font-bold text-xl">{formatBytes(stats.storageUsed)}</span>
                                </div>
                                <div className={`p-2 border ${tableBorder} flex flex-col items-center bg-gray-100 text-black`}>
                                    <span className="text-xs text-gray-600">{t('telemetry.uptime', language)}</span>
                                    <span className="font-bold text-xl">{formatUptime(stats.uptime)}</span>
                                </div>
                            </div>
                            
                            <div className="flex flex-col md:flex-row gap-2 h-32">
                                <TelemetryGraph data={loadHistory} max={100} label="CPU LOAD %" color="#00ff00" />
                                <TelemetryGraph data={memHistory} max={200} label="MEM USAGE (MB)" color="#ffff00" />
                            </div>
                        </div>
                    )}
                    
                    {activeSection === 'users' && (
                         <div className="flex flex-col gap-2">
                            <h3 className="font-bold border-b mb-2" style={{ borderColor: theme?.buttonText }}>{t('sysop.users', language)}</h3>
                            <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left border-collapse min-w-[400px]">
                                <thead style={{ backgroundColor: theme?.buttonBg, color: theme?.buttonText }}>
                                    <tr>
                                        <th className={`border ${tableBorder} p-1`}>User</th>
                                        <th className={`border ${tableBorder} p-1`}>Role</th>
                                        <th className={`border ${tableBorder} p-1`}>Status</th>
                                        <th className={`border ${tableBorder} p-1`}>Act</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.map(u => (
                                        <tr key={u.id} className={`${u.banExpires && u.banExpires > Date.now() ? (theme?.name === 'High Contrast' ? 'text-red-500' : 'bg-red-100') : ''} hover:opacity-80`}>
                                            <td className={`border ${tableBorder} p-1 font-mono`}>{u.username}</td>
                                            <td className={`border ${tableBorder} p-1`}>
                                                <select 
                                                    value={u.role} 
                                                    onChange={(e) => handleAction('role', u.id, e.target.value)}
                                                    className="bg-transparent w-full"
                                                    style={{ color: theme?.contentText }}
                                                    disabled={u.id === user.id || (u.role === 'admin' && user.role !== 'admin')}
                                                >
                                                    <option value="user">User</option>
                                                    <option value="moderator">Mod</option>
                                                    <option value="admin">Admin</option>
                                                </select>
                                            </td>
                                            <td className={`border ${tableBorder} p-1`}>
                                                {u.banExpires && u.banExpires > Date.now() ? 
                                                    <span className="text-red-600 font-bold">BANNED</span> : 
                                                    (u.muteExpires && u.muteExpires > Date.now() ? <span className="text-yellow-600 font-bold">MUTED</span> : <span className="text-green-600">ACTIVE</span>)
                                                }
                                            </td>
                                            <td className={`border ${tableBorder} p-1 flex gap-2`}>
                                                {u.id !== user.id && !(u.role === 'admin' && user.role !== 'admin') && (
                                                    <>
                                                    <button onClick={() => handleAction('open_sanction', u.id)} className="underline font-bold text-red-800">
                                                        Sanction
                                                    </button>
                                                    <button onClick={() => handleAction('reset_pass', u.id)} className="underline text-blue-800">
                                                        Reset Pass
                                                    </button>
                                                    {u.banExpires && u.banExpires > Date.now() && (
                                                        <button onClick={() => handleAction('lift_ban', u.id)} className="underline text-green-800 ml-1">Unban</button>
                                                    )}
                                                    {u.muteExpires && u.muteExpires > Date.now() && (
                                                        <button onClick={() => handleAction('lift_mute', u.id)} className="underline text-green-800 ml-1">Unmute</button>
                                                    )}
                                                    </>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            </div>
                         </div>
                    )}

                    {activeSection === 'tickets' && (
                        <div className="flex flex-col gap-2">
                             <h3 className="font-bold border-b mb-2" style={{ borderColor: theme?.buttonText }}>{t('sysop.tickets', language)}</h3>
                             {/* ... Tickets Content ... */}
                             <div className="flex gap-2 p-1 border border-gray-400 bg-gray-100 items-center flex-wrap">
                                 <WinInput 
                                     theme={theme}
                                     placeholder={t('ticket.search_ph', language)}
                                     value={ticketSearch}
                                     onChange={(e) => setTicketSearch(e.target.value)}
                                     className="flex-1 text-xs min-w-[100px]"
                                 />
                                 <select 
                                     className="border border-gray-500 text-xs p-1 h-[26px]"
                                     value={ticketSort}
                                     onChange={(e) => setTicketSort(e.target.value as any)}
                                 >
                                     <option value="NEWEST">{t('ticket.sort_new', language)}</option>
                                     <option value="OLDEST">{t('ticket.sort_old', language)}</option>
                                     <option value="OPEN">{t('ticket.sort_status', language)}</option>
                                 </select>
                             </div>

                             {getFilteredTickets().length === 0 && <div className="text-center italic mt-4">No tickets found.</div>}
                             {getFilteredTickets().map(t => (
                                 <div key={t.id} className="border border-gray-400 p-2 mb-2 flex flex-col gap-1">
                                     <div className="flex justify-between font-bold text-xs bg-gray-200 p-1 text-black items-center">
                                         <div>
                                            <span className="bg-red-800 text-white px-1 mr-2">{t.category}</span>
                                            ID: {t.id}
                                         </div>
                                         <span className="text-gray-500">{new Date(t.timestamp).toLocaleDateString()}</span>
                                     </div>
                                     <div className="flex justify-between font-bold text-xs p-1 items-center">
                                         <span>Reporter: <span className="text-blue-800">{dbService.getUserById(t.reporterId)?.username}</span></span>
                                         <span>Target: <span className="text-red-800">{dbService.getUserById(t.targetId)?.username}</span></span>
                                     </div>
                                     
                                     <div className="text-sm p-1 border border-inset border-gray-300">
                                        <span className="font-bold">Details:</span> {t.reason}
                                     </div>
                                     
                                     {t.messageContent && (
                                         <div className="text-xs p-1 bg-yellow-50 text-black border border-gray-300">
                                             <div className="font-bold border-b border-gray-300 mb-1">Evidence Context:</div>
                                             <div><span className="font-bold">Room:</span> {t.roomName || 'Direct Message'} (ID: {t.roomId || 'N/A'})</div>
                                             <div><span className="font-bold">Msg ID:</span> {t.messageId}</div>
                                             <div className="mt-1 italic">"{t.messageContent}"</div>
                                         </div>
                                     )}

                                     <div className="flex justify-between items-center mt-1">
                                         <span className={`text-xs font-bold ${t.status === 'OPEN' ? 'text-red-600' : 'text-green-600'}`}>Status: {t.status}</span>
                                         {t.status === 'OPEN' && (
                                            <div className="flex gap-1">
                                                <WinButton theme={theme} className="text-xs" onClick={() => handleTicket(t.id, 'DISMISSED')}>Dismiss</WinButton>
                                                <WinButton theme={theme} className="text-xs" onClick={() => handleTicket(t.id, 'RESOLVED')}>Resolve</WinButton>
                                            </div>
                                         )}
                                     </div>
                                 </div>
                             ))}
                        </div>
                    )}

                    {activeSection === 'logs' && (
                        <div className="flex flex-col h-full">
                            <h3 className="font-bold border-b mb-2" style={{ borderColor: theme?.buttonText }}>{t('sysop.logs', language)}</h3>
                            <div className="flex-1 overflow-auto bg-black text-green-400 font-mono text-xs p-2 border border-gray-500">
                                {logs.length === 0 && <div>No logs yet.</div>}
                                {logs.slice().reverse().map(log => (
                                    <div key={log.id} className="mb-1 border-b border-gray-800 pb-1">
                                        <span className="text-gray-500 mr-2">{new Date(log.timestamp).toLocaleString()}</span>
                                        <span className={`mx-2 font-bold ${log.level === 'ERROR' || log.level === 'SECURITY' ? 'text-red-500' : 'text-yellow-400'}`}>
                                            {log.level}
                                        </span>
                                        <span className="text-white">[{log.action}]</span> {log.details}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {activeSection === 'config' && (
                        <div className="flex flex-col gap-4">
                            <h3 className="font-bold border-b mb-2" style={{ borderColor: theme?.buttonText }}>{t('sysop.config', language)}</h3>
                            <div className="flex items-center gap-2">
                                <input 
                                    type="checkbox" 
                                    checked={config.maintenanceMode}
                                    onChange={(e) => updateServerConfig('maintenanceMode', e.target.checked)}
                                />
                                <label className="font-bold">Maintenance Mode</label>
                            </div>
                            {/* ... Config Items ... */}
                            <div className="flex items-center gap-2">
                                <input 
                                    type="checkbox" 
                                    checked={config.registrationOpen}
                                    onChange={(e) => updateServerConfig('registrationOpen', e.target.checked)}
                                />
                                <label className="font-bold">Allow New Registrations</label>
                            </div>

                            <div className="flex flex-col gap-1">
                                <label className="font-bold">Message of the Day (MOTD):</label>
                                <WinInput 
                                    theme={theme}
                                    value={config.motd}
                                    onChange={(e) => updateServerConfig('motd', e.target.value)}
                                />
                            </div>
                        </div>
                    )}

                    {activeSection === 'broadcast' && (
                         <div className="flex flex-col gap-4">
                            <h3 className="font-bold border-b mb-2" style={{ borderColor: theme?.buttonText }}>{t('sysop.broadcast', language)}</h3>
                            <div className="bg-yellow-100 border border-yellow-600 p-2 text-sm text-black">
                                ⚠️ Warning: This message will be displayed as a modal alert to ALL connected users immediately.
                            </div>
                            <WinTextArea 
                                theme={theme}
                                rows={5}
                                value={broadcastMsg}
                                onChange={(e) => setBroadcastMsg(e.target.value)}
                                placeholder="ENTER SYSTEM ALERT MESSAGE..."
                            />
                            <WinButton theme={theme} onClick={handleBroadcast} className="self-end font-bold">TRANSMIT ALERT</WinButton>
                         </div>
                    )}

                </div>
            </div>
            
            <div 
                className="border-t mt-1 text-xs px-1"
                style={{ borderColor: theme?.buttonText, color: theme?.buttonText }}
            >
                Connected to localhost as {user.username} [ADMIN]
            </div>
        </div>
      </WinWindow>

      {punishUser && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50">
               <WinWindow title={`${t('admin.punish', language)} - ${punishUser.username}`} width="300px" theme={theme} onClose={() => setPunishUser(null)}>
                   <div className="p-4 flex flex-col gap-4">
                       <div className="flex flex-col gap-1">
                           <label className="font-bold text-xs">Action Type:</label>
                           <select 
                                className="border border-gray-500 p-1"
                                value={punishType}
                                onChange={(e) => setPunishType(e.target.value as any)}
                            >
                                <option value="BAN">{t('admin.ban', language)}</option>
                                <option value="MUTE">{t('admin.mute', language)}</option>
                                <option value="DELETE">{t('admin.delete_acc', language)}</option>
                           </select>
                       </div>

                       {punishType !== 'DELETE' && (
                           <>
                           <div className="flex flex-col gap-1">
                               <label className="font-bold text-xs">{t('admin.duration', language)}</label>
                               <select 
                                    className="border border-gray-500 p-1"
                                    value={punishDuration}
                                    onChange={(e) => setPunishDuration(Number(e.target.value))}
                                >
                                    <option value={900000}>15 Minutes</option>
                                    <option value={3600000}>1 Hour</option>
                                    <option value={86400000}>24 {t('admin.hours', language)}</option>
                                    <option value={604800000}>7 Days</option>
                                    <option value={3153600000000}>{t('admin.permanent', language)}</option>
                               </select>
                           </div>
                           <div className="flex flex-col gap-1">
                               <label className="font-bold text-xs">{t('admin.reason', language)}</label>
                               <WinInput theme={theme} value={punishReason} onChange={(e) => setPunishReason(e.target.value)} />
                           </div>
                           </>
                       )}

                       <div className="flex justify-end gap-2 mt-2">
                           <WinButton theme={theme} onClick={() => setPunishUser(null)}>Cancel</WinButton>
                           <WinButton theme={theme} onClick={applyPunishment} className="font-bold text-red-800">{t('admin.apply', language)}</WinButton>
                       </div>
                   </div>
               </WinWindow>
          </div>
      )}

      {resetPasswordTarget && (
           <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50">
               <WinWindow title={`Reset Password: ${resetPasswordTarget.username}`} width="300px" theme={theme} onClose={() => setResetPasswordTarget(null)}>
                   <div className="p-4 flex flex-col gap-4">
                        <div className="bg-yellow-100 border border-yellow-600 text-xs p-2 text-black">
                            Warning: This will force update the user's password. They will be notified.
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="font-bold text-xs">New Password:</label>
                            <WinInput theme={theme} type="text" value={newAdminPassword} onChange={(e) => setNewAdminPassword(e.target.value)} />
                        </div>
                        <div className="flex justify-end gap-2 mt-2">
                           <WinButton theme={theme} onClick={() => setResetPasswordTarget(null)}>Cancel</WinButton>
                           <WinButton theme={theme} onClick={handlePasswordResetSubmit} className="font-bold">Reset</WinButton>
                       </div>
                   </div>
               </WinWindow>
           </div>
      )}

    </div>
  );
};

export default AdminWindow;