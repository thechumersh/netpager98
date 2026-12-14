import React, { useState, useEffect } from 'react';
import { WinWindow, WinButton, WinMenu } from '../components/Win9xControls';
import { Theme, User, UserFile } from '../types';
import { dbService } from '../services/mockDb';
import { ICONS } from '../utils/icons';

interface NotepadProps {
  onClose: () => void;
  theme: Theme;
  isActive: boolean;
  onMouseDown: () => void;
  style?: React.CSSProperties;
  currentUser?: User;
  initialFile?: UserFile;
}

const Notepad: React.FC<NotepadProps> = ({ onClose, theme, isActive, onMouseDown, style, currentUser, initialFile }) => {
  const [text, setText] = useState('');
  const [filename, setFilename] = useState('Note.txt');
  const [fileMenuOpen, setFileMenuOpen] = useState(false);

  useEffect(() => {
      if (initialFile) {
          // If initial file is text/json, decode base64
          if (initialFile.type.includes('text') || initialFile.type.includes('json')) {
              // Standard base64 decode. NOTE: dataUrl format is "data:text/plain;base64,..."
              const parts = initialFile.data.split(',');
              const base64 = parts.length > 1 ? parts[1] : parts[0];
              try {
                  const decoded = atob(base64);
                  setText(decoded);
                  setFilename(initialFile.name);
              } catch (e) {
                  setText("Error decoding file.");
              }
          } else {
              setText("[Binary File Content not displayed]");
              setFilename(initialFile.name);
          }
      }
  }, [initialFile]);

  const handleDownload = () => {
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveToCloud = async () => {
      if (!currentUser) return;
      const name = prompt("Save as filename:", filename);
      if (name) {
          // Check for existence
          const exists = currentUser.storedFiles?.find(f => f.name === name);
          if (exists) {
              if(!confirm(`File '${name}' already exists. Overwrite?`)) {
                  return;
              }
          }

          try {
              setFilename(name);
              // Ensure we save as plain text
              await dbService.saveDocument(currentUser.id, name, text, 'text/plain');
              alert("Saved to NetDrive!");
          } catch (e: any) {
              alert("Error saving: " + e.message);
          }
      }
  };

  return (
    <>
    <WinWindow 
      title={`Notepad - ${filename}`} 
      width="400px" 
      height="300px" 
      onClose={onClose} 
      theme={theme}
      isActive={isActive}
      onMouseDown={onMouseDown}
      style={style}
      icon={<img src={ICONS.APP_NOTEPAD} className="w-4 h-4" alt="icon"/>}
    >
      <div className="flex flex-col h-full">
        {/* Menu Bar */}
        <div className="flex gap-3 px-2 py-1 bg-[#c0c0c0] text-sm border-b border-gray-400 select-none items-center relative" style={{backgroundColor: theme.buttonBg, color: theme.buttonText}}>
            <span className="cursor-pointer hover:bg-[#000080] hover:text-white px-1" onClick={(e) => { e.stopPropagation(); setFileMenuOpen(!fileMenuOpen); }}>File</span>
            <span className="cursor-pointer hover:bg-[#000080] hover:text-white px-1">Edit</span>
            <span className="cursor-pointer hover:bg-[#000080] hover:text-white px-1">Search</span>
            <span className="cursor-pointer hover:bg-[#000080] hover:text-white px-1">Help</span>
        </div>
        <textarea 
            className="flex-1 resize-none outline-none border-none p-1 font-mono text-sm"
            style={{backgroundColor: theme.contentBg, color: theme.contentText}}
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus
        />
      </div>
    </WinWindow>
    
    {fileMenuOpen && (
        <WinMenu 
            position={{ x: ((style as any)?.x || 0) + 10, y: ((style as any)?.y || 0) + 50 }} 
            onClose={() => setFileMenuOpen(false)}
            items={[
                { label: 'Save (Download)', onClick: handleDownload },
                { label: 'Save to NetDrive...', onClick: handleSaveToCloud, disabled: !currentUser },
                { label: 'Exit', onClick: onClose, separator: true }
            ]}
            style={{ position: 'absolute', top: '55px', left: '5px' }}
        />
    )}
    </>
  );
};

export default Notepad;