"use client";

import { useState, useRef, useCallback, useEffect } from "react";

// ============================================================
// Types
// ============================================================

type Mode = "xfq" | "block" | "pixel" | "row" | "pe1" | "pe2";
type Tab = "xhs" | "obfuscate";

interface ModeInfo {
  label: string;
  desc: string;
  needsKey: boolean;
  keyType: "text" | "number";
}

interface XhsImage {
  url: string;
  width: number;
  height: number;
  liveUrl: string | null;
}

interface XhsResult {
  noteId: string;
  title: string;
  desc: string;
  author: string;
  images: XhsImage[];
}

const MODES: Record<Mode, ModeInfo> = {
  xfq:   { label: "小番茄混淆", desc: "Gilbert 空间填充曲线 + 黄金比例偏移（无需密钥）", needsKey: false, keyType: "text" },
  block: { label: "方块混淆",   desc: "32×32 分块 + MD5 密钥置换", needsKey: true, keyType: "text" },
  row:   { label: "行像素混淆", desc: "按行对像素列进行 MD5 密钥置换", needsKey: true, keyType: "text" },
  pixel: { label: "逐像素混淆", desc: "逐像素进行 MD5 密钥置换（最慢但最安全）", needsKey: true, keyType: "text" },
  pe1:   { label: "PicEncrypt 行模式", desc: "Logistic 混沌映射列置换", needsKey: true, keyType: "number" },
  pe2:   { label: "PicEncrypt 行列模式", desc: "Logistic 混沌映射双通道置换（最安全）", needsKey: true, keyType: "number" },
};

// ============================================================
// XHS Download Section
// ============================================================

function XhsSection({ onSendToObfuscate }: { onSendToObfuscate: (imageUrl: string) => void }) {
  const [xhsUrl, setXhsUrl] = useState("");
  const [parsing, setParsing] = useState(false);
  const [xhsResult, setXhsResult] = useState<XhsResult | null>(null);
  const [xhsError, setXhsError] = useState("");

  const parseXhs = useCallback(async () => {
    const input = xhsUrl.trim();
    if (!input) return;

    setParsing(true);
    setXhsError("");
    setXhsResult(null);

    try {
      const res = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: input }),
      });
      const data = await res.json();
      if (!res.ok) {
        setXhsError(data.error || "解析失败");
      } else {
        setXhsResult(data);
      }
    } catch {
      setXhsError("网络错误，请检查连接后重试");
    } finally {
      setParsing(false);
    }
  }, [xhsUrl]);

  const downloadImage = useCallback((url: string, index: number) => {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.download = `xhs_${index + 1}.png`;
    a.click();
  }, []);

  const downloadAll = useCallback(() => {
    if (!xhsResult) return;
    xhsResult.images.forEach((img, i) => {
      setTimeout(() => downloadImage(img.url, i), i * 300);
    });
  }, [xhsResult, downloadImage]);

  return (
    <div className="space-y-4">
      {/* Input */}
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
        <input
          type="text"
          value={xhsUrl}
          onChange={(e) => setXhsUrl(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && parseXhs()}
          placeholder="粘贴小红书链接..."
          className="flex-1 px-4 py-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-base sm:text-sm focus:outline-none focus:border-[var(--accent)] transition-colors"
          enterKeyHint="go"
          autoComplete="off"
          autoCorrect="off"
        />
        <button
          className="btn-primary whitespace-nowrap w-full sm:w-auto"
          disabled={!xhsUrl.trim() || parsing}
          onClick={parseXhs}
        >
          {parsing ? (
            <span className="flex items-center gap-2">
              <svg className="spinner w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeWidth={2} d="M12 2v4m0 12v4m-7.07-3.93l2.83-2.83m8.48-8.48l2.83-2.83M2 12h4m12 0h4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83" />
              </svg>
              解析中...
            </span>
          ) : "开始解析"}
        </button>
      </div>

      <p className="text-xs text-[var(--text-secondary)]">
        支持：完整链接、短链接（xhslink.com）、App 分享文本直接粘贴
      </p>

      {/* Error */}
      {xhsError && (
        <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {xhsError}
        </div>
      )}

      {/* Result */}
      {xhsResult && (
        <div className="space-y-4">
          {/* Note info */}
          <div className="px-4 py-3 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
            <div className="flex items-start justify-between gap-2 mb-1">
              <span className="text-sm font-medium leading-snug">{xhsResult.title || "无标题"}</span>
              <span className="text-xs text-[var(--text-secondary)] whitespace-nowrap shrink-0">@{xhsResult.author}</span>
            </div>
            {xhsResult.desc && (
              <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{xhsResult.desc}</p>
            )}
          </div>

          {/* Images header */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-[var(--text-secondary)]">
              共 {xhsResult.images.length} 张图片
            </span>
            {xhsResult.images.length > 1 && (
              <button className="btn-primary text-xs !px-3 !py-1.5 !min-h-[36px]" onClick={downloadAll}>
                全部下载
              </button>
            )}
          </div>

          {/* Images grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
            {xhsResult.images.map((img, i) => (
              <div
                key={i}
                className="xhs-img-card relative rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--bg)]"
              >
                <div className="img-container aspect-square">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={`小红书图片 ${i + 1}`}
                    className="w-full h-full object-cover"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                </div>
                {/* Overlay — always visible on touch, hover on desktop */}
                <div className="xhs-img-overlay">
                  <button
                    className="px-3 py-2 bg-white text-black text-xs font-medium rounded-lg active:scale-95 transition-transform"
                    onClick={() => downloadImage(img.url, i)}
                  >
                    下载
                  </button>
                  <button
                    className="px-3 py-2 bg-[var(--accent)] text-white text-xs font-medium rounded-lg active:scale-95 transition-transform"
                    onClick={() => onSendToObfuscate(img.url)}
                  >
                    解混淆
                  </button>
                </div>
                <div className="absolute top-1 right-1 px-1.5 py-0.5 bg-black/60 rounded text-[10px] text-white">
                  {img.width}×{img.height}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// Obfuscation Section
// ============================================================

function ObfuscateSection({ externalImageUrl }: { externalImageUrl: string | null }) {
  const [mode, setMode] = useState<Mode>("xfq");
  const [key, setKey] = useState("");
  const [key2, setKey2] = useState("0.5");
  const [count, setCount] = useState("1");
  const [processing, setProcessing] = useState(false);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [displayUrl, setDisplayUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [imgInfo, setImgInfo] = useState("");
  const [dragOver, setDragOver] = useState(false);

  const workerRef = useRef<Worker | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastExternalUrlRef = useRef<string | null>(null);

  useEffect(() => {
    workerRef.current = new Worker("/worker.js");
    workerRef.current.onmessage = (e) => {
      const msg = e.data;
      if (msg.success) {
        const canvas = canvasRef.current!;
        canvas.width = msg.width;
        canvas.height = msg.height;
        const ctx = canvas.getContext("2d")!;
        const arr = new Uint8ClampedArray(msg.data);
        const imgData = new ImageData(arr, msg.width, msg.height);
        ctx.putImageData(imgData, 0, 0);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              const url = URL.createObjectURL(blob);
              if (resultUrl) URL.revokeObjectURL(resultUrl);
              setResultUrl(url);
              setDisplayUrl(url);
              setImgInfo(`${msg.width} × ${msg.height}`);
            }
            setProcessing(false);
          },
          "image/jpeg",
          0.95
        );
      } else {
        alert("处理失败: " + msg.error);
        setProcessing(false);
      }
    };
    return () => { workerRef.current?.terminate(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 接收从 XHS 传过来的图片
  useEffect(() => {
    if (externalImageUrl && externalImageUrl !== lastExternalUrlRef.current) {
      lastExternalUrlRef.current = externalImageUrl;
      setFileName("xhs_image.jpg");
      if (originalUrl) URL.revokeObjectURL(originalUrl);
      if (resultUrl) URL.revokeObjectURL(resultUrl);
      setOriginalUrl(externalImageUrl);
      setResultUrl(null);
      setDisplayUrl(externalImageUrl);
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => setImgInfo(`${img.naturalWidth} × ${img.naturalHeight}`);
      img.src = externalImageUrl;
    }
  }, [externalImageUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadImage = useCallback((file: File) => {
    setFileName(file.name);
    const url = URL.createObjectURL(file);
    if (originalUrl) URL.revokeObjectURL(originalUrl);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setOriginalUrl(url);
    setResultUrl(null);
    setDisplayUrl(url);
    const img = new Image();
    img.onload = () => setImgInfo(`${img.naturalWidth} × ${img.naturalHeight}`);
    img.src = url;
  }, [originalUrl, resultUrl]);

  const handleFiles = useCallback((files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file.type.startsWith("image/")) { alert("请选择图片文件"); return; }
    loadImage(file);
  }, [loadImage]);

  const processImage = useCallback((isEncrypt: boolean) => {
    if (!displayUrl || processing) return;
    const modeInfo = MODES[mode];
    if (modeInfo.needsKey) {
      if (modeInfo.keyType === "text" && !key.trim()) { alert("请输入密钥"); return; }
      if (modeInfo.keyType === "number") {
        const v = parseFloat(key2);
        if (isNaN(v) || v <= 0 || v >= 1) { alert("PicEncrypt 密钥必须是 0 到 1 之间的小数"); return; }
      }
    }
    setProcessing(true);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      workerRef.current?.postMessage({
        imageData: imageData.data.buffer,
        width: canvas.width, height: canvas.height,
        mode, key: key.trim(), key2: parseFloat(key2) || 0.5,
        isEncrypt, count: Math.max(1, parseInt(count) || 1), sx: 32, sy: 32,
      }, [imageData.data.buffer]);
    };
    img.onerror = () => {
      setProcessing(false);
      alert("图片加载失败，可能是跨域限制。请先下载图片再上传。");
    };
    img.src = displayUrl;
  }, [displayUrl, processing, mode, key, key2, count]);

  const restore = useCallback(() => {
    if (originalUrl) {
      setDisplayUrl(originalUrl);
      const img = new Image();
      img.onload = () => setImgInfo(`${img.naturalWidth} × ${img.naturalHeight}`);
      img.src = originalUrl;
    }
  }, [originalUrl]);

  const download = useCallback(() => {
    if (!resultUrl) return;
    const a = document.createElement("a");
    const ext = fileName.replace(/\.[^.]+$/, "");
    a.href = resultUrl;
    a.download = `${ext || "image"}_processed.jpg`;
    a.click();
  }, [resultUrl, fileName]);

  const handlePaste = useCallback((e: ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith("image/")) {
        const file = items[i].getAsFile();
        if (file) loadImage(file);
        break;
      }
    }
  }, [loadImage]);

  useEffect(() => {
    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, [handlePaste]);

  const modeInfo = MODES[mode];

  return (
    <div className="space-y-4">
      <canvas ref={canvasRef} className="hidden" />

      {/* Upload Zone — mobile friendly with camera option */}
      <div
        className={`drop-zone relative border-2 border-dashed rounded-xl p-6 sm:p-8 text-center cursor-pointer transition-all ${
          dragOver
            ? "border-[var(--accent)] bg-[var(--accent-soft)]"
            : "border-[var(--border)] hover:border-[var(--border-hover)]"
        }`}
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
      >
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFiles(e.target.files)} />
        <div className="text-[var(--text-secondary)]">
          <svg className="w-10 h-10 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <p className="text-sm">
            点击选择图片或拍照上传
          </p>
          <p className="text-xs mt-1 opacity-60">
            支持拖拽、粘贴（Ctrl+V）
          </p>
        </div>
      </div>

      {/* Image Preview */}
      {displayUrl && (
        <div className="rounded-xl overflow-hidden border border-[var(--border)] bg-[var(--surface)]">
          <div className="img-container flex items-center justify-center p-2 sm:p-4 min-h-[180px] max-h-[60vh]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={displayUrl} alt="图片预览" className="max-w-full max-h-[58vh] object-contain rounded" referrerPolicy="no-referrer" />
          </div>
          {imgInfo && (
            <div className="px-3 sm:px-4 py-2 border-t border-[var(--border)] text-xs text-[var(--text-secondary)] flex items-center justify-between">
              <span className="truncate mr-2">{fileName}</span>
              <span className="shrink-0">{imgInfo}</span>
            </div>
          )}
        </div>
      )}

      {/* Controls */}
      <div className="space-y-4">
        {/* Mode Selector */}
        <div>
          <label className="block text-sm font-medium mb-2">混淆模式</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(Object.entries(MODES) as [Mode, ModeInfo][]).map(([k, v]) => (
              <button
                key={k}
                onClick={() => setMode(k)}
                className={`px-3 py-2.5 rounded-lg text-sm transition-all border active:scale-95 ${
                  mode === k
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border)] hover:border-[var(--border-hover)] text-[var(--text-secondary)]"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-2">{modeInfo.desc}</p>
        </div>

        {/* Key Input */}
        {modeInfo.needsKey && (
          <div>
            <label className="block text-sm font-medium mb-2">
              {modeInfo.keyType === "number" ? "混沌密钥（0-1 之间的小数）" : "密钥"}
            </label>
            {modeInfo.keyType === "number" ? (
              <input type="text" inputMode="decimal" value={key2} onChange={(e) => setKey2(e.target.value)} placeholder="例如: 0.123456789"
                className="w-full px-3 py-3 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-base sm:text-sm focus:outline-none focus:border-[var(--accent)] transition-colors" />
            ) : (
              <input type="text" value={key} onChange={(e) => setKey(e.target.value)} placeholder="输入密钥字符串..."
                className="w-full px-3 py-3 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-base sm:text-sm focus:outline-none focus:border-[var(--accent)] transition-colors" />
            )}
          </div>
        )}

        {/* Count */}
        {mode === "xfq" && (
          <div>
            <label className="block text-sm font-medium mb-2">混淆次数</label>
            <input type="number" inputMode="numeric" min="1" max="100" value={count} onChange={(e) => setCount(e.target.value)}
              className="w-24 px-3 py-3 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-base sm:text-sm focus:outline-none focus:border-[var(--accent)] transition-colors" />
          </div>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-3 pt-1">
          <button className="btn-primary" disabled={!displayUrl || processing} onClick={() => processImage(true)}>
            {processing ? (
              <span className="flex items-center gap-2">
                <svg className="spinner w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path strokeLinecap="round" strokeWidth={2} d="M12 2v4m0 12v4m-7.07-3.93l2.83-2.83m8.48-8.48l2.83-2.83M2 12h4m12 0h4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83" />
                </svg>
                处理中...
              </span>
            ) : "混淆"}
          </button>
          <button className="btn-secondary" disabled={!displayUrl || processing} onClick={() => processImage(false)}>解混淆</button>
          <button className="btn-secondary" disabled={!originalUrl || processing} onClick={restore}>还原</button>
          {resultUrl && (
            <button className="btn-primary col-span-2 sm:col-span-1 sm:ml-auto" onClick={download}>下载结果</button>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// FAQ Section (SEO)
// ============================================================

function FaqSection() {
  const faqs = [
    {
      q: "如何下载小红书无水印图片？",
      a: "打开小红书 App，点击分享按钮复制链接，然后粘贴到本工具的输入框中，点击「开始解析」即可获取无水印原图。支持完整链接、短链接以及 App 分享文本。",
    },
    {
      q: "什么是小番茄图片混淆？",
      a: "小番茄混淆是一种基于 Gilbert 空间填充曲线的图片加密方式。它通过数学算法重新排列图片的像素位置，使图片变成无法辨认的马赛克状态，从而保护图片内容隐私。使用相同的算法可以还原（解混淆）图片。",
    },
    {
      q: "小番茄解混淆需要密钥吗？",
      a: "经典的小番茄混淆（XFQ 模式）不需要密钥，任何人都可以解混淆。如果需要更高安全性，可以选择「方块混淆」「行像素混淆」等带密钥的模式，只有知道密钥的人才能还原图片。",
    },
    {
      q: "图片处理安全吗？会上传到服务器吗？",
      a: "图片混淆和解混淆完全在你的浏览器本地完成，图片不会上传到任何服务器。小红书链接解析需要通过服务端代理请求小红书页面，但下载的图片直接从小红书 CDN 获取，不经过我们的服务器。",
    },
    {
      q: "支持哪些混淆模式？",
      a: "本工具支持 6 种混淆模式：小番茄混淆（无密钥）、方块混淆（32×32 分块）、行像素混淆、逐像素混淆、PicEncrypt 行模式和 PicEncrypt 行列模式。不同模式适用于不同的安全需求。",
    },
    {
      q: "手机上可以使用吗？",
      a: "完全可以！本工具专为手机优化，你可以直接在手机浏览器中打开使用。从小红书 App 复制链接后粘贴即可下载无水印图片，也可以直接从相册选择图片进行混淆或解混淆操作。",
    },
  ];

  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold mb-4 px-1">常见问题</h2>
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] overflow-hidden">
        {faqs.map((faq, i) => (
          <details key={i} className="faq-item">
            <summary>{faq.q}</summary>
            <div className="faq-answer">{faq.a}</div>
          </details>
        ))}
      </div>
    </section>
  );
}

// ============================================================
// Main Page
// ============================================================

export default function Home() {
  const [tab, setTab] = useState<Tab>("xhs");
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);

  const handleSendToObfuscate = useCallback((imageUrl: string) => {
    setPendingImageUrl(imageUrl);
    setTab("obfuscate");
  }, []);

  return (
    <main className="min-h-screen py-6 sm:py-8 px-3 sm:px-4 safe-bottom">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <header className="text-center mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-1.5">
            <span className="text-[var(--accent)]">小番茄</span>工具箱
          </h1>
          <p className="text-[var(--text-secondary)] text-sm">
            小红书无水印下载 · 图片混淆/解混淆
          </p>
        </header>

        {/* Tab Switcher */}
        <nav className="flex gap-1 p-1 rounded-xl bg-[var(--surface)] border border-[var(--border)] mb-5 sm:mb-6" aria-label="功能切换">
          <button
            onClick={() => setTab("xhs")}
            className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
              tab === "xhs"
                ? "bg-[var(--accent)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text)]"
            }`}
            aria-current={tab === "xhs" ? "page" : undefined}
          >
            小红书去水印
          </button>
          <button
            onClick={() => setTab("obfuscate")}
            className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
              tab === "obfuscate"
                ? "bg-[var(--accent)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text)]"
            }`}
            aria-current={tab === "obfuscate" ? "page" : undefined}
          >
            图片混淆
          </button>
        </nav>

        {/* Content — both sections always mounted to preserve state */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 mb-5 sm:mb-6">
          <div style={{ display: tab === "xhs" ? "block" : "none" }}>
            <XhsSection onSendToObfuscate={handleSendToObfuscate} />
          </div>
          <div style={{ display: tab === "obfuscate" ? "block" : "none" }}>
            <ObfuscateSection externalImageUrl={pendingImageUrl} />
          </div>
        </div>

        {/* SEO Description */}
        <section className="seo-content rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 mb-5 sm:mb-6">
          <h2>免费在线工具</h2>
          <p>
            小番茄工具箱是一款免费的在线图片处理工具，集成了<strong>小红书无水印图片下载</strong>和<strong>小番茄图片混淆/解混淆</strong>两大功能。
            无需安装任何软件，打开网页即可使用，完美支持手机和电脑。
          </p>

          <h3>小红书去水印下载</h3>
          <p>
            从小红书 App 复制笔记链接，粘贴到输入框即可一键解析并下载高清无水印原图。
            支持多种链接格式，包括完整链接、xhslink 短链接和 App 分享文本。
          </p>

          <h3>图片混淆与解混淆</h3>
          <p>
            支持 6 种图片混淆算法，包括经典的小番茄混淆（Gilbert 曲线）、方块混淆、行像素混淆、逐像素混淆，
            以及基于混沌映射的 PicEncrypt 模式。所有图片处理均在浏览器本地完成，保护你的隐私安全。
          </p>
        </section>

        {/* FAQ */}
        <FaqSection />

        {/* Footer */}
        <footer className="text-center text-xs text-[var(--text-secondary)] mt-8 mb-4 space-y-1">
          <p>图片混淆在本地浏览器完成，不会上传到服务器</p>
          <p>小红书链接解析通过服务端代理 · 图片直接从 CDN 获取</p>
        </footer>
      </div>
    </main>
  );
}
