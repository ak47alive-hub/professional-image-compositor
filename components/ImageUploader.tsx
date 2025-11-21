import React, { useRef, useState, useEffect, useCallback } from 'react';

interface ImageUploaderProps {
  label: string;
  onImageSelect: (file: File, dataUrl: string) => void;
  previewUrl: string | null;
  heightClass?: string;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({ 
  label, 
  onImageSelect, 
  previewUrl,
  heightClass = "h-48" 
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isHovering, setIsHovering] = useState(false);

  const handleFile = useCallback((file: File) => {
    // Basic validation
    if (!file.type.startsWith('image/')) {
      console.warn("Paste/Drop ignored: File is not an image.", file.type);
      return;
    }
    
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        onImageSelect(file, e.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  }, [onImageSelect]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  // Global Paste Handler gated by Hover state
  // This is more reliable than relying on div focus, which browsers often block on hover
  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      if (!isHovering) return;

      // 1. Check for Files (e.g., copied from File Explorer)
      if (e.clipboardData?.files && e.clipboardData.files.length > 0) {
        const file = e.clipboardData.files[0];
        if (file.type.startsWith('image/')) {
          e.preventDefault();
          handleFile(file);
          return;
        }
      }

      // 2. Check for Items (e.g., copied pixels from Photoshop/Browser)
      if (e.clipboardData?.items) {
        const items = e.clipboardData.items;
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.indexOf('image') !== -1) {
            const file = items[i].getAsFile();
            if (file) {
              e.preventDefault();
              handleFile(file);
              return;
            }
          }
        }
      }
    };

    if (isHovering) {
      document.addEventListener('paste', handleGlobalPaste);
    }

    return () => {
      document.removeEventListener('paste', handleGlobalPaste);
    };
  }, [isHovering, handleFile]);

  const handleClick = () => {
    inputRef.current?.click();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      inputRef.current?.click();
    }
  };

  return (
    <div className="w-full group">
      <label className="block text-sm font-medium text-slate-700 mb-2 group-focus-within:text-blue-600 transition-colors">
        {label}
      </label>
      
      <div
        ref={containerRef}
        tabIndex={0}
        className={`relative w-full ${heightClass} border-2 border-dashed rounded-lg transition-all cursor-pointer overflow-hidden outline-none
          ${(isDragging || isHovering)
            ? 'border-blue-500 bg-blue-50 shadow-inner ring-2 ring-blue-200' 
            : 'border-slate-300 hover:border-blue-400 hover:bg-slate-50 bg-white'}`}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      >
        {previewUrl ? (
          <div className="relative w-full h-full">
            <img 
              src={previewUrl} 
              alt="Preview" 
              className="w-full h-full object-contain p-2" 
            />
            {/* Hover/Focus Overlay */}
            <div className={`absolute inset-0 bg-black transition-opacity flex items-center justify-center pointer-events-none ${isHovering ? 'bg-opacity-10' : 'bg-opacity-0'}`}>
               {isHovering && (
                 <span className="bg-blue-600 text-white px-3 py-1 rounded-full text-xs font-bold shadow-lg animate-pulse">
                   Ctrl+V to Paste
                 </span>
               )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 pointer-events-none select-none p-4 text-center">
            <svg className={`w-10 h-10 mb-3 transition-colors ${isHovering ? 'text-blue-500' : 'text-slate-300'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-sm font-medium text-slate-500">
              {isHovering ? (
                <span className="text-blue-600 font-bold">Ready to Paste (Ctrl+V)</span>
              ) : (
                <span>Click or Drop Image</span>
              )}
            </span>
          </div>
        )}
        
        <input 
          ref={inputRef}
          type="file" 
          accept="image/*" 
          className="hidden" 
          onChange={handleChange}
        />
      </div>
    </div>
  );
};

export default ImageUploader;