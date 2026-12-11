"use client";

import { ExternalLink, PlayCircle, X } from "lucide-react";
import { Lang } from "@/lib/types";
import { SessionVideoGuide } from "@/lib/videoGuides";

interface VideoGuideModalProps {
  lang: Lang;
  video: SessionVideoGuide | null;
  onClose: () => void;
}

export function VideoGuideModal({ lang, video, onClose }: VideoGuideModalProps) {
  if (!video) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0A2463]/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      data-testid="video-guide-modal"
    >
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <PlayCircle className="h-5 w-5 text-[#FF6B00]" />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#FF6B00]">
                Peykrun • {video.topic[lang]}
              </div>
              <h3 className="font-display text-sm font-extrabold text-[#0A2463] dark:text-white">
                {video.title[lang]}
              </h3>
            </div>
          </div>
          <button
            type="button"
            data-testid="video-modal-close"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="aspect-video w-full bg-black">
          <iframe
            src={video.embedUrl}
            title={video.title[lang]}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>

        <div className="flex items-center justify-between px-5 py-3 text-xs">
          <span className="text-slate-500 dark:text-slate-400">
            YouTube ID: <code className="font-mono font-bold">{video.youtubeId}</code>
          </span>
          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-[#FF6B00] hover:underline"
          >
            {lang === "tr" ? "YouTube'da Aç" : "Open on YouTube"}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
