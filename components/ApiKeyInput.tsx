import React, { useState, useEffect } from 'react';

interface ApiKeyInputProps {
  onKeySet: (key: string) => void;
}

const ApiKeyInput: React.FC<ApiKeyInputProps> = ({ onKeySet }) => {
  const [inputKey, setInputKey] = useState('');
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [showInput, setShowInput] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('gemini_api_key');
    if (stored) {
      setSavedKey(stored);
      onKeySet(stored);
    } else {
      setShowInput(true);
    }
  }, [onKeySet]);

  const handleSave = () => {
    if (inputKey.trim().length > 10) {
      localStorage.setItem('gemini_api_key', inputKey.trim());
      setSavedKey(inputKey.trim());
      onKeySet(inputKey.trim());
      setShowInput(false);
    } else {
      alert("Please enter a valid API key.");
    }
  };

  const handleClear = () => {
    localStorage.removeItem('gemini_api_key');
    setSavedKey(null);
    onKeySet('');
    setShowInput(true);
  };

  if (!showInput && savedKey) {
    return (
      <div className="flex items-center justify-end text-xs text-slate-400 gap-2">
        <span className="flex items-center gap-1">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
          API Key Active
        </span>
        <button 
          onClick={handleClear} 
          className="underline hover:text-red-400"
        >
          Change Key
        </button>
      </div>
    );
  }

  return (
    <div className="bg-slate-800 p-4 rounded-lg border border-slate-700 mb-6 shadow-xl">
      <div className="flex flex-col md:flex-row md:items-end gap-4">
        <div className="flex-1">
          <label className="block text-sm font-medium text-slate-300 mb-1">
            Enter your Gemini API Key
          </label>
          <input
            type="password"
            value={inputKey}
            onChange={(e) => setInputKey(e.target.value)}
            placeholder="AIzaSy..."
            className="w-full bg-slate-900 text-white border border-slate-600 rounded px-3 py-2 focus:outline-none focus:border-blue-500"
          />
          <p className="text-xs text-slate-500 mt-1">
            Key is stored locally in your browser. Get one at <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="text-blue-400 underline">Google AI Studio</a>.
          </p>
        </div>
        <button
          onClick={handleSave}
          className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 px-6 rounded transition-colors"
        >
          Save Key
        </button>
      </div>
    </div>
  );
};

export default ApiKeyInput;