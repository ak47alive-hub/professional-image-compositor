import React, { useState, useCallback, useRef } from 'react';
import ImageUploader from './components/ImageUploader';
import MaskPainter from './components/MaskPainter';
import ApiKeyInput from './components/ApiKeyInput';
import { compositeImages } from './services/compositor';

const App: React.FC = () => {
  // State
  const [apiKey, setApiKey] = useState<string>('');
  
  const [baseFile, setBaseFile] = useState<File | null>(null);
  const [baseImageUrl, setBaseImageUrl] = useState<string | null>(null);
  
  const [productFile, setProductFile] = useState<File | null>(null);
  const [productImageUrl, setProductImageUrl] = useState<string | null>(null);
  
  const [maskDataUrl, setMaskDataUrl] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<string>('');
  
  const [compositeUrl, setCompositeUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Result section ref for auto-scrolling
  const resultRef = useRef<HTMLDivElement>(null);

  // Handlers
  const handleBaseImageSelect = useCallback((file: File, dataUrl: string) => {
    setBaseFile(file);
    setBaseImageUrl(dataUrl);
    // Reset downstream state
    setMaskDataUrl(null);
    setCompositeUrl(null);
    setError(null);
  }, []);

  const handleProductImageSelect = useCallback((file: File, dataUrl: string) => {
    setProductFile(file);
    setProductImageUrl(dataUrl);
    setError(null);
  }, []);

  const handleComposite = async () => {
    if (!baseImageUrl || !productImageUrl) return;
    if (!apiKey) {
      setError("Please enter your Google Gemini API Key at the top of the page to continue.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsLoading(true);
    setError(null);
    setCompositeUrl(null);

    try {
      const result = await compositeImages(
        apiKey,
        baseImageUrl,
        productImageUrl,
        maskDataUrl,
        prompt
      );
      setCompositeUrl(result);
      
      // Scroll to result after a short delay to allow render
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);

    } catch (err: any) {
      setError(err.message || "An unknown error occurred during compositing.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-slate-900 text-white shadow-md border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <span className="text-red-500 text-2xl">✦</span>
              Professional Image Compositor
            </h1>
            <p className="text-sm text-slate-400 mt-1 hidden md:block">
              1) Draw mask on Base → 2) Add Product → 3) AI Composite
            </p>
          </div>
          <div className="ml-4">
            <ApiKeyInput onKeySet={setApiKey} />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-12">
        
        {/* API Key Prompt (if missing) */}
        {!apiKey && (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-yellow-700">
                  You need a Google Gemini API Key to use this tool. It's free to get!
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Section 1: Base Image & Mask */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-slate-800 border-l-4 border-red-500 pl-3">
              Step 1: Base Image & Mask
            </h2>
            {baseImageUrl && (
               <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded-full font-medium">
                 Image Loaded
               </span>
            )}
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="md:col-span-1">
               <ImageUploader 
                 label="Upload Base Scene" 
                 onImageSelect={handleBaseImageSelect}
                 previewUrl={baseImageUrl}
                 heightClass="h-32 md:h-full"
               />
            </div>
            <div className="md:col-span-3">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Draw Mask (Red Area = Where product goes)
              </label>
              <MaskPainter 
                baseUrl={baseImageUrl} 
                onMaskChange={setMaskDataUrl} 
              />
            </div>
          </div>
        </section>

        {/* Section 2: Product & Prompt */}
        <section className="space-y-6 bg-white p-6 rounded-xl shadow-sm border border-slate-200">
           <h2 className="text-2xl font-bold text-slate-800 border-l-4 border-blue-500 pl-3">
              Step 2: Product & Details
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="md:col-span-1">
                <ImageUploader 
                  label="Upload Product Image"
                  onImageSelect={handleProductImageSelect}
                  previewUrl={productImageUrl}
                />
              </div>
              
              <div className="md:col-span-2 flex flex-col">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Instructions (Optional)
                </label>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g. Place the product on the table, matching the warm lighting coming from the left window."
                  className="flex-1 w-full p-4 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none text-slate-900 bg-slate-50 placeholder:text-slate-500"
                />
                <p className="text-xs text-slate-500 mt-2">
                  Be specific about lighting, perspective, and blending style.
                </p>
              </div>
            </div>
        </section>

        {/* Section 3: Action */}
        <section className="flex flex-col items-center justify-center pt-4">
          <button
            onClick={handleComposite}
            disabled={!baseFile || !productFile || isLoading}
            className={`
              relative px-12 py-4 rounded-full text-lg font-bold shadow-lg transition-all transform hover:-translate-y-1
              ${(!baseFile || !productFile) 
                ? 'bg-slate-300 text-slate-500 cursor-not-allowed' 
                : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:shadow-xl hover:from-blue-500 hover:to-indigo-500'}
            `}
          >
            {isLoading ? (
              <span className="flex items-center gap-3">
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Compositing...
              </span>
            ) : (
              "Composite Image"
            )}
          </button>
          
          {error && (
             <div className="mt-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg max-w-2xl text-center">
               <strong>Error:</strong> {error}
             </div>
          )}
        </section>

        {/* Section 4: Result */}
        <section ref={resultRef} className="space-y-4">
           <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-slate-800 border-l-4 border-purple-500 pl-3">
              Result
            </h2>
            {compositeUrl && (
              <a 
                href={compositeUrl} 
                download="composite_result.png"
                className="inline-flex items-center px-4 py-2 bg-slate-800 text-white text-sm font-medium rounded-lg hover:bg-slate-700 transition-colors"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Download PNG
              </a>
            )}
          </div>

          <div className="w-full min-h-[400px] max-h-[70vh] overflow-auto bg-slate-900 rounded-xl border border-slate-800 flex items-center justify-center shadow-inner relative">
             {compositeUrl ? (
               <img 
                 src={compositeUrl} 
                 alt="Composite Result" 
                 className="block mx-auto shadow-2xl max-w-none"
               />
             ) : (
               <div className="text-center text-slate-500 p-8">
                 {isLoading ? (
                   <div className="flex flex-col items-center gap-4">
                     <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                     <p className="text-slate-300 animate-pulse">Generating high-quality composite...</p>
                   </div>
                 ) : (
                   <div className="flex flex-col items-center">
                     <svg className="w-16 h-16 mb-4 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                     </svg>
                     <p>Your composite result will appear here.</p>
                   </div>
                 )}
               </div>
             )}
          </div>
        </section>

      </main>
    </div>
  );
};

export default App;