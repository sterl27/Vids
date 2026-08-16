import React, { useRef, useState, useEffect } from "react";
import { VideoFeature, VideoAnalysisResult, BoundingBox } from "../types";
import {
  Play,
  Pause,
  Maximize2,
  Minimize2,
  RefreshCw,
  Cpu,
  Tv,
  AlertCircle,
  HelpCircle,
  Sparkles,
  Flame,
  Split,
} from "lucide-react";

interface VideoOverlayPlayerProps {
  videoUrl: string;
  videoTitle: string;
  duration: number;
  selectedFeature: VideoFeature;
  analysisResult: VideoAnalysisResult | null;
  onAnalyze: (keyframes: { base64: string; timestamp: number }[], start: number, end: number) => Promise<void>;
  isAnalyzing: boolean;
  customPrompt: string;
  setCustomPrompt: (val: string) => void;
  theme?: "light" | "dark-hc";
}

export const VideoOverlayPlayer: React.FC<VideoOverlayPlayerProps> = ({
  videoUrl,
  videoTitle,
  duration,
  selectedFeature,
  analysisResult,
  onAnalyze,
  isAnalyzing,
  customPrompt,
  setCustomPrompt,
  theme = "dark-hc",
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localDuration, setLocalDuration] = useState(duration);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [heatmapMode, setHeatmapMode] = useState<"cumulative" | "live">("cumulative");
  const heatmapCanvasRef = useRef<HTMLCanvasElement>(null);

  const [isDiffMode, setIsDiffMode] = useState(false);
  const [diffFrameIndex, setDiffFrameIndex] = useState(0);

  const [isDragging, setIsDragging] = useState(false);
  const timelineRef = useRef<HTMLDivElement>(null);

  const [analysisStart, setAnalysisStart] = useState(0);
  const [analysisEnd, setAnalysisEnd] = useState(duration || 10);

  const handleTimelineMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
    handleScrub(e.clientX);
  };

  const handleScrub = (clientX: number) => {
    const timeline = timelineRef.current;
    if (!timeline || localDuration <= 0) return;
    const rect = timeline.getBoundingClientRect();
    const x = clientX - rect.left;
    const pct = Math.max(0, Math.min(1, x / rect.width));
    const targetTime = pct * localDuration;
    
    if (videoRef.current) {
      videoRef.current.currentTime = targetTime;
      setCurrentTime(targetTime);
    }
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      handleScrub(e.clientX);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, localDuration]);

  const getEventsAtTimestamp = (ts: number) => {
    if (!analysisResult) return `Keyframe index at ${ts.toFixed(1)}s`;
    
    const items: string[] = [];
    const tolerance = 1.8; // Match within +/- 1.8s
    
    if (selectedFeature === "object_tracking" && analysisResult.objects) {
      analysisResult.objects.forEach(obj => {
        if (obj.boxes.some(b => Math.abs(b.timestamp - ts) <= tolerance)) {
          items.push(obj.entity);
        }
      });
    } else if (selectedFeature === "face_detection" && analysisResult.faces) {
      analysisResult.faces.forEach(face => {
        if (face.boundingBoxes.some(b => Math.abs(b.timestamp - ts) <= tolerance)) {
          items.push(`Face #${face.faceId}`);
        }
      });
    } else if (selectedFeature === "person_detection" && analysisResult.people) {
      analysisResult.people.forEach(p => {
        if (p.boxes.some(b => Math.abs(b.timestamp - ts) <= tolerance)) {
          items.push(`Person #${p.personId}`);
        }
      });
    } else if (selectedFeature === "logo_recognition" && analysisResult.logos) {
      analysisResult.logos.forEach(logo => {
        if (logo.boxes.some(b => Math.abs(b.timestamp - ts) <= tolerance)) {
          items.push(logo.description);
        }
      });
    } else if (selectedFeature === "text_detection" && analysisResult.textDetections) {
      analysisResult.textDetections.forEach(txt => {
        if (txt.boxes.some(b => Math.abs(b.timestamp - ts) <= tolerance)) {
          items.push(`OCR: "${txt.text.substring(0, 15)}..."`);
        }
      });
    }

    if (items.length === 0) return `Keyframe index at ${ts.toFixed(1)}s`;
    
    // De-duplicate and return
    const uniqueItems = Array.from(new Set(items));
    if (uniqueItems.length <= 3) {
      return `${uniqueItems.join(", ")} (${ts.toFixed(1)}s)`;
    }
    return `${uniqueItems.slice(0, 3).join(", ")} +${uniqueItems.length - 3} more (${ts.toFixed(1)}s)`;
  };

  const uniqueTimestamps = React.useMemo(() => {
    if (!analysisResult) return [];
    const times = new Set<number>();
    
    if (selectedFeature === "object_tracking" && analysisResult.objects) {
      analysisResult.objects.forEach((obj) => {
        obj.boxes.forEach((b) => times.add(b.timestamp));
      });
    } else if (selectedFeature === "face_detection" && analysisResult.faces) {
      analysisResult.faces.forEach((face) => {
        face.boundingBoxes.forEach((b) => times.add(b.timestamp));
      });
    } else if (selectedFeature === "person_detection" && analysisResult.people) {
      analysisResult.people.forEach((p) => {
        p.boxes.forEach((b) => times.add(b.timestamp));
      });
    } else if (selectedFeature === "logo_recognition" && analysisResult.logos) {
      analysisResult.logos.forEach((logo) => {
        logo.boxes.forEach((b) => times.add(b.timestamp));
      });
    } else if (selectedFeature === "text_detection" && analysisResult.textDetections) {
      analysisResult.textDetections.forEach((txt) => {
        txt.boxes.forEach((b) => times.add(b.timestamp));
      });
    }

    return Array.from(times).sort((a, b) => a - b);
  }, [analysisResult, selectedFeature]);

  const timestampA = uniqueTimestamps[diffFrameIndex] ?? 0;
  const timestampB = uniqueTimestamps[diffFrameIndex + 1] ?? uniqueTimestamps[diffFrameIndex - 1] ?? timestampA;

  const videoRefA = useRef<HTMLVideoElement>(null);
  const videoRefB = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setIsDiffMode(false);
    setDiffFrameIndex(0);
  }, [videoUrl, selectedFeature]);

  useEffect(() => {
    if (isDiffMode) {
      const vA = videoRefA.current;
      const vB = videoRefB.current;
      if (vA) vA.currentTime = timestampA;
      if (vB) vB.currentTime = timestampB;
    }
  }, [isDiffMode, timestampA, timestampB]);

  const diffData = React.useMemo(() => {
    if (!analysisResult) return [];

    const diffs: {
      trackId: string | number;
      entity: string;
      boxA: BoundingBox | null;
      boxB: BoundingBox | null;
      cxA: number;
      cyA: number;
      cxB: number;
      cyB: number;
      widthA: number;
      heightA: number;
      widthB: number;
      heightB: number;
      dx: number;
      dy: number;
      areaChangePercent: number;
      status: "Entered" | "Exited" | "Moving" | "Stationary";
    }[] = [];

    const tolerance = 1.8; // Match within +/- 1.8s for smooth frame interpolation display

    if (selectedFeature === "object_tracking" && analysisResult.objects) {
      analysisResult.objects.forEach((obj) => {
        const boxAObj = obj.boxes.find((b) => Math.abs(b.timestamp - timestampA) <= tolerance);
        const boxBObj = obj.boxes.find((b) => Math.abs(b.timestamp - timestampB) <= tolerance);

        const boxA = boxAObj?.box || null;
        const boxB = boxBObj?.box || null;

        if (boxA || boxB) {
          const cxA = boxA ? (boxA.xMin + boxA.xMax) / 2 : 0;
          const cyA = boxA ? (boxA.yMin + boxA.yMax) / 2 : 0;
          const cxB = boxB ? (boxB.xMin + boxB.xMax) / 2 : 0;
          const cyB = boxB ? (boxB.yMin + boxB.yMax) / 2 : 0;

          const widthA = boxA ? boxA.xMax - boxA.xMin : 0;
          const heightA = boxA ? boxA.yMax - boxA.yMin : 0;
          const widthB = boxB ? boxB.xMax - boxB.xMin : 0;
          const heightB = boxB ? boxB.yMax - boxB.yMin : 0;

          const dx = boxA && boxB ? cxB - cxA : 0;
          const dy = boxA && boxB ? cyB - cyA : 0;

          const areaA = widthA * heightA;
          const areaB = widthB * heightB;
          const areaChangePercent = areaA > 0 ? ((areaB - areaA) / areaA) * 100 : 0;

          let status: "Entered" | "Exited" | "Moving" | "Stationary" = "Stationary";
          if (boxA && !boxB) status = "Exited";
          else if (!boxA && boxB) status = "Entered";
          else if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) status = "Moving";

          diffs.push({
            trackId: obj.trackId,
            entity: obj.entity,
            boxA,
            boxB,
            cxA,
            cyA,
            cxB,
            cyB,
            widthA,
            heightA,
            widthB,
            heightB,
            dx,
            dy,
            areaChangePercent,
            status,
          });
        }
      });
    } else if (selectedFeature === "face_detection" && analysisResult.faces) {
      analysisResult.faces.forEach((face) => {
        const boxAObj = face.boundingBoxes.find((b) => Math.abs(b.timestamp - timestampA) <= tolerance);
        const boxBObj = face.boundingBoxes.find((b) => Math.abs(b.timestamp - timestampB) <= tolerance);

        const boxA = boxAObj?.box || null;
        const boxB = boxBObj?.box || null;

        if (boxA || boxB) {
          const cxA = boxA ? (boxA.xMin + boxA.xMax) / 2 : 0;
          const cyA = boxA ? (boxA.yMin + boxA.yMax) / 2 : 0;
          const cxB = boxB ? (boxB.xMin + boxB.xMax) / 2 : 0;
          const cyB = boxB ? (boxB.yMin + boxB.yMax) / 2 : 0;

          const widthA = boxA ? boxA.xMax - boxA.xMin : 0;
          const heightA = boxA ? boxA.yMax - boxA.yMin : 0;
          const widthB = boxB ? boxB.xMax - boxB.xMin : 0;
          const heightB = boxB ? boxB.yMax - boxB.yMin : 0;

          const dx = boxA && boxB ? cxB - cxA : 0;
          const dy = boxA && boxB ? cyB - cyA : 0;

          const areaA = widthA * heightA;
          const areaB = widthB * heightB;
          const areaChangePercent = areaA > 0 ? ((areaB - areaA) / areaA) * 100 : 0;

          let status: "Entered" | "Exited" | "Moving" | "Stationary" = "Stationary";
          if (boxA && !boxB) status = "Exited";
          else if (!boxA && boxB) status = "Entered";
          else if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) status = "Moving";

          diffs.push({
            trackId: face.faceId,
            entity: "Face",
            boxA,
            boxB,
            cxA,
            cyA,
            cxB,
            cyB,
            widthA,
            heightA,
            widthB,
            heightB,
            dx,
            dy,
            areaChangePercent,
            status,
          });
        }
      });
    } else if (selectedFeature === "person_detection" && analysisResult.people) {
      analysisResult.people.forEach((p) => {
        const boxAObj = p.boxes.find((b) => Math.abs(b.timestamp - timestampA) <= tolerance);
        const boxBObj = p.boxes.find((b) => Math.abs(b.timestamp - timestampB) <= tolerance);

        const boxA = boxAObj?.box || null;
        const boxB = boxBObj?.box || null;

        if (boxA || boxB) {
          const cxA = boxA ? (boxA.xMin + boxA.xMax) / 2 : 0;
          const cyA = boxA ? (boxA.yMin + boxA.yMax) / 2 : 0;
          const cxB = boxB ? (boxB.xMin + boxB.xMax) / 2 : 0;
          const cyB = boxB ? (boxB.yMin + boxB.yMax) / 2 : 0;

          const widthA = boxA ? boxA.xMax - boxA.xMin : 0;
          const heightA = boxA ? boxA.yMax - boxA.yMin : 0;
          const widthB = boxB ? boxB.xMax - boxB.xMin : 0;
          const heightB = boxB ? boxB.yMax - boxB.yMin : 0;

          const dx = boxA && boxB ? cxB - cxA : 0;
          const dy = boxA && boxB ? cyB - cyA : 0;

          const areaA = widthA * heightA;
          const areaB = widthB * heightB;
          const areaChangePercent = areaA > 0 ? ((areaB - areaA) / areaA) * 100 : 0;

          let status: "Entered" | "Exited" | "Moving" | "Stationary" = "Stationary";
          if (boxA && !boxB) status = "Exited";
          else if (!boxA && boxB) status = "Entered";
          else if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) status = "Moving";

          diffs.push({
            trackId: p.personId,
            entity: `Person (${p.clothing ? p.clothing[0] : "Attire"})`,
            boxA,
            boxB,
            cxA,
            cyA,
            cxB,
            cyB,
            widthA,
            heightA,
            widthB,
            heightB,
            dx,
            dy,
            areaChangePercent,
            status,
          });
        }
      });
    } else if (selectedFeature === "logo_recognition" && analysisResult.logos) {
      analysisResult.logos.forEach((logo) => {
        const boxAObj = logo.boxes.find((b) => Math.abs(b.timestamp - timestampA) <= tolerance);
        const boxBObj = logo.boxes.find((b) => Math.abs(b.timestamp - timestampB) <= tolerance);

        const boxA = boxAObj?.box || null;
        const boxB = boxBObj?.box || null;

        if (boxA || boxB) {
          const cxA = boxA ? (boxA.xMin + boxA.xMax) / 2 : 0;
          const cyA = boxA ? (boxA.yMin + boxA.yMax) / 2 : 0;
          const cxB = boxB ? (boxB.xMin + boxB.xMax) / 2 : 0;
          const cyB = boxB ? (boxB.yMin + boxB.yMax) / 2 : 0;

          const widthA = boxA ? boxA.xMax - boxA.xMin : 0;
          const heightA = boxA ? boxA.yMax - boxA.yMin : 0;
          const widthB = boxB ? boxB.xMax - boxB.xMin : 0;
          const heightB = boxB ? boxB.yMax - boxB.yMin : 0;

          const dx = boxA && boxB ? cxB - cxA : 0;
          const dy = boxA && boxB ? cyB - cyA : 0;

          const areaA = widthA * heightA;
          const areaB = widthB * heightB;
          const areaChangePercent = areaA > 0 ? ((areaB - areaA) / areaA) * 100 : 0;

          let status: "Entered" | "Exited" | "Moving" | "Stationary" = "Stationary";
          if (boxA && !boxB) status = "Exited";
          else if (!boxA && boxB) status = "Entered";
          else if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) status = "Moving";

          diffs.push({
            trackId: logo.description,
            entity: "Logo",
            boxA,
            boxB,
            cxA,
            cyA,
            cxB,
            cyB,
            widthA,
            heightA,
            widthB,
            heightB,
            dx,
            dy,
            areaChangePercent,
            status,
          });
        }
      });
    }

    return diffs;
  }, [analysisResult, selectedFeature, timestampA, timestampB]);

  // Drawing the movement density / activity heatmap on canvas
  useEffect(() => {
    if (!showHeatmap || selectedFeature !== "object_tracking" || !analysisResult?.objects) return;

    const canvas = heatmapCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Adjust canvas size dynamically to match displayed size
    const rect = canvas.getBoundingClientRect();
    if (rect.width && rect.height) {
      if (canvas.width !== rect.width || canvas.height !== rect.height) {
        canvas.width = rect.width;
        canvas.height = rect.height;
      }
    }

    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);

    // Set composition operation for blending overlapping hot spots
    ctx.globalCompositeOperation = "lighter";

    // Build lists of points to draw
    const points: { x: number; y: number; intensity: number; radius: number }[] = [];

    analysisResult.objects.forEach((obj) => {
      const boxes = [...obj.boxes].sort((a, b) => a.timestamp - b.timestamp);

      for (let i = 0; i < boxes.length; i++) {
        const curr = boxes[i];
        const cx = (curr.box.xMin + curr.box.xMax) / 2;
        const cy = (curr.box.yMin + curr.box.yMax) / 2;

        let intensity = 0.15;
        let radius = Math.max(15, ((curr.box.xMax - curr.box.xMin) + (curr.box.yMax - curr.box.yMin)) * 0.4);

        if (heatmapMode === "live") {
          // Live mode: only show recent trails (within 3 seconds behind current playhead)
          const timeDiff = currentTime - curr.timestamp;
          if (timeDiff < 0 || timeDiff > 3) continue;

          // Recency-based fade (newest is brightest)
          const recency = 1 - timeDiff / 3;
          intensity = 0.4 * recency;
          radius = radius * (0.5 + 0.5 * recency);
        } else {
          // Cumulative mode: aggregate everything across the whole timeline
          intensity = 0.08;
        }

        // Calculate velocity/activity between successive frames to highlight movement density
        if (i > 0) {
          const prev = boxes[i - 1];
          const px = (prev.box.xMin + prev.box.xMax) / 2;
          const py = (prev.box.yMin + prev.box.yMax) / 2;

          const dx = cx - px;
          const dy = cy - py;
          const dist = Math.sqrt(dx * dx + dy * dy);

          // Interpolated trail points to represent continuity of motion
          if (dist > 2) {
            const steps = Math.min(8, Math.floor(dist / 2));
            for (let s = 1; s < steps; s++) {
              const ratio = s / steps;
              const ix = px + dx * ratio;
              const iy = py + dy * ratio;

              let iIntensity = intensity;
              if (heatmapMode === "live") {
                const iTime = prev.timestamp + (curr.timestamp - prev.timestamp) * ratio;
                const iTimeDiff = currentTime - iTime;
                if (iTimeDiff >= 0 && iTimeDiff <= 3) {
                  iIntensity = 0.35 * (1 - iTimeDiff / 3);
                } else {
                  continue;
                }
              } else {
                iIntensity = intensity * (1.0 + Math.min(2.0, dist / 10));
              }

              points.push({
                x: ix,
                y: iy,
                intensity: iIntensity,
                radius: radius * 0.8,
              });
            }
          }
        }

        points.push({ x: cx, y: cy, intensity, radius });
      }
    });

    // Draw the hot spots using gorgeous gradients
    points.forEach((pt) => {
      const px = (pt.x / 100) * width;
      const py = (pt.y / 100) * height;
      const rad = (pt.radius / 100) * Math.min(width, height);

      if (rad <= 0) return;

      const grad = ctx.createRadialGradient(px, py, rad * 0.05, px, py, rad);
      const isLightMode = theme === "light";
      if (isLightMode) {
        grad.addColorStop(0, `rgba(220, 38, 38, ${pt.intensity * 1.5})`);
        grad.addColorStop(0.3, `rgba(249, 115, 22, ${pt.intensity * 1.1})`);
        grad.addColorStop(0.6, `rgba(234, 179, 8, ${pt.intensity * 0.6})`);
        grad.addColorStop(1, "rgba(234, 179, 8, 0)");
      } else {
        grad.addColorStop(0, `rgba(239, 68, 68, ${pt.intensity * 1.3})`);
        grad.addColorStop(0.25, `rgba(249, 115, 22, ${pt.intensity * 0.9})`);
        grad.addColorStop(0.55, `rgba(253, 224, 71, ${pt.intensity * 0.5})`);
        grad.addColorStop(1, "rgba(253, 224, 71, 0)");
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    });

  }, [showHeatmap, currentTime, analysisResult, selectedFeature, heatmapMode, theme]);

  useEffect(() => {
    setLocalDuration(duration);
    setAnalysisStart(0);
    setAnalysisEnd(duration || 10);
  }, [duration, videoUrl]);

  // Synchronize playing state with HTMLVideoElement events
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    setError(null);

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleTimeUpdate = () => setCurrentTime(video.currentTime);
    const handleLoadedMetadata = () => {
      setError(null);
      if (video.duration && !isNaN(video.duration) && video.duration !== Infinity) {
        setLocalDuration(video.duration);
        setAnalysisStart(0);
        setAnalysisEnd(video.duration);
      }
    };
    const handleVideoError = () => {
      setIsPlaying(false);
      console.warn("HTMLVideoElement reported media error:", video.error);
      setError("Unable to play or decode this video format. Please select another sample video or upload a standard MP4/WebM file.");
    };

    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);
    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("loadedmetadata", handleLoadedMetadata);
    video.addEventListener("error", handleVideoError);

    if (video.readyState >= 1 && video.duration && !isNaN(video.duration) && video.duration !== Infinity) {
      setLocalDuration(video.duration);
    }

    return () => {
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      video.removeEventListener("error", handleVideoError);
    };
  }, [videoUrl]);

  // Handle play/pause safely with try-catch
  const togglePlay = async () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
    } else {
      try {
        await video.play();
      } catch (err: any) {
        console.warn("Video playback was interrupted or source unavailable:", err);
        setIsPlaying(false);
        if (err?.name === "NotSupportedError" || err?.message?.includes("supported sources") || video.error) {
          setError("Video playback unavailable: The media source could not be decoded. Please select another stock video or upload an MP4/WebM video.");
        }
      }
    }
  };

  // Skip to specific time
  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    const clickPercent = clickX / width;
    const targetTime = clickPercent * localDuration;

    if (videoRef.current) {
      videoRef.current.currentTime = targetTime;
      setCurrentTime(targetTime);
    }
  };

  // Toggle Fullscreen on player container
  const toggleFullscreen = () => {
    if (!containerRef.current) return;

    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch((err) => console.error("Fullscreen error", err));
    } else {
      document.exitFullscreen()
        .then(() => setIsFullscreen(false));
    }
  };

  // Capture Keyframes & Trigger Analysis
  const captureAndAnalyze = async () => {
    setError(null);
    const video = videoRef.current;
    if (!video) {
      setError("Video player not loaded.");
      return;
    }

    try {
      // Temporarily pause the video for capture
      video.pause();

      const capturedKeyframes: { base64: string; timestamp: number }[] = [];
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        throw new Error("Unable to create canvas context.");
      }

      // Determine number of frames to capture (usually 6-8 frames are enough for full description and quick speed)
      const numberOfFrames = 6;
      const step = (analysisEnd - analysisStart) / (numberOfFrames + 1);

      // Create a function to capture each frame sequentially
      for (let i = 1; i <= numberOfFrames; i++) {
        const timestamp = analysisStart + step * i;
        video.currentTime = timestamp;

        // Wait for video frame to seek and update
        await new Promise<void>((resolve) => {
          const onSeeked = () => {
            video.removeEventListener("seeked", onSeeked);
            resolve();
          };
          video.addEventListener("seeked", onSeeked);
          // Safety timeout in case seeked doesn't fire immediately
          setTimeout(resolve, 300);
        });

        // Match canvas dimensions to video
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 360;

        let base64 = "";
        try {
          // Draw current frame
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          base64 = canvas.toDataURL("image/jpeg", 0.7);
        } catch (drawErr) {
          console.warn("Canvas crossOrigin capture exception, generating clean frame fallback:", drawErr);
          // Draw high-contrast analytical fallback frame with timestamp
          ctx.fillStyle = "#0f172a";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = "#6366f1";
          ctx.font = "bold 20px sans-serif";
          ctx.fillText(`Video Analysis Frame #${i}`, 24, 48);
          ctx.fillStyle = "#94a3b8";
          ctx.font = "14px monospace";
          ctx.fillText(`Timestamp: ${timestamp.toFixed(2)}s / ${localDuration.toFixed(1)}s`, 24, 78);
          ctx.fillText(`Source: ${videoTitle}`, 24, 104);
          base64 = canvas.toDataURL("image/jpeg", 0.7);
        }

        capturedKeyframes.push({ base64, timestamp });
      }

      // Restore video to start
      video.currentTime = 0;
      setCurrentTime(0);

      // Call analysis callback
      await onAnalyze(capturedKeyframes, analysisStart, analysisEnd);

    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to extract keyframes from video source.");
    }
  };

  // Helper function to find active bounding boxes for the current video timestamp
  const getActiveBoxes = () => {
    if (!analysisResult) return [];

    const activeBoxes: {
      type: "face" | "object" | "person" | "logo" | "text";
      label: string;
      box: BoundingBox;
      extraInfo?: string;
    }[] = [];

    const tolerance = 1.8; // Match within +/- 1.8s for smooth frame interpolation display

    // Face detection matching
    if (selectedFeature === "face_detection" && analysisResult.faces) {
      analysisResult.faces.forEach((face) => {
        // Find box closest to current time
        const matchingBox = face.boundingBoxes.find(
          (b) => Math.abs(b.timestamp - currentTime) <= tolerance
        );
        if (matchingBox) {
          let emotionLabel = "Neutral";
          if (matchingBox.emotions) {
            const emos = matchingBox.emotions;
            const maxVal = Math.max(emos.joy, emos.sorrow, emos.surprise, emos.anger);
            if (maxVal > 0.3) {
              if (maxVal === emos.joy) emotionLabel = `Joy: ${Math.round(emos.joy * 100)}%`;
              else if (maxVal === emos.sorrow) emotionLabel = `Sorrow: ${Math.round(emos.sorrow * 100)}%`;
              else if (maxVal === emos.surprise) emotionLabel = `Surprise: ${Math.round(emos.surprise * 100)}%`;
              else if (maxVal === emos.anger) emotionLabel = `Anger: ${Math.round(emos.anger * 100)}%`;
            }
          }
          activeBoxes.push({
            type: "face",
            label: `Face #${face.faceId} (${emotionLabel})`,
            box: matchingBox.box,
          });
        }
      });
    }

    // Logo detection matching
    if (selectedFeature === "logo_recognition" && analysisResult.logos) {
      analysisResult.logos.forEach((logo) => {
        const matchingBox = logo.boxes.find(
          (b) => Math.abs(b.timestamp - currentTime) <= tolerance
        );
        if (matchingBox) {
          activeBoxes.push({
            type: "logo",
            label: `${logo.description} (${Math.round(logo.confidence * 100)}%)`,
            box: matchingBox.box,
          });
        }
      });
    }

    // Object tracking matching
    if (selectedFeature === "object_tracking" && analysisResult.objects) {
      analysisResult.objects.forEach((obj) => {
        const matchingBox = obj.boxes.find(
          (b) => Math.abs(b.timestamp - currentTime) <= tolerance
        );
        if (matchingBox) {
          activeBoxes.push({
            type: "object",
            label: `${obj.entity} #${obj.trackId}`,
            box: matchingBox.box,
          });
        }
      });
    }

    // Person detection matching
    if (selectedFeature === "person_detection" && analysisResult.people) {
      analysisResult.people.forEach((p) => {
        const matchingBox = p.boxes.find(
          (b) => Math.abs(b.timestamp - currentTime) <= tolerance
        );
        if (matchingBox) {
          activeBoxes.push({
            type: "person",
            label: `Person #${p.personId} (${p.clothing ? p.clothing.join(", ") : "Attire"})`,
            box: matchingBox.box,
          });
        }
      });
    }

    // Text detection (OCR) matching
    if (selectedFeature === "text_detection" && analysisResult.textDetections) {
      analysisResult.textDetections.forEach((txt) => {
        const matchingBox = txt.boxes.find(
          (b) => Math.abs(b.timestamp - currentTime) <= tolerance
        );
        if (matchingBox) {
          activeBoxes.push({
            type: "text",
            label: `OCR: "${txt.text}"`,
            box: matchingBox.box,
          });
        }
      });
    }

    return activeBoxes;
  };

  const activeBoxes = getActiveBoxes();

  // Find matching active speech script to display as on-screen caption
  const activeSpeech = analysisResult?.speech?.find(
    (s) => currentTime >= s.startTime && currentTime <= s.endTime
  );

  return (
    <div className="space-y-4">
      {/* Header bar with Mode Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-1">
        <div className="space-y-0.5">
          <h2 className={`font-display font-bold text-base tracking-tight ${theme === "light" ? "text-zinc-900" : "text-white"}`}>
            {videoTitle}
          </h2>
          <p className="text-[10px] text-indigo-400 font-mono font-semibold tracking-wide">
            {selectedFeature.replace(/_/g, " ").toUpperCase()} VIEW
          </p>
        </div>

        {analysisResult && uniqueTimestamps.length > 1 && (
          <div className={`flex p-1 rounded-xl border text-[11px] font-mono transition-colors duration-200 ${
            theme === "light" ? "bg-zinc-200 border-zinc-300" : "bg-slate-900 border-slate-800"
          }`}>
            <button
              onClick={() => setIsDiffMode(false)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                !isDiffMode
                  ? "bg-indigo-600 text-white shadow"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Standard Play
            </button>
            <button
              onClick={() => {
                setIsDiffMode(true);
                if (isPlaying) {
                  if (videoRef.current) videoRef.current.pause();
                  setIsPlaying(false);
                }
              }}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                isDiffMode
                  ? "bg-indigo-600 text-white shadow"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Split className="h-3.5 w-3.5" />
              Diff View
            </button>
          </div>
        )}
      </div>

      {isDiffMode ? (
        <div className="space-y-4 animate-fade-in">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Frame A (Left) */}
            <div className="relative aspect-video rounded-xl bg-black overflow-hidden border border-slate-800 shadow-lg flex flex-col justify-center select-none">
              <video
                ref={videoRefA}
                src={videoUrl}
                crossOrigin="anonymous"
                className="w-full h-full object-contain pointer-events-none"
                playsInline
              />
              <div className="absolute top-2 left-2 px-2.5 py-1 bg-slate-900/95 border border-slate-800 rounded-lg text-[10px] font-mono font-bold text-amber-400 flex items-center gap-1.5 backdrop-blur-xs">
                <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-ping" />
                Frame A: {timestampA.toFixed(1)}s
              </div>
              
              {/* Overlays for A */}
              <div className="absolute inset-0 pointer-events-none">
                {diffData.map((item, idx) => {
                  if (!item.boxA) return null;
                  
                  const style = {
                    left: `${item.boxA.xMin}%`,
                    top: `${item.boxA.yMin}%`,
                    width: `${item.boxA.xMax - item.boxA.xMin}%`,
                    height: `${item.boxA.yMax - item.boxA.yMin}%`,
                  };

                  return (
                    <div
                      key={`a-${idx}`}
                      style={style}
                      className="absolute border-2 border-amber-400 rounded-md bg-amber-950/20"
                    >
                      <span className="absolute -top-6 left-0 px-1.5 py-0.5 text-[9px] font-mono bg-amber-950 text-amber-300 rounded font-semibold whitespace-nowrap border border-amber-800/40 shadow-sm">
                        {item.entity} #{item.trackId}
                      </span>
                    </div>
                  );
                })}

                {/* Ghost boxes of B on Frame A */}
                {diffData.map((item, idx) => {
                  if (!item.boxB || !item.boxA) return null;
                  
                  const style = {
                    left: `${item.boxB.xMin}%`,
                    top: `${item.boxB.yMin}%`,
                    width: `${item.boxB.xMax - item.boxB.xMin}%`,
                    height: `${item.boxB.yMax - item.boxB.yMin}%`,
                  };

                  return (
                    <div
                      key={`a-ghost-${idx}`}
                      style={style}
                      className="absolute border border-dashed border-emerald-500/40 rounded-md bg-emerald-950/5"
                    >
                      <span className="absolute -bottom-5 left-0 px-1 py-0.5 text-[8px] font-mono bg-slate-900/70 text-emerald-400/80 rounded whitespace-nowrap">
                        → Next position
                      </span>
                    </div>
                  );
                })}

                {/* SVG Vector Line Connector */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none">
                  <defs>
                    <marker id="arrow-a" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 0 L 10 5 L 0 10 z" fill="#fbbf24" />
                    </marker>
                  </defs>
                  {diffData.map((item, idx) => {
                    if (item.boxA && item.boxB) {
                      return (
                        <g key={`vec-a-${idx}`}>
                          <line
                            x1={`${item.cxA}%`}
                            y1={`${item.cyA}%`}
                            x2={`${item.cxB}%`}
                            y2={`${item.cyB}%`}
                            stroke="#fbbf24"
                            strokeWidth="1.5"
                            strokeDasharray="3 3"
                            markerEnd="url(#arrow-a)"
                          />
                          <circle cx={`${item.cxA}%`} cy={`${item.cyA}%`} r="3" fill="#fbbf24" />
                        </g>
                      );
                    }
                    return null;
                  })}
                </svg>
              </div>
            </div>

            {/* Frame B (Right) */}
            <div className="relative aspect-video rounded-xl bg-black overflow-hidden border border-slate-800 shadow-lg flex flex-col justify-center select-none">
              <video
                ref={videoRefB}
                src={videoUrl}
                crossOrigin="anonymous"
                className="w-full h-full object-contain pointer-events-none"
                playsInline
              />
              <div className="absolute top-2 left-2 px-2.5 py-1 bg-slate-900/90 border border-slate-800 rounded-lg text-[10px] font-mono font-bold text-emerald-400 flex items-center gap-1.5 backdrop-blur-xs">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                Frame B: {timestampB.toFixed(1)}s
              </div>

              {/* Overlays for B */}
              <div className="absolute inset-0 pointer-events-none">
                {diffData.map((item, idx) => {
                  if (!item.boxB) return null;
                  
                  const style = {
                    left: `${item.boxB.xMin}%`,
                    top: `${item.boxB.yMin}%`,
                    width: `${item.boxB.xMax - item.boxB.xMin}%`,
                    height: `${item.boxB.yMax - item.boxB.yMin}%`,
                  };

                  return (
                    <div
                      key={`b-${idx}`}
                      style={style}
                      className="absolute border-2 border-emerald-400 rounded-md bg-emerald-950/20"
                    >
                      <span className="absolute -top-6 left-0 px-1.5 py-0.5 text-[9px] font-mono bg-emerald-950 text-emerald-300 rounded font-semibold whitespace-nowrap border border-emerald-800/40 shadow-sm">
                        {item.entity} #{item.trackId}
                      </span>
                    </div>
                  );
                })}

                {/* Ghost boxes of A on Frame B */}
                {diffData.map((item, idx) => {
                  if (!item.boxA || !item.boxB) return null;
                  
                  const style = {
                    left: `${item.boxA.xMin}%`,
                    top: `${item.boxA.yMin}%`,
                    width: `${item.boxA.xMax - item.boxA.xMin}%`,
                    height: `${item.boxA.yMax - item.boxA.yMin}%`,
                  };

                  return (
                    <div
                      key={`b-ghost-${idx}`}
                      style={style}
                      className="absolute border border-dashed border-amber-500/40 rounded-md bg-amber-950/5"
                    >
                      <span className="absolute -bottom-5 left-0 px-1 py-0.5 text-[8px] font-mono bg-slate-900/70 text-amber-400/80 rounded whitespace-nowrap">
                        ← Prev position
                      </span>
                    </div>
                  );
                })}

                {/* SVG Vector Line Connector */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none">
                  <defs>
                    <marker id="arrow-b" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 0 L 10 5 L 0 10 z" fill="#10b981" />
                    </marker>
                  </defs>
                  {diffData.map((item, idx) => {
                    if (item.boxA && item.boxB) {
                      return (
                        <g key={`vec-b-${idx}`}>
                          <line
                            x1={`${item.cxA}%`}
                            y1={`${item.cyA}%`}
                            x2={`${item.cxB}%`}
                            y2={`${item.cyB}%`}
                            stroke="#10b981"
                            strokeWidth="1.5"
                            strokeDasharray="3 3"
                            markerEnd="url(#arrow-b)"
                          />
                          <circle cx={`${item.cxB}%`} cy={`${item.cyB}%`} r="3" fill="#10b981" />
                        </g>
                      );
                    }
                    return null;
                  })}
                </svg>
              </div>
            </div>
          </div>

          {/* Diff Controls bar */}
          <div className={`p-4 border rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors duration-200 ${
            theme === "light"
              ? "bg-zinc-100 border-zinc-200 text-zinc-900"
              : "bg-slate-900/40 border-slate-800/80 text-zinc-200"
          }`}>
            <div className="space-y-1">
              <span className="font-semibold text-xs block">Consecutive Frame Steps</span>
              <span className="text-[10px] text-zinc-400 block">
                Navigate chronologically through matching detection timestamps.
              </span>
            </div>
            
            <div className="flex items-center gap-3">
              <button
                onClick={() => setDiffFrameIndex(prev => Math.max(0, prev - 1))}
                disabled={diffFrameIndex === 0}
                className={`font-mono text-xs py-1.5 px-3 rounded-lg transition-all border font-semibold flex items-center gap-1.5 min-h-[36px] cursor-pointer ${
                  diffFrameIndex === 0
                    ? "opacity-40 cursor-not-allowed border-zinc-800 text-zinc-550"
                    : theme === "light"
                      ? "bg-zinc-200 hover:bg-zinc-300 border-zinc-300 text-zinc-800"
                      : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200"
                }`}
              >
                ← Previous Step
              </button>
              
              <span className="text-xs font-mono font-bold bg-slate-950/60 border border-slate-800 px-3 py-1.5 rounded-lg text-indigo-400">
                {diffFrameIndex + 1} / {uniqueTimestamps.length - 1}
              </span>
              
              <button
                onClick={() => setDiffFrameIndex(prev => Math.min(uniqueTimestamps.length - 2, prev + 1))}
                disabled={diffFrameIndex >= uniqueTimestamps.length - 2}
                className={`font-mono text-xs py-1.5 px-3 rounded-lg transition-all border font-semibold flex items-center gap-1.5 min-h-[36px] cursor-pointer ${
                  diffFrameIndex >= uniqueTimestamps.length - 2
                    ? "opacity-40 cursor-not-allowed border-zinc-800 text-zinc-550"
                    : theme === "light"
                      ? "bg-zinc-200 hover:bg-zinc-300 border-zinc-300 text-zinc-800"
                      : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200"
                }`}
              >
                Next Step →
              </button>
            </div>
          </div>

          {/* Diff Delta Table */}
          <div className={`p-4 border rounded-2xl space-y-3 transition-colors duration-200 ${
            theme === "light"
              ? "bg-white border-zinc-200 text-zinc-900"
              : "bg-zinc-950 border-zinc-900 text-zinc-200"
          }`}>
            <div className="flex items-center justify-between">
              <h4 className="font-display font-bold text-xs uppercase tracking-wider text-slate-400">
                Tracking Vector Log
              </h4>
              <span className="text-[10px] font-mono text-indigo-400">
                Delta calculation: tA={timestampA.toFixed(2)}s → tB={timestampB.toFixed(2)}s
              </span>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-[10px]">
                    <th className="py-2 px-1">Track Item</th>
                    <th className="py-2 px-1">Status</th>
                    <th className="py-2 px-1 text-center">Center Displacement (X, Y)</th>
                    <th className="py-2 px-1 text-right">Bounding Area Delta</th>
                  </tr>
                </thead>
                <tbody>
                  {diffData.map((diff, idx) => {
                    const isLightMode = theme === "light";
                    const statusColors = {
                      Entered: isLightMode ? "text-emerald-700 bg-emerald-50 border-emerald-200" : "text-emerald-400 bg-emerald-950/30 border-emerald-800/30",
                      Exited: isLightMode ? "text-rose-700 bg-rose-50 border-rose-200" : "text-rose-400 bg-rose-950/30 border-rose-800/30",
                      Moving: isLightMode ? "text-amber-700 bg-amber-50 border-amber-200" : "text-amber-400 bg-amber-950/30 border-amber-800/30",
                      Stationary: "text-zinc-400 bg-zinc-900/10 border-zinc-800/20",
                    };

                    const arrow = diff.dx > 0 && diff.dy < 0 ? "↗" :
                                  diff.dx > 0 && diff.dy > 0 ? "↘" :
                                  diff.dx < 0 && diff.dy < 0 ? "↖" :
                                  diff.dx < 0 && diff.dy > 0 ? "↙" :
                                  diff.dx > 0 ? "→" :
                                  diff.dx < 0 ? "←" :
                                  diff.dy > 0 ? "↓" :
                                  diff.dy < 0 ? "↑" : "•";

                    return (
                      <tr key={idx} className="border-b border-slate-800/40 hover:bg-slate-900/10">
                        <td className="py-2.5 px-1 font-sans">
                          <span className={`font-semibold ${isLightMode ? "text-zinc-900" : "text-slate-100"}`}>{diff.entity}</span>
                          <span className="text-[10px] text-slate-500 ml-1.5 font-mono">#{diff.trackId}</span>
                        </td>
                        <td className="py-2.5 px-1">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${statusColors[diff.status]}`}>
                            {diff.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-1 text-center font-mono">
                          {diff.status === "Entered" || diff.status === "Exited" ? (
                            <span className="text-slate-500">—</span>
                          ) : (
                            <span className="text-amber-400">
                              {arrow} ({diff.dx > 0 ? "+" : ""}{diff.dx.toFixed(1)}%, {diff.dy > 0 ? "+" : ""}{diff.dy.toFixed(1)}%)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-1 text-right font-mono">
                          {diff.status === "Entered" || diff.status === "Exited" ? (
                            <span className="text-slate-500">—</span>
                          ) : diff.areaChangePercent === 0 ? (
                            <span className="text-zinc-500">0%</span>
                          ) : (
                            <span className={diff.areaChangePercent > 0 ? "text-emerald-400" : "text-rose-400"}>
                              {diff.areaChangePercent > 0 ? "+" : ""}{diff.areaChangePercent.toFixed(1)}%
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {diffData.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-slate-500">
                        No active tracked objects detected in these consecutive frames.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div
          ref={containerRef}
          className="relative aspect-video w-full rounded-2xl bg-black overflow-hidden border border-slate-800 shadow-2xl group flex flex-col justify-center select-none"
        >
        <video
          ref={videoRef}
          src={videoUrl}
          crossOrigin="anonymous"
          className="w-full h-full object-contain"
          playsInline
        />

        {/* Heat-map Canvas Overlay */}
        {showHeatmap && selectedFeature === "object_tracking" && analysisResult && (
          <canvas
            ref={heatmapCanvasRef}
            className="absolute inset-0 pointer-events-none w-full h-full mix-blend-screen opacity-85"
          />
        )}

        {/* Bounding Box Visual Overlay Layer */}
        {analysisResult && (
          <div className="absolute inset-0 pointer-events-none">
            {activeBoxes.map((item, idx) => {
              const borderColors = {
                face: "border-emerald-400 text-emerald-300 bg-emerald-950/70",
                logo: "border-sky-400 text-sky-300 bg-sky-950/70",
                object: "border-amber-400 text-amber-300 bg-amber-950/70",
                person: "border-indigo-400 text-indigo-300 bg-indigo-950/70",
                text: "border-rose-400 text-rose-300 bg-rose-950/70",
              };

              const style = {
                left: `${item.box.xMin}%`,
                top: `${item.box.yMin}%`,
                width: `${item.box.xMax - item.box.xMin}%`,
                height: `${item.box.yMax - item.box.yMin}%`,
              };

              return (
                <div
                  key={idx}
                  style={style}
                  className={`absolute glowing-box border-2 rounded-md ${
                    borderColors[item.type]
                  } flex flex-col justify-start`}
                >
                  <span className="absolute -top-6 left-0 px-1.5 py-0.5 text-[10px] font-mono rounded font-semibold whitespace-nowrap shadow-sm">
                    {item.label}
                  </span>
                </div>
              );
            })}

            {/* Subtitle / Speech Caption Overlay */}
            {selectedFeature === "speech_transcription" && activeSpeech && (
              <div className="absolute bottom-16 left-1/2 -translate-x-1/2 bg-slate-950/80 border border-slate-800 text-white font-sans text-sm md:text-base px-4 py-2 rounded-xl text-center max-w-[80%] shadow-xl backdrop-blur-sm animate-fade-in">
                <span className="text-[10px] block text-indigo-400 font-mono tracking-wider mb-0.5 uppercase">
                  Speech (Confidence: {Math.round(activeSpeech.confidence * 100)}%)
                </span>
                "{activeSpeech.text}"
              </div>
            )}
          </div>
        )}

        {/* Loading overlay for keyframe analysis */}
        {isAnalyzing && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center space-y-4">
            <div className="p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-full animate-pulse">
              <Cpu className="h-10 w-10 text-indigo-400 animate-spin" />
            </div>
            <div className="text-center">
              <h4 className="font-display font-semibold text-lg text-slate-100">
                Analyzing Keyframes...
              </h4>
              <p className="text-xs text-slate-400 max-w-[280px] mx-auto mt-1 leading-relaxed">
                Gemini 3.5 is examining 6 captured temporal indices to extract real-time tracking points.
              </p>
            </div>
          </div>
        )}

        {/* Player Controls Bar */}
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-slate-950/90 to-transparent p-3 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col space-y-2">
          {/* Timeline Slider */}
          <div
            onClick={handleTimelineClick}
            className="w-full h-1.5 bg-slate-800 hover:h-2.5 rounded-full cursor-pointer transition-all relative overflow-hidden"
          >
            <div
              className="bg-indigo-500 h-full rounded-full"
              style={{ width: `${(currentTime / localDuration) * 100}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-white">
            <div className="flex items-center space-x-3">
              <button
                onClick={togglePlay}
                className="hover:text-indigo-400 transition-colors p-1"
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? (
                  <Pause className="h-5 w-5 fill-current" />
                ) : (
                  <Play className="h-5 w-5 fill-current" />
                )}
              </button>
              <div className="text-xs font-mono text-slate-300">
                {currentTime.toFixed(1)}s / {localDuration.toFixed(1)}s
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-[10px] font-mono uppercase bg-slate-900 border border-slate-800 text-slate-400 px-2 py-0.5 rounded-md flex items-center gap-1">
                <Tv className="h-3 w-3" /> Live Frame
              </span>
              <button
                onClick={toggleFullscreen}
                className="hover:text-indigo-400 transition-colors p-1"
                aria-label="Fullscreen"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>)}

      {/* Interactive Keyframe Event Timeline Bar */}
      {analysisResult && uniqueTimestamps.length > 0 && !isDiffMode && (
        <div className={`p-4 border rounded-2xl space-y-4 transition-colors duration-200 ${
          theme === "light"
            ? "bg-white border-zinc-200 text-zinc-900 shadow-sm"
            : "bg-slate-900/45 border-slate-800/80 text-zinc-200 shadow-lg"
        }`}>
          {/* Header info */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
              </span>
              <h4 className="font-display font-bold text-[11px] uppercase tracking-wider text-indigo-400">
                Interactive Tracking Event Timeline & Scrub Bar
              </h4>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-mono text-zinc-400 bg-zinc-900/40 dark:bg-slate-950/60 border border-slate-800/40 px-2 py-0.5 rounded-md">
                Playhead: {currentTime.toFixed(1)}s / {localDuration.toFixed(1)}s
              </span>
              <span className="text-[10px] font-mono text-amber-400 font-semibold">
                {uniqueTimestamps.length} Event Keyframes Detected
              </span>
            </div>
          </div>

          {/* Scrubbable track & Markers container */}
          <div className="relative pt-2 pb-6 px-1">
            <div
              ref={timelineRef}
              onMouseDown={handleTimelineMouseDown}
              className={`w-full h-3 rounded-full cursor-ew-resize relative select-none transition-all ${
                theme === "light" ? "bg-zinc-200 hover:bg-zinc-300" : "bg-slate-950 hover:bg-slate-900"
              }`}
            >
              {/* Highlighted elapsed progress */}
              <div
                className="absolute left-0 top-0 h-full bg-indigo-600 rounded-full pointer-events-none"
                style={{ width: `${Math.min(100, localDuration > 0 ? (currentTime / localDuration) * 100 : 0)}%` }}
              />

              {/* Glowing playhead knob */}
              <div
                className="absolute top-1/2 -translate-y-1/2 -ml-2 w-4 h-4 rounded-full bg-white border-2 border-indigo-600 shadow-md pointer-events-none transition-transform hover:scale-125"
                style={{ left: `${Math.min(100, localDuration > 0 ? (currentTime / localDuration) * 100 : 0)}%` }}
              />

              {/* Event Markers / Keyframe indices */}
              {uniqueTimestamps.map((ts) => {
                const pct = localDuration > 0 ? (ts / localDuration) * 100 : 0;
                const isPast = currentTime >= ts;
                const isActive = Math.abs(currentTime - ts) < 0.6; // Active/highlighted playhead window

                // Color themes depending on the selected feature
                const markerColors = {
                  face: isActive ? "bg-emerald-400 ring-4 ring-emerald-400/30 scale-125 z-20" : isPast ? "bg-emerald-500" : "bg-emerald-600/40",
                  logo: isActive ? "bg-sky-400 ring-4 ring-sky-400/30 scale-125 z-20" : isPast ? "bg-sky-500" : "bg-sky-600/40",
                  object: isActive ? "bg-amber-400 ring-4 ring-amber-400/30 scale-125 z-20" : isPast ? "bg-amber-500" : "bg-amber-600/40",
                  person: isActive ? "bg-indigo-400 ring-4 ring-indigo-400/30 scale-125 z-20" : isPast ? "bg-indigo-500" : "bg-indigo-600/40",
                  text: isActive ? "bg-rose-400 ring-4 ring-rose-400/30 scale-125 z-20" : isPast ? "bg-rose-500" : "bg-rose-600/40",
                  speech_transcription: isActive ? "bg-violet-400 ring-4 ring-violet-400/30 scale-125 z-20" : isPast ? "bg-violet-500" : "bg-violet-600/40",
                };

                const featureType = 
                  selectedFeature === "face_detection" ? "face" :
                  selectedFeature === "logo_recognition" ? "logo" :
                  selectedFeature === "object_tracking" ? "object" :
                  selectedFeature === "person_detection" ? "person" :
                  selectedFeature === "text_detection" ? "text" : "object";

                const colorClass = markerColors[featureType] || markerColors.object;

                return (
                  <button
                    key={ts}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (videoRef.current) {
                        videoRef.current.currentTime = ts;
                        setCurrentTime(ts);
                      }
                    }}
                    style={{ left: `${pct}%` }}
                    className={`absolute top-1/2 -translate-y-1/2 -ml-1.5 w-3.5 h-3.5 rounded-full cursor-pointer transition-all border border-black group/marker ${colorClass}`}
                  >
                    {/* Tooltip on marker hover */}
                    <span className="absolute bottom-6 left-1/2 -translate-x-1/2 hidden group-hover/marker:flex flex-col items-center z-30 pointer-events-none">
                      <span className="bg-slate-950 text-slate-100 text-[10px] font-mono px-2 py-1 rounded shadow-lg border border-slate-800 whitespace-nowrap leading-tight">
                        {getEventsAtTimestamp(ts)}
                      </span>
                      <span className="w-1.5 h-1.5 bg-slate-950 border-r border-b border-slate-800 rotate-45 -mt-1" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chronological Sequencer and Quick-Jump Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between pt-1 border-t border-slate-800/30">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  // Find closest previous event
                  const prev = [...uniqueTimestamps].reverse().find(t => t < currentTime - 0.2);
                  if (prev !== undefined && videoRef.current) {
                    videoRef.current.currentTime = prev;
                    setCurrentTime(prev);
                  }
                }}
                disabled={uniqueTimestamps[0] >= currentTime - 0.2}
                className={`text-[10px] py-1.5 px-3 rounded-lg border font-mono font-semibold transition-all cursor-pointer flex items-center gap-1 min-h-[32px] ${
                  uniqueTimestamps[0] >= currentTime - 0.2
                    ? "opacity-35 cursor-not-allowed border-zinc-800 text-zinc-500"
                    : theme === "light"
                      ? "bg-zinc-100 hover:bg-zinc-200 border-zinc-300 text-zinc-800"
                      : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300"
                }`}
                title="Jump to previous tracking event frame"
              >
                ← Previous Event
              </button>
              
              <button
                onClick={() => {
                  // Find closest next event
                  const next = uniqueTimestamps.find(t => t > currentTime + 0.2);
                  if (next !== undefined && videoRef.current) {
                    videoRef.current.currentTime = next;
                    setCurrentTime(next);
                  }
                }}
                disabled={uniqueTimestamps[uniqueTimestamps.length - 1] <= currentTime + 0.2}
                className={`text-[10px] py-1.5 px-3 rounded-lg border font-mono font-semibold transition-all cursor-pointer flex items-center gap-1 min-h-[32px] ${
                  uniqueTimestamps[uniqueTimestamps.length - 1] <= currentTime + 0.2
                    ? "opacity-35 cursor-not-allowed border-zinc-800 text-zinc-500"
                    : theme === "light"
                      ? "bg-zinc-100 hover:bg-zinc-200 border-zinc-300 text-zinc-800"
                      : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300"
                }`}
                title="Jump to next tracking event frame"
              >
                Next Event →
              </button>
            </div>

            {/* Quick jump badges list */}
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full no-scrollbar pb-1">
              <span className="text-[10px] text-zinc-500 font-mono flex-shrink-0 font-medium font-semibold">Jump To:</span>
              {uniqueTimestamps.map((ts, idx) => {
                const isActive = Math.abs(currentTime - ts) < 0.6;
                return (
                  <button
                    key={ts}
                    onClick={() => {
                      if (videoRef.current) {
                        videoRef.current.currentTime = ts;
                        setCurrentTime(ts);
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border transition-all cursor-pointer flex-shrink-0 ${
                      isActive
                        ? "bg-indigo-600 text-white border-indigo-500 shadow"
                        : theme === "light"
                          ? "bg-zinc-100 hover:bg-zinc-200 border-zinc-200 text-zinc-700"
                          : "bg-slate-900/60 hover:bg-slate-800/80 border-slate-800/60 text-slate-300"
                    }`}
                  >
                    F{idx + 1}: {ts.toFixed(1)}s
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Object Tracking Heat-Map Overlay Controls */}
      {selectedFeature === "object_tracking" && analysisResult && (
        <div className={`p-3.5 border rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition-colors duration-200 ${
          theme === "light"
            ? "bg-zinc-100/80 border-zinc-200 text-zinc-900"
            : "bg-slate-900/40 border-slate-800/80 text-zinc-200"
        }`}>
          <div className="flex items-start sm:items-center gap-3">
            <div className={`p-2 rounded-xl flex-shrink-0 transition-colors ${
              theme === "light" ? "bg-white border border-zinc-200 text-amber-600" : "bg-slate-950/60 border border-slate-800/60 text-amber-400"
            }`}>
              <Flame className={`h-5 w-5 ${showHeatmap ? "animate-pulse" : ""}`} />
            </div>
            <div>
              <span className={`font-semibold block ${theme === "light" ? "text-zinc-900" : "text-slate-100"}`}>
                Movement Density Heat-Map Overlay
              </span>
              <span className={`text-[10px] block mt-0.5 ${theme === "light" ? "text-zinc-550" : "text-slate-400"}`}>
                Visualize spatial tracking intensity & velocity hotspots on screen
              </span>
            </div>
          </div>
          
          <div className="flex items-center gap-3 flex-wrap">
            {showHeatmap && (
              <div className={`flex p-1 rounded-lg border text-[10px] font-mono transition-colors duration-200 ${
                theme === "light" ? "bg-zinc-200 border-zinc-300" : "bg-slate-950/60 border-slate-800/60"
              }`}>
                <button
                  onClick={() => setHeatmapMode("cumulative")}
                  className={`px-2 py-1 rounded text-[10px] font-semibold transition-all font-mono cursor-pointer ${
                    heatmapMode === "cumulative"
                      ? theme === "light"
                        ? "bg-indigo-600 text-white shadow"
                        : "bg-indigo-500 text-white shadow"
                      : "text-zinc-500 hover:text-zinc-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                  title="Show cumulative movement density of all tracks across the whole timeline"
                >
                  Cumulative
                </button>
                <button
                  onClick={() => setHeatmapMode("live")}
                  className={`px-2 py-1 rounded text-[10px] font-semibold transition-all font-mono cursor-pointer ${
                    heatmapMode === "live"
                      ? theme === "light"
                        ? "bg-indigo-600 text-white shadow"
                        : "bg-indigo-500 text-white shadow"
                      : "text-zinc-500 hover:text-zinc-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                  title="Show dynamic, decaying movement trails (within last 3s of playhead)"
                >
                  Live Trails
                </button>
              </div>
            )}

            <button
              onClick={() => setShowHeatmap(!showHeatmap)}
              className={`font-display font-semibold text-xs py-1.5 px-3 rounded-lg transition-all shadow-sm focus:ring-2 min-h-[36px] cursor-pointer ${
                showHeatmap
                  ? "bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white focus:ring-amber-400"
                  : theme === "light"
                    ? "bg-zinc-200 hover:bg-zinc-300 text-zinc-800 border border-zinc-300 focus:ring-zinc-650"
                    : "bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 focus:ring-white"
              }`}
            >
              {showHeatmap ? "Disable Heat-Map" : "Enable Heat-Map"}
            </button>
          </div>
        </div>
      )}

      {/* Temporal Analysis Segment Selection */}
      <div className={`p-4 border rounded-2xl space-y-4 transition-colors duration-200 ${
        theme === "light"
          ? "bg-white border-zinc-200 shadow-sm"
          : "bg-slate-900/45 border-slate-800/80 shadow-lg"
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
            </span>
            <h4 className={`font-display font-bold text-xs uppercase tracking-wider ${
              theme === "light" ? "text-zinc-800" : "text-indigo-400"
            }`}>
              Analysis Temporal Segment Config
            </h4>
          </div>
          <span className="text-[10px] font-mono text-zinc-400 bg-zinc-900/40 dark:bg-slate-950/60 border border-slate-800/40 px-2 py-0.5 rounded-md">
            Segment Selected: <strong className="text-indigo-400">{analysisStart.toFixed(1)}s</strong> to <strong className="text-indigo-400">{analysisEnd.toFixed(1)}s</strong> ({ (analysisEnd - analysisStart).toFixed(1) }s total)
          </span>
        </div>

        {/* Multi-Handle Visual Range Bar */}
        <div className="space-y-6 pt-2">
          <div className="relative w-full h-3 bg-zinc-100 dark:bg-slate-950 rounded-full select-none">
            {/* Active Highlight Track */}
            <div
              className="absolute h-full bg-indigo-600 rounded-full"
              style={{
                left: `${(analysisStart / (localDuration || 1)) * 100}%`,
                width: `${((analysisEnd - analysisStart) / (localDuration || 1)) * 100}%`
              }}
            />

            {/* Start handle indicator */}
            <div
              className="absolute top-1/2 -translate-y-1/2 -ml-2 w-4 h-4 rounded-full bg-white border-2 border-indigo-600 shadow-lg pointer-events-none"
              style={{ left: `${(analysisStart / (localDuration || 1)) * 100}%` }}
            />

            {/* End handle indicator */}
            <div
              className="absolute top-1/2 -translate-y-1/2 -ml-2 w-4 h-4 rounded-full bg-white border-2 border-indigo-600 shadow-lg pointer-events-none"
              style={{ left: `${(analysisEnd / (localDuration || 1)) * 100}%` }}
            />
          </div>

          {/* Side by side precision slider controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Start slider */}
            <div className={`p-3 border rounded-xl space-y-2 ${
              theme === "light" ? "bg-zinc-50 border-zinc-200" : "bg-slate-950/40 border-slate-900/60"
            }`}>
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-zinc-400 font-semibold uppercase">Analysis Start:</span>
                <span className="text-indigo-400 font-bold">{analysisStart.toFixed(1)}s</span>
              </div>
              <input
                type="range"
                min={0}
                max={localDuration || 10}
                step={0.1}
                value={analysisStart}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setAnalysisStart(Math.max(0, Math.min(val, analysisEnd - 0.5)));
                }}
                className="w-full h-1.5 bg-zinc-200 dark:bg-slate-800 rounded-lg appearance-none cursor-ew-resize accent-indigo-600"
              />
            </div>

            {/* End slider */}
            <div className={`p-3 border rounded-xl space-y-2 ${
              theme === "light" ? "bg-zinc-50 border-zinc-200" : "bg-slate-950/40 border-slate-900/60"
            }`}>
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-zinc-400 font-semibold uppercase">Analysis End:</span>
                <span className="text-indigo-400 font-bold">{analysisEnd.toFixed(1)}s</span>
              </div>
              <input
                type="range"
                min={0}
                max={localDuration || 10}
                step={0.1}
                value={analysisEnd}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setAnalysisEnd(Math.min(localDuration || 10, Math.max(val, analysisStart + 0.5)));
                }}
                className="w-full h-1.5 bg-zinc-200 dark:bg-slate-800 rounded-lg appearance-none cursor-ew-resize accent-indigo-600"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Error Message Box */}
      {error && (
        <div className="flex gap-2 items-start p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-300 text-xs">
          <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <div>
            <span className="font-semibold block">Capture Error</span>
            {error}
          </div>
        </div>
      )}

      {/* Prompt customization and Analyze launcher bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch">
        <div className="flex-grow relative">
          <input
            type="text"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Add custom context / instructions (e.g. 'Look for coffee mugs' or 'Listen for professional tones')"
            className={`w-full border text-sm rounded-xl px-4 py-3 pr-10 focus:outline-none transition-all font-sans ${
              theme === "light"
                ? "bg-zinc-100 border-zinc-300 text-zinc-900 placeholder-zinc-500 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                : "bg-slate-900/60 border-slate-800 text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            }`}
          />
          <Sparkles className="absolute right-3.5 top-3.5 h-4 w-4 text-slate-500 pointer-events-none" />
        </div>

        <button
          onClick={captureAndAnalyze}
          disabled={isAnalyzing}
          className={`flex items-center justify-center gap-2 text-white font-display font-semibold text-sm px-5 py-3 rounded-xl disabled:opacity-50 transition-all active:scale-[0.98] min-h-[44px] cursor-pointer ${
            theme === "light"
              ? "bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800"
              : "bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700"
          }`}
        >
          <RefreshCw className={`h-4 w-4 ${isAnalyzing ? "animate-spin" : ""}`} />
          Analyze Video Feature
        </button>
      </div>
    </div>
  );
};
