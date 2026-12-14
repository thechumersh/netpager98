import React, { useRef, useState, useEffect } from 'react';
import { User, Theme, Language, UserFile } from '../types';
import { WinWindow, WinButton, WinMenu, BORDER_INSET, WinInput, WinTreeView } from '../components/Win9xControls';
import { dbService } from '../services/mockDb';
import { t } from '../services/translations';
import { ICONS } from '../utils/icons';

interface DocumentsWindowProps {
  user: User;
  onClose: () => void;
  onMinimize?: () => void;
  onMaximize?: () => void;
  isMaximized?: boolean;
  theme: Theme;
  language: Language;
  isActive: boolean;
  onMouseDown: () => void;
  style?: React.CSSProperties;
  initialX?: number;
  initialY?: number;
  onOpenWithApp?: (file: UserFile, appType?: 'PAINT' | 'NOTEPAD' | 'IMAGEVIEWER' | 'MP3' | 'VIDEO') => void;
}

type ViewMode = 'ICON' | 'LIST' | 'DETAILS';
type SortField = 'NAME' | 'SIZE' | 'TYPE' | 'DATE';

const DocumentsWindow: React.FC<DocumentsWindowProps> = ({ user, onClose, onMinimize, onMaximize, isMaximized, theme, language, isActive, onMouseDown, style, initialX, initialY, onOpenWithApp }) => {
  const [contextMenu, setContextMenu] = useState<{x: number, y: number, fileId: string | null} | null>(null);
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [history, setHistory] = useState<(string | null)[]>([null]);
  const [historyIndex, setHistoryIndex] = useState(0);
  
  const [viewMode, setViewMode] = useState<ViewMode>('ICON');
  const [sort, setSort] = useState<{ field: SortField, asc: boolean }>({ field: 'NAME', asc: true });

  // Top Menu State
  const [topMenuOpen, setTopMenuOpen] = useState<'FILE' | 'EDIT' | 'VIEW' | null>(null);

  // Upload State
  const [uploadingFile, setUploadingFile] = useState<{name: string, size: number, progress: number, speed: number} | null>(null);
  
  // Modals
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [showRename, setShowRename] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [showMove, setShowMove] = useState(false);
  const [moveTargetId, setMoveTargetId] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const allFiles = user.storedFiles || [];
  
  // Navigation
  const navigateTo = (folderId: string | null) => {
      if (folderId === currentFolderId) return;
      const newHistory = history.slice(0, historyIndex + 1);
      newHistory.push(folderId);
      setHistory(newHistory);
      setHistoryIndex(newHistory.length - 1);
      setCurrentFolderId(folderId);
      setSelectedFileIds([]);
  };

  const navigateBack = () => {
      if (historyIndex > 0) {
          const newIndex = historyIndex - 1;
          setHistoryIndex(newIndex);
          setCurrentFolderId(history[newIndex]);
          setSelectedFileIds([]);
      }
  };

  const navigateForward = () => {
      if (historyIndex < history.length - 1) {
          const newIndex = historyIndex + 1;
          setHistoryIndex(newIndex);
          setCurrentFolderId(history[newIndex]);
          setSelectedFileIds([]);
      }
  };

  const navigateUp = () => {
      if (!currentFolderId) return;
      const curr = allFiles.find(f => f.id === currentFolderId);
      navigateTo(curr?.parentId || null);
  };

  // Sorting
  const getSortedFiles = () => {
      const files = allFiles.filter(f => (f.parentId === currentFolderId || (!f.parentId && !currentFolderId)));
      return files.sort((a, b) => {
          let valA, valB;
          
          // Always keep folders on top
          if (a.type === 'folder' && b.type !== 'folder') return -1;
          if (a.type !== 'folder' && b.type === 'folder') return 1;

          switch(sort.field) {
              case 'NAME': valA = a.name.toLowerCase(); valB = b.name.toLowerCase(); break;
              case 'SIZE': valA = a.size || 0; valB = b.size || 0; break;
              case 'DATE': valA = a.uploadDate; valB = b.uploadDate; break;
              case 'TYPE': valA = a.type; valB = b.type; break;
              default: valA = a.name; valB = b.name;
          }
          
          if (valA < valB) return sort.asc ? -1 : 1;
          if (valA > valB) return sort.asc ? 1 : -1;
          return 0;
      });
  };

  const currentFiles = getSortedFiles();
  const totalStorage = 500 * 1024 * 1024; // 500 MB
  const usedStorage = user.storageUsed || 0;
  const usagePercent = Math.min(100, (usedStorage / totalStorage) * 100);

  const formatSize = (bytes: number) => {
      if (bytes < 1024) return bytes + ' B';
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
      return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const getFileIcon = (file: UserFile) => {
      if (file.type === 'folder') return ICONS.FOLDER;
      if (file.type.startsWith('image/')) return ICONS.FILE_IMAGE;
      if (file.type.startsWith('video/')) return ICONS.FILE_VIDEO;
      if (file.type.startsWith('audio/')) return ICONS.FILE_AUDIO;
      if (file.type.includes('text') || file.type.includes('json') || file.type.includes('javascript')) return ICONS.FILE_TEXT;
      // Archive types
      if (file.type.includes('zip') || file.type.includes('compressed') || file.type.includes('tar') || file.type.includes('rar')) return ICONS.FILE_ARCHIVE;
      
      return ICONS.FILE_GENERIC;
  };

  // Actions
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (user.storageUsed + file.size > totalStorage) {
          alert(t('cloud.full', language));
          return;
      }
      // Simulation
      setUploadingFile({ name: file.name, size: file.size, progress: 0, speed: 1024*1024 });
      let p = 0;
      const interval = setInterval(async () => {
          p += 10;
          if (p >= 100) {
              clearInterval(interval);
              try { await dbService.uploadDocument(user.id, file, currentFolderId); } 
              catch (err: any) { alert(err.message); } 
              finally { setUploadingFile(null); if(fileInputRef.current) fileInputRef.current.value = ''; }
          } else { setUploadingFile(prev => prev ? ({...prev, progress: p}) : null); }
      }, 100);
  };

  const handleDelete = () => {
      if (selectedFileIds.length === 0) return;
      if(confirm(`Delete ${selectedFileIds.length} items?`)) {
          dbService.deleteDocument(user.id, selectedFileIds);
          setSelectedFileIds([]);
          setContextMenu(null);
      }
  };

  const handleOpen = (fileId: string) => {
      const file = allFiles.find(f => f.id === fileId);
      if (!file) return;
      if (file.type === 'folder') {
          navigateTo(file.id);
      } else {
          dbService.getFile(user.id, file.id).then(f => {
              if (f && onOpenWithApp) {
                  // Default Open behavior
                  if (f.type.startsWith('image/')) onOpenWithApp(f, 'IMAGEVIEWER');
                  else if (f.type.startsWith('audio/')) onOpenWithApp(f, 'MP3');
                  else if (f.type.startsWith('video/')) onOpenWithApp(f, 'VIDEO');
                  else onOpenWithApp(f);
              }
          });
      }
      setContextMenu(null);
  };

  const handleEdit = (fileId: string) => {
      const file = allFiles.find(f => f.id === fileId);
      if(!file) return;
      dbService.getFile(user.id, file.id).then(f => {
          if (f && onOpenWithApp) {
              if (f.type.startsWith('image/')) onOpenWithApp(f, 'PAINT');
              else if (f.type.includes('text')) onOpenWithApp(f, 'NOTEPAD');
          }
      });
      setContextMenu(null);
  }

  const handleMove = () => {
      if (selectedFileIds.length === 0) return;
      // Prevent moving folder into itself
      if (moveTargetId && selectedFileIds.includes(moveTargetId)) {
          alert("Cannot move folder into itself.");
          return;
      }
      dbService.moveDocument(user.id, selectedFileIds, moveTargetId);
      setShowMove(false);
      setSelectedFileIds([]);
  }

  const buildTreeData = () => {
      const buildNode = (parentId: string | null): any[] => {
          return allFiles
            .filter(f => f.type === 'folder' && (f.parentId === parentId || (!f.parentId && !parentId)))
            .map(f => ({
                id: f.id,
                label: f.name,
                icon: <img src={ICONS.FOLDER} className="w-4 h-4"/>,
                children: buildNode(f.id)
            }));
      };
      return [{
          id: 'root',
          label: 'NetDrive (Root)',
          icon: <img src={ICONS.DISK_DRIVE} className="w-4 h-4"/>,
          children: buildNode(null)
      }];
  };

  const getCurrentPathText = () => {
      if (!currentFolderId) return "NetDrive (Root)";
      let curr = allFiles.find(f => f.id === currentFolderId);
      let path = curr ? curr.name : "";
      while(curr && curr.parentId) {
          curr = allFiles.find(f => f.id === curr!.parentId);
          if (curr) path = curr.name + " \\ " + path;
      }
      return "NetDrive \\ " + path;
  }

  const handleSort = (field: SortField) => {
      if (sort.field === field) setSort({ field, asc: !sort.asc });
      else setSort({ field, asc: true });
  }

  const handleContextMenu = (e: React.MouseEvent, fileId: string | null) => {
      e.preventDefault();
      e.stopPropagation();
      if (fileId) {
          if(!selectedFileIds.includes(fileId)) {
              setSelectedFileIds([fileId]);
          }
      } else {
          setSelectedFileIds([]);
      }
      
      setContextMenu({ x: e.clientX, y: e.clientY, fileId });
  }

  const handleItemClick = (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      if (e.ctrlKey) {
          if (selectedFileIds.includes(id)) {
              setSelectedFileIds(prev => prev.filter(fid => fid !== id));
          } else {
              setSelectedFileIds(prev => [...prev, id]);
          }
      } else {
          setSelectedFileIds([id]);
      }
  }

  return (
      <WinWindow
        title={t('cloud.title', language)}
        width="700px"
        height="500px"
        onClose={onClose}
        onMinimize={onMinimize}
        onMaximize={onMaximize}
        isMaximized={isMaximized}
        theme={theme}
        isActive={isActive}
        onMouseDown={onMouseDown}
        style={style}
        initialX={initialX}
        initialY={initialY}
        icon={<img src={ICONS.NETWORK} className="w-4 h-4"/>}
      >
        <div className="flex flex-col h-full bg-[#D4D0C8]" style={{ backgroundColor: theme.buttonBg }} onContextMenu={(e) => handleContextMenu(e, null)}>
            
            {/* Menu Bar */}
            <div className="flex gap-2 px-1 text-sm bg-[#D4D0C8] border-b border-gray-400 select-none relative" style={{backgroundColor: theme.buttonBg}}>
                <span className="cursor-pointer px-2 hover:bg-[#0A246A] hover:text-white" onClick={(e) => {e.stopPropagation(); setTopMenuOpen('FILE')}}>File</span>
                <span className="cursor-pointer px-2 hover:bg-[#0A246A] hover:text-white" onClick={(e) => {e.stopPropagation(); setTopMenuOpen('EDIT')}}>Edit</span>
                <span className="cursor-pointer px-2 hover:bg-[#0A246A] hover:text-white" onClick={(e) => {e.stopPropagation(); setTopMenuOpen('VIEW')}}>View</span>
                <span className="cursor-pointer px-2 hover:bg-[#0A246A] hover:text-white">Help</span>
                
                {/* Mock Dropdowns */}
                {topMenuOpen === 'FILE' && (
                    <WinMenu 
                        position={{x: 5, y: 20}} onClose={() => setTopMenuOpen(null)} 
                        items={[
                            { label: "New Folder", onClick: () => setShowNewFolder(true) },
                            { label: "Upload...", onClick: () => fileInputRef.current?.click() },
                            { separator: true, label: '', onClick: ()=>{} },
                            { label: "Close", onClick: onClose }
                        ]}
                    />
                )}
                {topMenuOpen === 'EDIT' && (
                    <WinMenu 
                        position={{x: 40, y: 20}} onClose={() => setTopMenuOpen(null)} 
                        items={[
                            { label: "Delete", onClick: handleDelete, disabled: selectedFileIds.length === 0 },
                            { label: "Select All", onClick: () => setSelectedFileIds(currentFiles.map(f => f.id)) },
                            { label: "Move to...", onClick: () => { setMoveTargetId(null); setShowMove(true); }, disabled: selectedFileIds.length === 0 }
                        ]}
                    />
                )}
                {topMenuOpen === 'VIEW' && (
                    <WinMenu 
                        position={{x: 75, y: 20}} onClose={() => setTopMenuOpen(null)} 
                        items={[
                            { label: "Large Icons", onClick: () => setViewMode('ICON') },
                            { label: "List", onClick: () => setViewMode('LIST') },
                            { label: "Details", onClick: () => setViewMode('DETAILS') }
                        ]}
                    />
                )}
            </div>

            {/* Standard Toolbar */}
            <div className="flex items-center p-1 gap-2 border-b border-[#808080]">
                <div className="flex gap-0">
                    <WinButton theme={theme} className="px-1 w-8" disabled={historyIndex === 0} onClick={navigateBack} title="Back">⬅</WinButton>
                    <WinButton theme={theme} className="px-1 w-8" disabled={historyIndex === history.length - 1} onClick={navigateForward} title="Forward">➡</WinButton>
                    <WinButton theme={theme} className="px-1 w-8" disabled={!currentFolderId} onClick={navigateUp} title="Up">⬆</WinButton>
                </div>
                <div className="w-[1px] h-6 bg-gray-400 border-r border-white mx-1"></div>
                <WinButton theme={theme} className="flex gap-1 items-center px-1" onClick={() => handleDelete()} disabled={selectedFileIds.length === 0}>
                    <img src={ICONS.DELETE} className="w-4 h-4" />
                    <span>Delete</span>
                </WinButton>
                <div className="w-[1px] h-6 bg-gray-400 border-r border-white mx-1"></div>
                <WinButton theme={theme} className={`px-1 ${viewMode === 'ICON' ? 'bg-gray-200 border-inset' : ''}`} onClick={() => setViewMode('ICON')} title="Icons">
                    <div className="w-4 h-4 border border-gray-600 bg-white grid grid-cols-2 gap-[1px] p-[1px]"><div className="bg-black"></div><div className="bg-black"></div><div className="bg-black"></div><div className="bg-black"></div></div>
                </WinButton>
                <WinButton theme={theme} className={`px-1 ${viewMode === 'LIST' ? 'bg-gray-200 border-inset' : ''}`} onClick={() => setViewMode('LIST')} title="List">
                    <div className="w-4 h-4 border border-gray-600 bg-white flex flex-col gap-[2px] p-[1px]"><div className="h-[2px] bg-black w-full"></div><div className="h-[2px] bg-black w-full"></div><div className="h-[2px] bg-black w-full"></div></div>
                </WinButton>
            </div>

            {/* Address Bar */}
            <div className="flex gap-2 items-center px-2 py-1">
                <span className="text-xs">Address:</span>
                <div className={`flex-1 bg-white border border-gray-500 p-[2px] text-xs flex items-center gap-1 ${BORDER_INSET}`}>
                    <img src={ICONS.FOLDER_OPEN} className="w-3 h-3"/>
                    <span>{getCurrentPathText()}</span>
                </div>
            </div>

            {/* Main Area (Split View) */}
            <div className="flex-1 flex overflow-hidden border-t border-gray-600">
                {/* Left Sidebar (Tree) */}
                <div className="w-[180px] bg-white h-full border-r border-gray-400 flex flex-col overflow-y-auto">
                    <WinTreeView 
                        data={buildTreeData()} 
                        selectedId={currentFolderId || 'root'} 
                        onSelect={(id) => navigateTo(id === 'root' ? null : id)} 
                        onContextMenu={(e, id) => handleContextMenu(e, id === 'root' ? null : id)}
                        theme={theme}
                        className="border-none"
                    />
                </div>

                {/* Right Content */}
                <div 
                    className="flex-1 bg-white h-full overflow-y-auto relative flex flex-col" 
                    style={{backgroundColor: theme.contentBg, color: theme.contentText}}
                    onClick={() => { setSelectedFileIds([]); setContextMenu(null); setTopMenuOpen(null); }}
                    onContextMenu={(e) => handleContextMenu(e, null)}
                >
                    {currentFiles.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-full text-gray-400 select-none">
                            <img src={ICONS.FOLDER_OPEN} className="w-16 h-16 opacity-50 mb-2 grayscale"/>
                            <div>This folder is empty.</div>
                        </div>
                    )}

                    {/* View Modes */}
                    {viewMode === 'ICON' && (
                        <div className="flex flex-wrap content-start p-2 gap-4">
                            {currentFiles.map(f => (
                                <div 
                                    key={f.id}
                                    className={`w-20 flex flex-col items-center p-1 gap-1 cursor-pointer border group
                                    ${selectedFileIds.includes(f.id) ? 'bg-[#0A246A] text-white border-dotted border-white' : 'border-transparent hover:bg-gray-100 hover:border-gray-300'}`}
                                    onClick={(e) => handleItemClick(e, f.id)}
                                    onDoubleClick={() => handleOpen(f.id)}
                                    onContextMenu={(e) => handleContextMenu(e, f.id)}
                                >
                                    <img src={getFileIcon(f)} className="w-8 h-8 pointer-events-none"/>
                                    <span className="text-xs text-center leading-tight break-words w-full line-clamp-2">{f.name}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    {viewMode === 'LIST' && (
                        <div className="flex flex-col flex-wrap h-full content-start p-2 gap-1">
                             {currentFiles.map(f => (
                                <div 
                                    key={f.id}
                                    className={`flex items-center gap-2 w-[200px] p-[2px] cursor-pointer border
                                    ${selectedFileIds.includes(f.id) ? 'bg-[#0A246A] text-white border-dotted border-white' : 'border-transparent hover:bg-gray-100'}`}
                                    onClick={(e) => handleItemClick(e, f.id)}
                                    onDoubleClick={() => handleOpen(f.id)}
                                    onContextMenu={(e) => handleContextMenu(e, f.id)}
                                >
                                    <img src={getFileIcon(f)} className="w-4 h-4 pointer-events-none"/>
                                    <span className="text-xs truncate">{f.name}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    {viewMode === 'DETAILS' && (
                        <div className="w-full">
                            <div className="flex text-xs border-b border-gray-300 bg-gray-100 select-none">
                                <div className="flex-1 p-1 border-r border-gray-300 cursor-pointer hover:bg-gray-200" onClick={() => handleSort('NAME')}>Name</div>
                                <div className="w-20 p-1 border-r border-gray-300 cursor-pointer hover:bg-gray-200 text-right" onClick={() => handleSort('SIZE')}>Size</div>
                                <div className="w-32 p-1 border-r border-gray-300 cursor-pointer hover:bg-gray-200" onClick={() => handleSort('TYPE')}>Type</div>
                                <div className="w-32 p-1 cursor-pointer hover:bg-gray-200" onClick={() => handleSort('DATE')}>Modified</div>
                            </div>
                            {currentFiles.map(f => (
                                <div 
                                    key={f.id}
                                    className={`flex text-xs cursor-pointer ${selectedFileIds.includes(f.id) ? 'bg-[#0A246A] text-white' : 'hover:bg-gray-100'}`}
                                    onClick={(e) => handleItemClick(e, f.id)}
                                    onDoubleClick={() => handleOpen(f.id)}
                                    onContextMenu={(e) => handleContextMenu(e, f.id)}
                                >
                                    <div className="flex-1 p-[2px] flex items-center gap-2 pl-1 truncate">
                                        <img src={getFileIcon(f)} className="w-3 h-3"/>
                                        {f.name}
                                    </div>
                                    <div className="w-20 p-[2px] text-right">{f.type === 'folder' ? '' : formatSize(f.size)}</div>
                                    <div className="w-32 p-[2px] truncate">{f.type === 'folder' ? 'File Folder' : f.type}</div>
                                    <div className="w-32 p-[2px]">{new Date(f.uploadDate).toLocaleDateString()}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Status Bar with Quota */}
            <div className="flex justify-between items-center text-xs px-2 py-1 border-t border-gray-400 bg-[#D4D0C8]">
                <span>{selectedFileIds.length > 0 ? `${selectedFileIds.length} item(s) selected` : `${currentFiles.length} object(s)`}</span>
                <div className="flex gap-4 items-center">
                    {/* Storage Quota Bar */}
                    <div className="flex items-center gap-1" title="Cloud Storage Quota">
                        <span className="hidden md:inline">Storage:</span>
                        <div className="w-24 h-4 border border-gray-500 bg-white relative">
                            <div 
                                className={`h-full ${usagePercent > 90 ? 'bg-red-600' : 'bg-blue-800'}`} 
                                style={{ width: `${usagePercent}%` }}
                            ></div>
                            <span className="absolute inset-0 flex items-center justify-center text-[9px] mix-blend-difference text-white select-none whitespace-nowrap">
                                {formatSize(usedStorage)} / {formatSize(totalStorage)}
                            </span>
                        </div>
                    </div>

                    <div className="flex gap-2 border-l border-gray-500 pl-2">
                        <span className="cursor-pointer underline text-blue-800" onClick={() => fileInputRef.current?.click()}>Upload</span>
                        <span className="cursor-pointer underline text-blue-800" onClick={() => setShowNewFolder(true)}>New Folder</span>
                    </div>
                </div>
            </div>
        </div>

        <input type="file" ref={fileInputRef} className="hidden" onChange={handleUpload} />

        {/* Upload Progress */}
        {uploadingFile && (
            <div className="absolute bottom-10 right-10 w-64 bg-[#D4D0C8] border-2 border-white shadow-xl p-2 z-50 flex flex-col gap-1">
                <div className="text-xs font-bold mb-1">Copying...</div>
                <div className="text-xs">{uploadingFile.name}</div>
                <div className="h-4 border border-gray-600 bg-white relative">
                    <div className="h-full bg-blue-800" style={{ width: `${uploadingFile.progress}%` }}></div>
                </div>
            </div>
        )}

        {/* Dialogs */}
        {showNewFolder && (
            <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/20">
                <WinWindow title="New Folder" width="250px" theme={theme} onClose={() => setShowNewFolder(false)}>
                    <div className="p-4 flex flex-col gap-2">
                        <label className="text-xs">Name:</label>
                        <WinInput theme={theme} value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} autoFocus />
                        <div className="flex justify-end gap-2 mt-2">
                            <WinButton theme={theme} onClick={() => setShowNewFolder(false)}>Cancel</WinButton>
                            <WinButton theme={theme} onClick={() => { if(newFolderName.trim()) { dbService.createFolder(user.id, newFolderName, currentFolderId); setShowNewFolder(false); setNewFolderName(''); } }} className="font-bold">OK</WinButton>
                        </div>
                    </div>
                </WinWindow>
            </div>
        )}

        {showRename && (
            <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/20">
                <WinWindow title="Rename" width="250px" theme={theme} onClose={() => setShowRename(false)}>
                    <div className="p-4 flex flex-col gap-2">
                        <label className="text-xs">New Name:</label>
                        <WinInput theme={theme} value={renameValue} onChange={(e) => setRenameValue(e.target.value)} autoFocus />
                        <div className="flex justify-end gap-2 mt-2">
                            <WinButton theme={theme} onClick={() => setShowRename(false)}>Cancel</WinButton>
                            <WinButton theme={theme} onClick={() => { if(renameValue.trim()) { dbService.renameDocument(user.id, selectedFileIds[0], renameValue); setShowRename(false); } }} className="font-bold">OK</WinButton>
                        </div>
                    </div>
                </WinWindow>
            </div>
        )}

        {showMove && (
            <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/20">
                <WinWindow title="Move items" width="300px" height="300px" theme={theme} onClose={() => setShowMove(false)}>
                    <div className="flex flex-col h-full p-2">
                        <div className="text-xs mb-2">Select the destination folder:</div>
                        <div className="flex-1 bg-white border border-gray-500 overflow-y-auto p-1">
                            <WinTreeView 
                                data={buildTreeData()} 
                                selectedId={moveTargetId || 'root'} 
                                onSelect={(id) => setMoveTargetId(id === 'root' ? null : id)} 
                                theme={theme}
                                className="border-none"
                            />
                        </div>
                        <div className="flex justify-end gap-2 mt-2">
                            <WinButton theme={theme} onClick={() => setShowMove(false)}>Cancel</WinButton>
                            <WinButton theme={theme} onClick={handleMove} className="font-bold">Move</WinButton>
                        </div>
                    </div>
                </WinWindow>
            </div>
        )}

        {contextMenu && (
            <WinMenu 
                position={{x: contextMenu.x, y: contextMenu.y}}
                onClose={() => setContextMenu(null)}
                items={contextMenu.fileId ? [
                    { label: 'Open', onClick: () => handleOpen(contextMenu.fileId!), icon: '📂' },
                    { label: 'Edit', onClick: () => handleEdit(contextMenu.fileId!), icon: '✏️', disabled: !allFiles.find(f=>f.id===contextMenu.fileId)?.type.match(/image|text/) },
                    { label: 'Rename', onClick: () => { setRenameValue(allFiles.find(f => f.id === contextMenu.fileId)?.name || ''); setShowRename(true); } },
                    { label: 'Move to...', onClick: () => { setMoveTargetId(null); setShowMove(true); } },
                    { separator: true, label: '', onClick: ()=>{} },
                    { label: 'Delete', onClick: handleDelete },
                    { separator: true, label: '', onClick: ()=>{} },
                    { label: 'Properties', onClick: () => alert("Properties not implemented yet.") }
                ] : [
                    { label: 'Refresh', onClick: () => {} },
                    { separator: true, label: '', onClick: ()=>{} },
                    { label: 'New Folder', onClick: () => setShowNewFolder(true) },
                    { label: 'Upload File...', onClick: () => fileInputRef.current?.click() }
                ]}
            />
        )}
      </WinWindow>
  );
};

export default DocumentsWindow;