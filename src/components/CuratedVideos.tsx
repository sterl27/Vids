import React, { useRef, useState } from "react";
import { CuratedVideo, VideoFeature } from "../types";
import { Upload, Video, Clock, Check, Sparkles } from "lucide-react";

interface CuratedVideosProps {
  onVideoSelect: (
    url: string,
    title: string,
    duration: number,
    metadata?: {
      resolution?: string;
      frameRate?: string | number;
      fileSize?: string;
      codec?: string;
    }
  ) => void;
  selectedUrl: string;
  theme?: "light" | "dark-hc";
}

export const CURATED_VIDEOS: CuratedVideo[] = [
  {
    id: "street-traffic",
    title: "City Traffic & Urban Movement",
    category: "Street Scene",
    url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    duration: 15,
    recommendedFeatures: ["label_detection", "object_tracking", "person_detection"],
    description: "High-definition urban vehicle navigation, traffic light intersections, and dynamic tracking flows.",
    resolution: "1920x1080 (1080p)",
    frameRate: "30 fps",
    fileSize: "4.8 MB",
    codec: "H.264 / AVC"
  },
  {
    id: "talking-presenter",
    title: "Technology Showcase & Presenter",
    category: "Interview / Presentation",
    url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4",
    duration: 15,
    recommendedFeatures: ["face_detection", "speech_transcription", "text_detection"],
    description: "Presenter demonstration with on-screen dialogue, typography markers, and expressive facial motion.",
    resolution: "1920x1080 (1080p)",
    frameRate: "30 fps",
    fileSize: "5.2 MB",
    codec: "H.264 / AVC"
  },
  {
    id: "business-setup",
    title: "Studio Lab & Brand Signage",
    category: "Corporate / Sci-Fi",
    url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
    duration: 12,
    recommendedFeatures: ["logo_recognition", "text_detection", "label_detection"],
    description: "Cinematic studio scene featuring technological equipment, branded insignias, and visual labels.",
    resolution: "1920x1080 (1080p)",
    frameRate: "24 fps",
    fileSize: "6.5 MB",
    codec: "H.264 / AVC"
  },
  {
    id: "security-corridor",
    title: "Wildlife Nature & Safety Track",
    category: "Nature & Safety",
    url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    duration: 10,
    recommendedFeatures: ["explicit_content", "person_detection", "shot_change"],
    description: "Open-source nature animation tracking animal characters, environmental safety sweeps, and shot changes.",
    resolution: "1920x1080 (1080p)",
    frameRate: "30 fps",
    fileSize: "3.8 MB",
    codec: "H.264 / AVC"
  }
];

export const CuratedVideos: React.FC<CuratedVideosProps> = ({
  onVideoSelect,
  selectedUrl,
  theme = "dark-hc",
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [customVideoName, setCustomVideoName] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      loadVideoFile(file);
    }
  };

  const loadVideoFile = (file: File) => {
    const url = URL.createObjectURL(file);
    setCustomVideoName(file.name);

    // Create temporary video element to read duration and resolution
    const tempVideo = document.createElement("video");
    tempVideo.src = url;
    tempVideo.onloadedmetadata = () => {
      const w = tempVideo.videoWidth;
      const h = tempVideo.videoHeight;
      const resolution = w && h ? `${w}x${h}` : "1920x1080 (1080p)";
      const fileSize = (file.size / (1024 * 1024)).toFixed(1) + " MB";
      const frameRate = "30 fps"; // standard default for web uploads
      const codec = "H.264 / AVC"; // common browser decode format

      onVideoSelect(url, file.name, tempVideo.duration || 10, {
        resolution,
        frameRate,
        fileSize,
        codec,
      });
    };
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("video/")) {
      loadVideoFile(file);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-semibold text-zinc-100 flex items-center gap-2">
          <Video className="h-5 w-5 text-indigo-400" />
          Select Video Source
        </h3>
        {customVideoName && (
          <span className="text-xs bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded-full font-mono max-w-[150px] truncate">
            Custom: {customVideoName}
          </span>
        )}
      </div>

      {/* Drag & Drop File Upload */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative group cursor-pointer border-2 border-dashed rounded-xl p-5 text-center transition-all ${
          isDragging
            ? "border-indigo-400 bg-indigo-950/20"
            : "border-zinc-800 hover:border-zinc-700 bg-zinc-900/10 hover:bg-zinc-900/20"
        }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="video/*"
          className="hidden"
        />
        <div className="flex flex-col items-center justify-center space-y-2">
          <div className="p-3 bg-zinc-900/80 rounded-lg text-zinc-400 group-hover:text-indigo-400 group-hover:bg-indigo-950/40 transition-colors border border-zinc-800">
            <Upload className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-200">
              Drag & drop your own MP4 video or <span className="text-indigo-400 underline">browse</span>
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              Supports any common web-supported video format (.mp4, .webm)
            </p>
          </div>
        </div>
      </div>

      <div className="relative flex items-center py-2">
        <div className="flex-grow border-t border-zinc-900"></div>
        <span className="flex-shrink mx-4 text-xs font-mono text-zinc-600 uppercase tracking-wider">Or Use Curated Stock Clips</span>
        <div className="flex-grow border-t border-zinc-900"></div>
      </div>

      {/* Curated Library Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {CURATED_VIDEOS.map((video) => {
          const isSelected = selectedUrl === video.url;
          return (
            <div
              key={video.id}
              onClick={() => {
                setCustomVideoName(null);
                onVideoSelect(video.url, video.title, video.duration);
              }}
              className={`group flex flex-col justify-between p-4 rounded-xl border text-left cursor-pointer transition-all ${
                isSelected
                  ? "border-indigo-500 bg-indigo-950/10 shadow-lg shadow-indigo-950/20"
                  : "border-zinc-900 bg-zinc-950/40 hover:border-zinc-700 hover:bg-zinc-950/80"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[10px] uppercase font-mono tracking-wider font-semibold text-zinc-500">
                    {video.category}
                  </span>
                  <div className="flex items-center text-xs font-mono text-zinc-400 gap-1 bg-zinc-900/60 border border-zinc-800/80 px-1.5 py-0.5 rounded">
                    <Clock className="h-3 w-3" />
                    {video.duration}s
                  </div>
                </div>
                <h4 className="font-display font-medium text-sm text-zinc-200 mt-1 group-hover:text-indigo-300 transition-colors">
                  {video.title}
                </h4>
                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed line-clamp-2">
                  {video.description}
                </p>
              </div>

              <div className="mt-3 pt-3 border-t border-zinc-900 flex flex-wrap gap-1 items-center justify-between">
                <div className="flex flex-wrap gap-1">
                  {video.recommendedFeatures.slice(0, 2).map((feat) => (
                    <span
                      key={feat}
                      className="text-[10px] font-mono bg-zinc-900 text-zinc-300 px-1.5 py-0.5 rounded border border-zinc-800"
                    >
                      {feat.replace("_", " ")}
                    </span>
                  ))}
                </div>
                {isSelected && (
                  <span className="text-xs text-indigo-400 font-medium flex items-center gap-1">
                    <Check className="h-3.5 w-3.5 stroke-[3]" /> Active
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
