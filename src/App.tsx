import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Camera, 
  Sparkles, 
  Paintbrush, 
  Video, 
  HelpCircle, 
  RefreshCw, 
  Download, 
  Share2, 
  X, 
  AlertCircle,
  Play
} from "lucide-react";
import { ManualOverlay } from "./components/ManualOverlay";
import { Point, Particle, AppMode } from "./types";
import { spawnSparkles, updateAndDrawParticles, CANVA_PARTICLE_COLORS } from "./components/ParticleEffect";

export default function App() {
  const [currentMode, setCurrentMode] = useState<AppMode>("hand");
  const [isManualOpen, setIsManualOpen] = useState(true); // open by default on first load
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraInitializing, setCameraInitializing] = useState(false);
  
  // MediaPipe library load state
  const [isMediaPipeLoaded, setIsMediaPipeLoaded] = useState(false);
  const [isMediaPipeInitializing, setIsMediaPipeInitializing] = useState(false);
  const [isHandDetected, setIsHandDetected] = useState(false);
  
  // Scraper progress state
  const [revealPercent, setRevealPercent] = useState(0);
  const [brushRadius, setBrushRadius] = useState(40);
  
  // Transformation flows
  const [isConverting, setIsConverting] = useState(false);
  const [animeImage, setAnimeImage] = useState<string | null>(null);
  const [conversionError, setConversionError] = useState<string | null>(null);
  
  // HTML canvas refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // Interactive trackers
  const particlesRef = useRef<Particle[]>([]);
  const prevFingerPosRef = useRef<Point | null>(null);
  const prevPointerPosRef = useRef<Point | null>(null);
  const [isPointerDown, setIsPointerDown] = useState(false);
  
  // MediaPipe solution instance ref
  const handsRef = useRef<any>(null);
  const isProcessingRef = useRef(false);
  const triggerConvertingRef = useRef(false);
  const animationFrameIdRef = useRef<number | null>(null);
  const frameCountRef = useRef(0);
  const isHandModeRef = useRef<boolean>(true);

  // Synchronize dynamic ref values for modes
  useEffect(() => {
    isHandModeRef.current = currentMode === "hand";
    prevFingerPosRef.current = null;
    prevPointerPosRef.current = null;
  }, [currentMode]);

  // Handle dynamic loading of MediaPipe Hands package from CDN
  useEffect(() => {
    let active = true;
    const loadMediaPipeAndInitialize = async () => {
      if ((window as any).Hands) {
        setIsMediaPipeLoaded(true);
        return;
      }
      
      setIsMediaPipeInitializing(true);
      try {
        const loadScript = (src: string) => {
          return new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");
            script.src = src;
            script.crossOrigin = "anonymous";
            script.async = true;
            script.onload = () => resolve();
            script.onerror = (e) => reject(new Error(`Failed to load script: ${src}`));
            document.head.appendChild(script);
          });
        };

        // MediaPipe requires camera utils and main solution package
        await loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js");
        await loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js");

        if (active) {
          console.log("MediaPipe Hands scripts loaded successfully.");
          setIsMediaPipeLoaded(true);
          initializeMediaPipeHands();
        }
      } catch (err: any) {
        console.error("Error loading MediaPipe Scripts:", err);
        if (active) {
          setCameraError("手势识别模块加载失败，请切换为屏幕涂抹模式，或者刷新重试。");
        }
      } finally {
        if (active) {
          setIsMediaPipeInitializing(false);
        }
      }
    };

    loadMediaPipeAndInitialize();
    return () => { active = false; };
  }, []);

  // Initialize MediaPipe Hands instance
  const initializeMediaPipeHands = () => {
    if (!(window as any).Hands) return;

    try {
      const hands = new (window as any).Hands({
        locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
      });

      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });

      hands.onResults((results: any) => {
        if (!isHandModeRef.current || isConverting || animeImage) {
          setIsHandDetected(false);
          prevFingerPosRef.current = null;
          return;
        }

        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
          const landmarks = results.multiHandLandmarks[0];
          const indexFingerTip = landmarks[8]; // Landmark index 8 is index finger tip
          
          const canvas = canvasRef.current;
          if (canvas) {
            const { width, height } = canvas;
            
            // Mirror X coordinate because we flip the video stream horizontally
            const screenX = (1 - indexFingerTip.x) * width;
            const screenY = indexFingerTip.y * height;
            
            setIsHandDetected(true);
            
            // Spawn starry magical sparkles centered around the finger pointer tip
            spawnSparkles(particlesRef.current, screenX, screenY, 3);
            
            if (prevFingerPosRef.current) {
              const prev = prevFingerPosRef.current;
              drawScratchLine(prev.x, prev.y, screenX, screenY);
            } else {
              drawScratchLine(screenX, screenY, screenX, screenY);
            }
            
            prevFingerPosRef.current = { x: screenX, y: screenY };
          }
        } else {
          setIsHandDetected(false);
          prevFingerPosRef.current = null;
        }
      });

      handsRef.current = hands;
      console.log("MediaPipe Hands initialized and listening.");
    } catch (err) {
      console.error("Failed to initialize MediaPipe Hands:", err);
    }
  };

  // Turn on Web Camera (640x480 standard portrait layout optimized)
  const startCamera = async () => {
    setCameraInitializing(true);
    setCameraError(null);
    try {
      if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: "user",
        },
        audio: false,
      });

      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(e => console.warn("Video play interrupted:", e));
      }
    } catch (err: any) {
      console.error("Camera access error:", err);
      setCameraError(
        "无法启用您的摄像头。请检查浏览器权限，并确保摄像头未被其他软件占用。可先切换至【屏幕触控】玩耍喔！"
      );
    } finally {
      setCameraInitializing(false);
    }
  };

  // Close Web Camera
  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      setCameraStream(null);
    }
  };

  // Keep camera running unless anime generated
  useEffect(() => {
    if (!animeImage && !isConverting) {
      startCamera();
    }
    return () => {
      stopCamera();
    };
  }, [animeImage]);

  // Handle Dynamic Sizing when Video loads METADATA
  const handleVideoMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    
    const w = video.videoWidth || 640;
    const h = video.videoHeight || 480;
    
    console.log(`Video feed coordinates loaded: ${w}x${h}`);
    
    if (canvasRef.current) {
      canvasRef.current.width = w;
      canvasRef.current.height = h;
    }
    if (maskCanvasRef.current) {
      maskCanvasRef.current.width = w;
      maskCanvasRef.current.height = h;
      const mctx = maskCanvasRef.current.getContext("2d");
      mctx?.clearRect(0, 0, w, h);
    }
    
    setRevealPercent(0);
    triggerConvertingRef.current = false;
    
    // Start canvas animation frame rendering
    if (animationFrameIdRef.current) {
      cancelAnimationFrame(animationFrameIdRef.current);
    }
    animationFrameIdRef.current = requestAnimationFrame(renderLoop);
  };

  // Draw smooth line strokes to restore colored camera frame
  const drawScratchLine = (x1: number, y1: number, x2: number, y2: number) => {
    const maskCanvas = maskCanvasRef.current;
    if (!maskCanvas) return;
    const mctx = maskCanvas.getContext("2d");
    if (!mctx) return;

    mctx.save();
    mctx.globalCompositeOperation = "source-over";
    mctx.strokeStyle = "rgba(255, 255, 255, 1.0)";
    mctx.fillStyle = "rgba(255, 255, 255, 1.0)";
    mctx.lineWidth = brushRadius * 2;
    mctx.lineCap = "round";
    mctx.lineJoin = "round";

    mctx.beginPath();
    mctx.moveTo(x1, y1);
    mctx.lineTo(x2, y2);
    mctx.stroke();
    
    // Draw end caps to ensure perfect scratching circles
    mctx.beginPath();
    mctx.arc(x2, y2, brushRadius, 0, Math.PI * 2);
    mctx.fill();
    
    mctx.restore();
  };

  // Sampling pixel alphas to calculate scraping progress
  const calculateRevealPercentage = (): number => {
    const mask = maskCanvasRef.current;
    if (!mask) return 0;
    const mctx = mask.getContext("2d");
    if (!mctx) return 0;

    const { width, height } = mask;
    const imgData = mctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    
    let revealed = 0;
    let total = 0;
    
    // Step sampling every 16px to run fast and skip overhead workloads
    const step = 16;
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const idx = (y * width + x) * 4;
        if (idx < data.length) {
          total++;
          if (data[idx + 3] > 100) { // alpha > 100
            revealed++;
          }
        }
      }
    }
    
    return total > 0 ? revealed / total : 0;
  };

  // Perform processing to check finger tracking every few frames
  const runMediaPipeFrame = async () => {
    const video = videoRef.current;
    const hands = handsRef.current;
    if (video && hands && currentMode === "hand" && !isProcessingRef.current && !isConverting && !animeImage) {
      if (video.readyState >= 2) {
        try {
          isProcessingRef.current = true;
          await hands.send({ image: video });
        } catch (e) {
          console.warn("MediaPipe Frame send error:", e);
        } finally {
          isProcessingRef.current = false;
        }
      }
    }
  };

  // Main Canvas Render Loops
  const renderLoop = (time: number) => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const mask = maskCanvasRef.current;

    if (!canvas || !mask || isConverting || animeImage) {
      animationFrameIdRef.current = requestAnimationFrame(renderLoop);
      return;
    }

    const ctx = canvas.getContext("2d");
    if (ctx && video && video.readyState >= 2) {
      const { width, height } = canvas;
      
      ctx.clearRect(0, 0, width, height);

      // 1. Draw monochrome/grayscale style camera frame as background
      ctx.save();
      ctx.translate(width, 0);
      ctx.scale(-1, 1); // Mirrored image feels natural
      ctx.filter = "grayscale(100%) contrast(1.1) brightness(0.65)";
      ctx.drawImage(video, 0, 0, width, height);
      ctx.restore();

      // 2. Compose colored mirrored feed on top using destination-in masking
      if (!offscreenCanvasRef.current) {
        offscreenCanvasRef.current = document.createElement("canvas");
      }
      const offscreen = offscreenCanvasRef.current;
      offscreen.width = width;
      offscreen.height = height;
      const octx = offscreen.getContext("2d");
      
      if (octx) {
        octx.clearRect(0, 0, width, height);
        
        // Draw normal colored mirrored webcam
        octx.save();
        octx.translate(width, 0);
        octx.scale(-1, 1);
        octx.drawImage(video, 0, 0, width, height);
        octx.restore();
        
        // Match with scratches (keep colored parts where mask has drawings)
        octx.globalCompositeOperation = "destination-in";
        octx.drawImage(mask, 0, 0, width, height);
        octx.globalCompositeOperation = "source-over";
        
        // Composite onto core canvas
        ctx.drawImage(offscreen, 0, 0, width, height);
      }

      // 3. Render modern particles sparklers trails
      updateAndDrawParticles(ctx, particlesRef.current);

      // 4. Perform computations and throttling actions
      frameCountRef.current++;
      
      // Send frames to MediaPipe every 3 frames for high-performance mobile responses
      if (frameCountRef.current % 3 === 0 && currentMode === "hand") {
        runMediaPipeFrame();
      }

      // Sample scratch percentage every 15 frames for battery optimizations
      if (frameCountRef.current % 15 === 0) {
        const pct = calculateRevealPercentage();
        setRevealPercent(pct);

        if (pct >= 0.8 && !triggerConvertingRef.current) {
          triggerConvertingRef.current = true;
          handleTransformToAnime();
        }
      }
    }

    animationFrameIdRef.current = requestAnimationFrame(renderLoop);
  };

  // Clean elements on unmount
  useEffect(() => {
    return () => {
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
    };
  }, []);

  // Handle Pointer Movements (Scratching) in Mouse/Touch Manual Mode
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (currentMode !== "touch" || isConverting || animeImage) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    setIsPointerDown(true);
    prevPointerPosRef.current = { x, y };

    // Emit beautiful star particle explosion on initial click/press
    spawnSparkles(particlesRef.current, x, y, 6);
    drawScratchLine(x, y, x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (currentMode !== "touch" || !isPointerDown || isConverting || animeImage) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    // Continuous trailing sparklers along mouse dragging pointer
    spawnSparkles(particlesRef.current, x, y, 2);

    if (prevPointerPosRef.current) {
      const prev = prevPointerPosRef.current;
      drawScratchLine(prev.x, prev.y, x, y);
    } else {
      drawScratchLine(x, y, x, y);
    }

    prevPointerPosRef.current = { x, y };
  };

  const handlePointerUpOrLeave = () => {
    setIsPointerDown(false);
    prevPointerPosRef.current = null;
  };

  // Transmit snapshot frame to back-end API for Gemini 2D anime illustration Conversion
  const handleTransformToAnime = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setIsConverting(true);
    setConversionError(null);
    stopCamera();

    try {
      // Snapshot current composition view
      const screenshot = canvas.toDataURL("image/jpeg", 0.85);

      console.log("Transmitting snapshot image to /api/transform-anime...");
      const res = await fetch("/api/transform-anime", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ image: screenshot }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "获取动漫图生成失败，请重试或检查环境密钥。");
      }

      setAnimeImage(data.image);
    } catch (err: any) {
      console.error("Anime generation error:", err);
      setConversionError(err?.message || "与AI魔镜连接出现故障，请确认API密钥后重试。");
    } finally {
      setIsConverting(false);
    }
  };

  // Re-initialize core canvas scratchpad for a fresh round of experiences
  const handleReset = () => {
    setAnimeImage(null);
    setConversionError(null);
    setIsConverting(false);
    setRevealPercent(0);
    triggerConvertingRef.current = false;
    particlesRef.current = [];
    prevFingerPosRef.current = null;
    prevPointerPosRef.current = null;

    if (maskCanvasRef.current) {
      const mctx = maskCanvasRef.current.getContext("2d");
      mctx?.clearRect(0, 0, maskCanvasRef.current.width, maskCanvasRef.current.height);
    }
  };

  // Download anime graphic
  const downloadImage = () => {
    if (!animeImage) return;
    const link = document.createElement("a");
    link.href = animeImage;
    link.download = `canva_magic_mirror_${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] font-sans text-stone-100 flex flex-col relative overflow-hidden select-none">
      
      {/* Decorative magical ambient background blur rings */}
      <div className="absolute top-[-10%] left-[-20%] w-[80vw] h-[80vw] max-w-[600px] rounded-full bg-gradient-to-br from-[#00C4CC]/10 to-transparent blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-20%] w-[80vw] h-[80vw] max-w-[600px] rounded-full bg-gradient-to-tr from-[#7D2AE8]/10 to-transparent blur-[120px] pointer-events-none" />

      {/* Frame border accent matching Artistic Flair's border-[32px] border-white/5 style but responsive for mobile */}
      <div className="absolute inset-0 pointer-events-none border-[12px] sm:border-[24px] border-white/5 z-40" />

      {/* HEADER SECTION with custom vector Canva logo */}
      <header className="w-full flex items-center justify-between px-6 py-4 z-10 backdrop-blur-md bg-[#0A0A0B]/70 border-b border-zinc-900 sticky top-0" id="main-header">
        <div className="flex items-center gap-1.5" id="header-logo-container">
          {/* Stunning vector Canva 可画 stylized logo with matching calligraphic hand-sweeps */}
          <svg viewBox="0 0 460 110" className="w-[170px] h-[40px] select-none" xmlns="http://www.w3.org/2000/svg" id="canva-logo">
            <defs>
              <linearGradient id="canva-grad-text" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#00C4CC" />
                <stop offset="45%" stopColor="#4A6CF7" />
                <stop offset="100%" stopColor="#7D2AE8" />
              </linearGradient>
            </defs>
            {/* Canva script logo text using Pacifico font */}
            <text x="5" y="82" fontFamily="'Pacifico', 'Inter', cursive" fontSize="76" fill="url(#canva-grad-text)" letterSpacing="-1">Canva</text>
            
            {/* "可" element designed exactly as calligraphic brush art in Canva purple */}
            <g transform="translate(255, 6)">
              {/* Sleek top horizontal bar with slight wave/tilt */}
              <path d="M 10,35 Q 45,22 80,32" stroke="#7D2AE8" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              {/* Calligraphic loop representing '口' */}
              <path d="M 30,58 C 30,48 58,48 58,58 C 58,68 30,68 30,58" stroke="#7D2AE8" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              {/* Curved cradle / stroke loop wrapping underneath */}
              <path d="M 76,32 Q 78,78 44,78 Q 12,78 12,52" stroke="#7D2AE8" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </g>

            {/* "画" element designed exactly as calligraphic brush art in Canva purple */}
            <g transform="translate(360, 6)">
              {/* First top curve brush stroke */}
              <path d="M 10,32 Q 45,19 80,29" stroke="#7D2AE8" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              {/* Inner cute circular swirl/whirl pool */}
              <path d="M 30,54 C 30,40 58,36 58,54 C 58,68 38,68 45,54" stroke="#7D2AE8" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              {/* Curved outer cradle sweep wrapping underneath */}
              <path d="M 76,29 Q 78,75 44,75 Q 12,75 12,49" stroke="#7D2AE8" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              {/* Cursive right ribbon-tail loop */}
              <path d="M 74,48 C 84,48 92,42 92,54 C 92,66 82,72 74,62" stroke="#7D2AE8" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </g>
          </svg>
          
          <div className="hidden sm:flex items-center px-4 py-2 rounded-full border border-white/20 bg-white/5 backdrop-blur-md text-xs font-medium gap-2">
            <div className="w-2 h-2 bg-[#00C4CC] rounded-full animate-pulse"></div>
            实时摄像头检测中
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Floating manuals activator */}
          <button
            onClick={() => setIsManualOpen(true)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-xs font-medium text-zinc-300 hover:text-white transition shadow-sm"
            id="manual-guide-btn"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#00C4CC]" />
            使用指南
          </button>
        </div>
      </header>

      {/* CORE DISPLAY WINDOW */}
      <main className="flex-1 max-w-lg w-full mx-auto flex flex-col px-4 py-4 justify-center items-center z-10" id="main-content">
        
        <AnimatePresence mode="wait">
          
          {/* A: RESULT SCREEN (TRANSFORMED ANIME DISPLAY) */}
          {animeImage ? (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -30, scale: 0.95 }}
              transition={{ type: "spring", damping: 25, stiffness: 350 }}
              className="w-full flex flex-col items-center space-y-6"
              id="result-panel"
            >
              {/* Canva stylized artwork card */}
              <div className="w-full rounded-3xl bg-zinc-900 border border-zinc-800 p-4 shadow-2xl overflow-hidden flex flex-col relative group">
                {/* Accent banners */}
                <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#00C4CC] via-[#7D2AE8] to-[#FF4B91]" />
                
                {/* Transformed image body */}
                <div className="relative aspect-[3/4] w-full bg-zinc-950 rounded-2xl overflow-hidden shadow-inner flex items-center justify-center">
                  <img
                    src={animeImage}
                    alt="Canva generated anime character"
                    className="w-full h-full object-cover transition duration-700 hover:scale-105"
                    referrerPolicy="no-referrer"
                    id="anime-result-image"
                  />
                  <div className="absolute top-3 left-3 bg-black/50 backdrop-blur-sm border border-white/20 text-[10px] text-white px-2 py-0.5 rounded-full font-mono flex items-center gap-1 shadow-md">
                    <Sparkles className="w-3 h-3 text-[#FFD700] animate-spin" />
                    Canva AI 魔力重塑
                  </div>
                </div>

                {/* Canva styled Polaroid tag text */}
                <div className="pt-4 pb-2 text-center space-y-1">
                  <h4 className="text-sm font-semibold tracking-wide text-zinc-300">
                    ✨ 恭喜您！成功解锁您的二次元异世界形象 ✨
                  </h4>
                  <p className="text-[11px] text-zinc-500 font-mono">
                    Created via Canva Creative Mirror & Gemini 2026
                  </p>
                </div>
              </div>

              {/* Action buttons */}
              <div className="w-full grid grid-cols-2 gap-3">
                <button
                  onClick={downloadImage}
                  className="flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] hover:opacity-95 text-white font-bold rounded-2xl shadow-xl shadow-purple-500/10 active:scale-[0.98] transition text-sm"
                  id="download-result-btn"
                >
                  <Download className="w-4 h-4" />
                  保存画作
                </button>
                <button
                  onClick={handleReset}
                  className="flex items-center justify-center gap-2 py-3 px-4 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-stone-200 hover:text-white font-bold rounded-2xl active:scale-[0.98] transition text-sm"
                  id="restart-mirror-btn"
                >
                  <RefreshCw className="w-4 h-4" />
                  再玩一次
                </button>
              </div>

              {/* Share design widget */}
              <div className="w-full p-4 rounded-2xl border border-zinc-800/60 bg-zinc-900/30 text-center space-y-3">
                <h5 className="text-xs font-semibold text-zinc-400">一键发布为 Canva 可画 创意模板</h5>
                <div className="flex gap-2 justify-center">
                  {["炫酷海报", "社交主页", "手机壁纸"].map((template) => (
                    <button
                      key={template}
                      onClick={() => alert(`已生成您的动漫魔镜专属【${template}】设计模板，快去Canva创作吧！`)}
                      className="px-3 py-1.5 text-xs bg-zinc-800/60 border border-zinc-700/50 rounded-xl hover:bg-[#7D2AE8]/20 hover:border-[#7D2AE8]/50 text-zinc-300 hover:text-[#00C4CC] transition font-medium"
                    >
                      {template}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            
            // B: CAMERA INTERACTIVE SCRATCHPAD WINDOW
            <motion.div
              key="tracker"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="w-full flex flex-col space-y-4"
              id="interactive-panel"
            >
              {/* MediaPipe Initializing Overlay */}
              {isMediaPipeInitializing && (
                <div className="p-3 mb-2 rounded-xl bg-purple-950/40 border border-purple-500/20 text-xs text-purple-300 flex items-center justify-center gap-2 animate-pulse">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  正在呼唤 Canva 交互引擎 (MediaPipe) 降临...
                </div>
              )}

              {/* CAMERA INTERACTIVE VIEWHOUSE CARD */}
              <div 
                className="relative aspect-[3/4] w-full rounded-3xl bg-zinc-900/40 border border-zinc-800 overflow-hidden shadow-2xl flex items-center justify-center group"
                id="mirror-container"
              >
                {/* Top border light */}
                <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#00C4CC] via-[#7D2AE8] to-[#FF4B91] z-20" />
                
                {/* Invisible HTML webcam video */}
                <video
                  ref={videoRef}
                  onLoadedMetadata={handleVideoMetadata}
                  className="hidden"
                  playsInline
                  autoPlay
                  muted
                />

                {/* Primary Canvas layer ( grayscale background + colorful interactive scratched reveal ) */}
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUpOrLeave}
                  onPointerLeave={handlePointerUpOrLeave}
                  className="w-full h-full object-cover rounded-3xl z-10 cursor-crosshair touch-none"
                  id="interactive-canvas"
                />

                {/* Offscreen hidden scratch tracker canvas element */}
                <canvas ref={maskCanvasRef} className="hidden" />

                {/* Camera initial loading / missing frame alerts */}
                {!cameraStream && !cameraInitializing && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-4 bg-zinc-950 z-20">
                    <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-full text-[#7D2AE8] shadow-lg animate-bounce">
                      <Camera className="w-10 h-10" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">魔镜准备启封</h4>
                      <p className="text-xs text-zinc-400 mt-1 max-w-[240px]">
                        请授权开启摄像头。如无法启用，可直接在屏幕上涂抹完成色彩揭色。
                      </p>
                    </div>
                    <button
                      onClick={startCamera}
                      className="px-4 py-2 text-xs font-semibold bg-[#7D2AE8] text-white rounded-xl hover:bg-[#6c24cd] shadow-md transition"
                      id="enable-camera-prompt-btn"
                    >
                      重新启用摄像头
                    </button>
                  </div>
                )}

                {cameraInitializing && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-3 bg-zinc-950/90 z-20">
                    <div className="w-8 h-8 rounded-full border-t-2 border-r-2 border-[#00C4CC] animate-spin" />
                    <p className="text-xs text-zinc-400 font-medium">摄像头正在校对聚焦中...</p>
                  </div>
                )}

                {/* Star hand gesture overlay status trackers */}
                {currentMode === "hand" && cameraStream && (
                  <div className="absolute top-4 right-4 z-20 flex gap-1.5 pointer-events-none">
                    <div className={`px-2.5 py-1 text-[10px] rounded-full border flex items-center gap-1 backdrop-blur-md transition ${
                      isHandDetected
                        ? "bg-[#7D2AE8]/40 border-[#7D2AE8] text-white"
                        : "bg-black/50 border-white/10 text-zinc-300"
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${isHandDetected ? "bg-green-400 animate-ping" : "bg-zinc-500"}`} />
                      {isHandDetected ? "☝️ 正在挥洒繁星" : "🔍 搜寻示指中..."}
                    </div>
                  </div>
                )}

                {/* Full-screen Loading Overlay for Anime Transformation */}
                {isConverting && (
                  <div className="absolute inset-0 bg-black/90 z-30 flex flex-col items-center justify-center p-6 text-center space-y-6">
                    {/* Magical spinning orbs animation */}
                    <div className="relative w-20 h-20">
                      <div className="absolute inset-0 rounded-full border-3 border-[#00C4CC]/20" />
                      <div className="absolute inset-0 rounded-full border-t-3 border-[#00C4CC] animate-spin" />
                      <div className="absolute inset-2 rounded-full border-r-3 border-[#7D2AE8] animate-spin" style={{ animationDuration: "1.5s" }} />
                      <div className="absolute inset-4 rounded-full border-b-3 border-[#FF4B91] animate-spin" style={{ animationDuration: "2s" }} />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Sparkles className="w-6 h-6 text-[#FFD700] animate-pulse" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-base font-bold text-white tracking-wide animate-pulse">
                        🧙‍♂️ Canva AI 魔镜变身中...
                      </h4>
                      <p className="text-xs text-zinc-400 max-w-[280px]">
                        正在撷取大千世界的色彩，通过 Gemini 二次元封印将其点缀并绘制为精美动漫插画！
                      </p>
                    </div>
                  </div>
                )}

                {/* Fatal Camera error overlay */}
                {cameraError && !cameraInitializing && (
                  <div className="absolute bottom-4 inset-x-4 bg-zinc-900/90 backdrop-blur-md text-stone-200 text-xs p-3.5 rounded-2xl border border-red-500/20 z-20 flex gap-2" id="camera-error-banner">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-semibold text-white">权限出现阻碍</p>
                      <p className="text-zinc-400 leading-relaxed text-[11px]">{cameraError}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* MIRROR CALIBRATION WORKFLOW STATUS BAR */}
              <div className="space-y-4">
                
                {/* Stunning Artistic Flair design progress grid with big percentage */}
                <div className="flex justify-between items-end pt-1">
                  <div className="flex flex-col">
                    <span className="text-6xl font-black italic tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white to-white/40 leading-none">
                      {Math.round(revealPercent * 100)}%
                    </span>
                    <span className="text-[10px] tracking-[0.25em] font-bold text-[#00C4CC] uppercase mt-1">
                      色彩重塑进度 (还原率)
                    </span>
                  </div>
                  
                  {/* Miniature progress comparative checkmark thumbnails from Design theme */}
                  <div className="flex gap-2.5 items-end">
                    <div 
                      className="w-10 h-14 rounded border border-white/10 bg-cover bg-center grayscale shadow-lg hidden sm:block" 
                      style={{ backgroundImage: `url('https://images.unsplash.com/photo-1541562232579-512a21360020?auto=format&fit=crop&q=80&w=100')` }}
                    />
                    <div 
                      className={`w-10 h-14 rounded border-2 bg-cover bg-center relative shadow-lg hidden sm:block transition-all duration-300 ${revealPercent >= 0.8 ? 'border-[#00C4CC]' : 'border-white/20'}`}
                      style={{ backgroundImage: `url('https://images.unsplash.com/photo-1578632292335-df3abbb0d586?auto=format&fit=crop&q=80&w=100')` }}
                    >
                      <div className="absolute inset-0 bg-[#00C4CC]/10 flex items-center justify-center font-black text-[9px] text-white">80%</div>
                    </div>
                  </div>
                </div>

                {/* Glassmorphic sheen progress bar */}
                <div className="h-2.5 w-full bg-white/5 rounded-full overflow-hidden border border-white/10 backdrop-blur-sm relative">
                  <div 
                    className="h-full bg-gradient-to-r from-[#00C4CC] via-[#7d2ae8] to-[#FF6E6E] relative transition-all duration-300"
                    style={{ width: `${Math.min(100, (revealPercent / 0.8) * 100)}%` }}
                  >
                    {/* Glowing moving highlight sheen inside the progress bar */}
                    <div className="absolute right-0 top-0 bottom-0 w-8 bg-white/30 blur-sm pointer-events-none" />
                  </div>
                </div>

                {/* Descriptive design text box */}
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-3 shadow-md">
                  <p className="text-zinc-400 text-xs leading-relaxed">
                    {revealPercent < 0.8 ? (
                      <span>
                        还差 <strong className="text-white">{Math.max(0, Math.round((0.8 - revealPercent) * 100))}%</strong> 达到临界值，时空裂隙将开启，自动用 Gemini 将自拍转化为二次元动漫形象喔！
                      </span>
                    ) : (
                      <span className="text-[#00C4CC] font-bold animate-pulse">
                        🎉 已超越 80% 临界点！正在紧急唤醒二次元异世界！
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* ACTION MODE SELECTOR SWITCH */}
              <div className="p-2 border border-zinc-900 bg-zinc-900/40 rounded-2xl flex gap-1 justify-between shadow-lg">
                <button
                  onClick={() => setCurrentMode("hand")}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold transition ${
                    currentMode === "hand"
                      ? "bg-[#7D2AE8] text-white shadow-lg shadow-purple-500/10"
                      : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
                  }`}
                  id="select-hand-mode"
                >
                  <Video className="w-3.5 h-3.5" />
                  摄像头手势
                </button>
                <button
                  onClick={() => setCurrentMode("touch")}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold transition ${
                    currentMode === "touch"
                      ? "bg-[#00C4CC] text-white shadow-lg shadow-[#00C4CC]/10"
                      : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
                  }`}
                  id="select-touch-mode"
                >
                  <Paintbrush className="w-3.5 h-3.5" />
                  屏幕直接刮
                </button>
              </div>

              {/* BRUSH SIZING CONTROL SLIDER */}
              <div className="p-3 border border-zinc-900/80 rounded-2xl bg-zinc-900/10 flex items-center gap-3">
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold font-mono">
                  画笔大小
                </span>
                <input
                  type="range"
                  min="20"
                  max="70"
                  value={brushRadius}
                  onChange={(e) => setBrushRadius(parseInt(e.target.value))}
                  className="flex-1 appearance-none bg-zinc-800 rounded-full h-1 h-1 h-1 focus:outline-none pointer-events-auto accent-[#7D2AE8]"
                  id="brush-radius-ranger"
                />
                <span className="text-xs font-mono font-bold text-zinc-400">
                  {brushRadius}px
                </span>
              </div>

              {/* Conversion and API Errors overlay handle */}
              {conversionError && (
                <div className="p-4 rounded-2xl border border-red-500/20 bg-red-950/20 text-xs text-red-400 flex flex-col space-y-2 mt-2" id="conversion-error-banner">
                  <div className="flex items-center gap-2">
                    <X className="w-4 h-4 text-red-400 shrink-0" />
                    <span className="font-semibold text-white">转换中途遭遇断流</span>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">{conversionError}</p>
                  <div className="flex gap-2 justify-end pt-1">
                    <button
                      onClick={handleTransformToAnime}
                      className="px-3 py-1.5 bg-zinc-800 text-stone-200 hover:text-white rounded-lg hover:bg-red-900/30 transition text-[10px] font-semibold"
                    >
                      重新提交转换
                    </button>
                    <button
                      onClick={handleReset}
                      className="px-3 py-1.5 bg-zinc-800 text-zinc-400 hover:text-zinc-200 rounded-lg hover:bg-zinc-700 transition text-[10px]"
                    >
                      清空返回画布
                    </button>
                  </div>
                </div>
              )}

            </motion.div>
          )}

        </AnimatePresence>

      </main>

      {/* FOOTER METADATA BRAND MARKINGS */}
      <footer className="w-full text-center py-4 border-t border-zinc-900 text-[10px] text-zinc-500 z-10" id="main-footer">
        <p className="font-medium tracking-wide font-mono">
          © {new Date().getFullYear()} Canva 可画魔镜. All rights reserved.
        </p>
        <p className="text-zinc-600 mt-1">
          本页面为 Canva 互动作品 | 手势识别搭载 MediaPipe Solutions
        </p>
      </footer>

      {/* COMPACT FLOATING MANUALS DIALOG COMPONENT */}
      <ManualOverlay
        isOpen={isManualOpen}
        onClose={() => setIsManualOpen(false)}
        onSelectMode={(mode) => setCurrentMode(mode)}
        currentMode={currentMode}
      />
    </div>
  );
}
