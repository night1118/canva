import { motion, AnimatePresence } from "motion/react";
import { X, Camera, Sparkles, Paintbrush, Video, CheckCircle, HelpCircle } from "lucide-react";

interface ManualOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMode: (mode: "hand" | "touch") => void;
  currentMode: "hand" | "touch";
}

export function ManualOverlay({
  isOpen,
  onClose,
  onSelectMode,
  currentMode,
}: ManualOverlayProps) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ type: "spring", damping: 25, stiffness: 350 }}
          className="relative w-full max-w-lg overflow-hidden bg-zinc-950 border border-zinc-800 rounded-3xl shadow-2xl flex flex-col max-h-[90vh]"
          id="manual-card"
        >
          {/* Header */}
          <div className="relative px-6 pt-6 pb-4 text-center border-b border-zinc-900 bg-zinc-900/30">
            <button
              onClick={onClose}
              className="absolute p-2 transition rounded-full top-4 right-4 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200"
              id="close-manual-btn"
              title="关闭"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex justify-center mb-1.5">
              <div className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-bold tracking-wider rounded-full bg-gradient-to-r from-[#00C4CC]/20 to-[#7D2AE8]/20 text-[#00C4CC] border border-[#00C4CC]/20 uppercase">
                <Sparkles className="w-3.5 h-3.5 animate-pulse text-[#00C4CC]" />
                CANVA 可画 · 交互手册
              </div>
            </div>
            <h2 className="text-xl font-extrabold text-white tracking-tight">
              互动魔镜 · 使用说明
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              只需简单三步，释放双手的高光时刻！
            </p>
          </div>

          {/* Core concise handbook */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            
            {/* Steps Container */}
            <div className="space-y-3">
              {/* Step 1 */}
              <div className="flex gap-4 p-3.5 rounded-2xl bg-white/5 border border-white/5 items-start">
                <div className="w-10 h-10 rounded-xl bg-[#00C4CC]/10 text-[#00C4CC] flex items-center justify-center shrink-0 border border-[#00C4CC]/20">
                  <Camera className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-white tracking-wide uppercase flex items-center gap-1.5">
                    <span className="text-xs bg-[#00C4CC] text-black px-1.5 py-0.2 rounded font-mono">1</span>
                    开启实时摄像头
                  </h4>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    在页面上方授权并启用摄像头。置身于光线明朗的环境下，魔镜能更敏锐地捕捉您的每一个动作。
                  </p>
                </div>
              </div>

              {/* Step 2 */}
              <div className="flex gap-4 p-3.5 rounded-2xl bg-white/5 border border-white/5 items-start">
                <div className="w-10 h-10 rounded-xl bg-[#7D2AE8]/10 text-[#7D2AE8] flex items-center justify-center shrink-0 border border-[#7D2AE8]/20">
                  <Paintbrush className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-white tracking-wide uppercase flex items-center gap-1.5">
                    <span className="text-xs bg-[#7D2AE8] text-white px-1.5 py-0.2 rounded font-mono">2</span>
                    滑动涂抹还原色彩
                  </h4>
                  <div className="text-xs text-zinc-300 space-y-1 leading-relaxed">
                    <p>指尖悬空挥舞或直接在镜面上扫动，擦除黑白封印：</p>
                    <ul className="list-disc list-inside text-[11px] text-zinc-400 pl-1 space-y-0.5">
                      <li><strong className="text-white">☝️ 空中手势（首选）</strong>：抬起食指对准镜头指画，空中洒出繁星星光粒子！</li>
                      <li><strong className="text-white">👉 屏幕触控</strong>：手机屏幕可直接用手指抹开画面。</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Step 3 */}
              <div className="flex gap-4 p-3.5 rounded-2xl bg-white/5 border border-white/5 items-start">
                <div className="w-10 h-10 rounded-xl bg-[#FF4B91]/10 text-[#FF4B91] flex items-center justify-center shrink-0 border border-[#FF4B91]/20">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-white tracking-wide uppercase flex items-center gap-1.5">
                    <span className="text-xs bg-[#FF4B91] text-white px-1.5 py-0.2 rounded font-mono">3</span>
                    破界重构二次元
                  </h4>
                  <p className="text-xs text-zinc-300 leading-relaxed flex-1">
                    当色彩还原进度达到 <span className="text-[#00C4CC] font-bold">80% 极其以上</span> 时，魔镜将被点亮，自动为您生成专属二次元动漫形象，开启魔法蜕变时刻！
                  </p>
                </div>
              </div>
            </div>

            {/* Quick interactive mode selector */}
            <div className="p-4 space-y-3 bg-white/5 rounded-2xl border border-white/5">
              <div className="flex items-center gap-1.5 justify-center">
                <HelpCircle className="w-4 h-4 text-purple-400" />
                <p className="text-xs font-bold text-center text-zinc-300">
                  默认涂擦互动模式选择
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onSelectMode("hand")}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold border transition-all ${
                    currentMode === "hand"
                      ? "bg-[#7D2AE8] text-white border-transparent shadow-lg shadow-[#7D2AE8]/30 scale-[1.02]"
                      : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:bg-zinc-800"
                  }`}
                >
                  <Video className="w-3.5 h-3.5" />
                  手势识别 (Camera)
                </button>
                <button
                  onClick={() => onSelectMode("touch")}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold border transition-all ${
                    currentMode === "touch"
                      ? "bg-[#00C4CC] text-white border-transparent shadow-lg shadow-[#00C4CC]/30 scale-[1.02]"
                      : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:bg-zinc-800"
                  }`}
                >
                  <Paintbrush className="w-3.5 h-3.5" />
                  屏幕触屏 (Touch)
                </button>
              </div>
            </div>

          </div>

          {/* Footer Control */}
          <div className="p-5 border-t border-zinc-900 bg-zinc-900/45 flex items-center justify-between">
            <span className="text-[10px] text-zinc-500 font-mono tracking-tight">
              Powered by MediaPipe & Gemini
            </span>
            <button
              onClick={onClose}
              className="px-6 py-2.5 text-xs font-bold bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] hover:opacity-95 active:scale-95 text-white rounded-xl shadow-lg shadow-purple-500/20 transition flex items-center gap-1.5"
            >
              <CheckCircle className="w-4 h-4" />
              开启魔法
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
