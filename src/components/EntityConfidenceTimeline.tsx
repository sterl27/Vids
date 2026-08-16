import React, { useState, useMemo } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  Brush,
  ReferenceLine,
  Cell,
} from "recharts";
import { VideoFeature, VideoAnalysisResult, CuratedVideo } from "../types";
import {
  TrendingUp,
  Activity,
  Filter,
  Layers,
  Sliders,
  Eye,
  EyeOff,
  Sparkles,
  BarChart3,
  Flame,
  CheckCircle2,
  Clock,
  Maximize2,
  ZoomIn,
} from "lucide-react";

interface EntityConfidenceTimelineProps {
  selectedFeature: VideoFeature;
  result: VideoAnalysisResult;
  video?: CuratedVideo | null;
  theme?: "light" | "dark-hc";
  onSeekTime?: (time: number) => void;
}

const PALETTE = [
  "#6366f1", // Indigo
  "#10b981", // Emerald
  "#f59e0b", // Amber
  "#0ea5e9", // Sky
  "#ec4899", // Pink
  "#8b5cf6", // Violet
  "#f43f5e", // Rose
  "#14b8a6", // Teal
  "#eab308", // Yellow
  "#3b82f6", // Blue
];

export const EntityConfidenceTimeline: React.FC<EntityConfidenceTimelineProps> = ({
  selectedFeature,
  result,
  video,
  theme = "dark-hc",
  onSeekTime,
}) => {
  const isLight = theme === "light";
  const duration = video?.duration || (result.segmentEnd ? result.segmentEnd : 10);
  const startTime = result.segmentStart || 0;

  // Visual & Exploration State
  const [chartType, setChartType] = useState<"area" | "line" | "bars">("area");
  const [curveType, setCurveType] = useState<"monotone" | "stepAfter" | "linear">("monotone");
  const [minConfidence, setMinConfidence] = useState<number>(0.0);
  const [selectedEntityKeys, setSelectedEntityKeys] = useState<string[]>([]);
  const [showConfidenceThresholdLine, setShowConfidenceThresholdLine] = useState<boolean>(true);
  const [activeHighlightKey, setActiveHighlightKey] = useState<string | null>(null);

  // 1. Extract all entities and time-series points based on feature
  const { timeSeriesData, entityMetadataList } = useMemo(() => {
    if (!result) return { timeSeriesData: [], entityMetadataList: [] };

    // Higher resolution sampling grid (every 0.2s or keyframe points)
    const samples = 60;
    const step = Math.max(0.1, (duration - startTime) / samples);
    const tsSet = new Set<number>();

    for (let t = startTime; t <= duration; t += step) {
      tsSet.add(parseFloat(t.toFixed(2)));
    }
    tsSet.add(parseFloat(startTime.toFixed(2)));
    tsSet.add(parseFloat(duration.toFixed(2)));

    interface EntityMeta {
      key: string;
      label: string;
      category?: string;
      color: string;
      maxScore: number;
      avgScore: number;
      activeDuration: number;
    }

    const entityMap = new Map<string, { label: string; category?: string }>();

    // Register all entities from the feature
    if (selectedFeature === "label_detection" && result.labels) {
      result.labels.forEach((lbl) => {
        const key = lbl.entity;
        entityMap.set(key, { label: lbl.entity, category: lbl.categories?.join(", ") });
        lbl.segments.forEach((seg) => {
          tsSet.add(parseFloat(seg.startTime.toFixed(2)));
          tsSet.add(parseFloat(seg.endTime.toFixed(2)));
        });
      });
    } else if (selectedFeature === "object_tracking" && result.objects) {
      result.objects.forEach((obj) => {
        const key = `${obj.entity} (#${obj.trackId})`;
        entityMap.set(key, { label: `${obj.entity} (#${obj.trackId})`, category: "Object" });
        obj.boxes.forEach((b) => tsSet.add(parseFloat(b.timestamp.toFixed(2))));
      });
    } else if (selectedFeature === "face_detection" && result.faces) {
      result.faces.forEach((f) => {
        const keyJoy = `Face #${f.faceId} (Joy)`;
        const keySurprise = `Face #${f.faceId} (Surprise)`;
        const keySorrow = `Face #${f.faceId} (Sorrow)`;
        const keyAnger = `Face #${f.faceId} (Anger)`;
        entityMap.set(keyJoy, { label: `Face #${f.faceId} Joy`, category: "Emotion" });
        entityMap.set(keySurprise, { label: `Face #${f.faceId} Surprise`, category: "Emotion" });
        entityMap.set(keySorrow, { label: `Face #${f.faceId} Sorrow`, category: "Emotion" });
        entityMap.set(keyAnger, { label: `Face #${f.faceId} Anger`, category: "Emotion" });
        f.boundingBoxes.forEach((b) => tsSet.add(parseFloat(b.timestamp.toFixed(2))));
      });
    } else if (selectedFeature === "logo_recognition" && result.logos) {
      result.logos.forEach((l) => {
        const key = l.description;
        entityMap.set(key, { label: l.description, category: "Brand Logo" });
        l.boxes.forEach((b) => tsSet.add(parseFloat(b.timestamp.toFixed(2))));
      });
    } else if (selectedFeature === "text_detection" && result.textDetections) {
      result.textDetections.forEach((txt) => {
        const key = `"${txt.text.length > 18 ? txt.text.substring(0, 18) + "..." : txt.text}"`;
        entityMap.set(key, { label: key, category: "OCR Text" });
        txt.boxes.forEach((b) => tsSet.add(parseFloat(b.timestamp.toFixed(2))));
      });
    } else if (selectedFeature === "person_detection" && result.people) {
      result.people.forEach((p) => {
        const key = `Person #${p.personId}`;
        entityMap.set(key, { label: `Person #${p.personId}`, category: "Human Subject" });
        p.boxes.forEach((b) => tsSet.add(parseFloat(b.timestamp.toFixed(2))));
      });
    } else if (selectedFeature === "speech_transcription" && result.speech) {
      result.speech.forEach((s, idx) => {
        const key = `Speech Segment #${idx + 1}`;
        entityMap.set(key, { label: `Seg #${idx + 1} (${s.speakerTag || "Speaker"})`, category: s.transcript.substring(0, 20) + "..." });
        tsSet.add(parseFloat(s.startTime.toFixed(2)));
        tsSet.add(parseFloat(s.endTime.toFixed(2)));
      });
    } else if (selectedFeature === "shot_change" && result.shots) {
      result.shots.forEach((s, idx) => {
        const key = `Shot #${idx + 1}`;
        entityMap.set(key, { label: `Shot #${idx + 1}`, category: "Scene Cut" });
        tsSet.add(parseFloat(s.startTime.toFixed(2)));
        tsSet.add(parseFloat(s.endTime.toFixed(2)));
      });
    } else if (selectedFeature === "explicit_content" && result.explicitContent) {
      const exp = result.explicitContent;
      const getVal = (rating: string) => {
        switch (rating) {
          case "VERY_LIKELY": return 0.95;
          case "LIKELY": return 0.75;
          case "POSSIBLE": return 0.5;
          case "UNLIKELY": return 0.25;
          default: return 0.05;
        }
      };
      entityMap.set("Adult Content", { label: "Adult Likelihood", category: "Safety" });
      entityMap.set("Violence", { label: "Violence Likelihood", category: "Safety" });
      entityMap.set("Racy Content", { label: "Racy Likelihood", category: "Safety" });
      entityMap.set("Medical / Sensitive", { label: "Medical Likelihood", category: "Safety" });
    }

    const sortedTimestamps = Array.from(tsSet).sort((a, b) => a - b);
    const allKeys = Array.from(entityMap.keys());

    // Compute values for each timestamp
    const data = sortedTimestamps.map((ts) => {
      const row: Record<string, any> = { time: ts };

      if (selectedFeature === "label_detection" && result.labels) {
        result.labels.forEach((lbl) => {
          const seg = lbl.segments.find((s) => ts >= s.startTime && ts <= s.endTime);
          row[lbl.entity] = seg ? seg.confidence : 0;
        });
      } else if (selectedFeature === "object_tracking" && result.objects) {
        result.objects.forEach((obj) => {
          const key = `${obj.entity} (#${obj.trackId})`;
          const box = obj.boxes.find((b) => Math.abs(b.timestamp - ts) < 0.6);
          row[key] = box ? obj.confidence : 0;
        });
      } else if (selectedFeature === "face_detection" && result.faces) {
        result.faces.forEach((f) => {
          const box = f.boundingBoxes.find((b) => Math.abs(b.timestamp - ts) < 0.6);
          if (box?.emotions) {
            row[`Face #${f.faceId} (Joy)`] = box.emotions.joy;
            row[`Face #${f.faceId} (Surprise)`] = box.emotions.surprise;
            row[`Face #${f.faceId} (Sorrow)`] = box.emotions.sorrow;
            row[`Face #${f.faceId} (Anger)`] = box.emotions.anger;
          } else {
            row[`Face #${f.faceId} (Joy)`] = box ? 0.9 : 0;
            row[`Face #${f.faceId} (Surprise)`] = 0;
            row[`Face #${f.faceId} (Sorrow)`] = 0;
            row[`Face #${f.faceId} (Anger)`] = 0;
          }
        });
      } else if (selectedFeature === "logo_recognition" && result.logos) {
        result.logos.forEach((l) => {
          const box = l.boxes.find((b) => Math.abs(b.timestamp - ts) < 0.6);
          row[l.description] = box ? l.confidence : 0;
        });
      } else if (selectedFeature === "text_detection" && result.textDetections) {
        result.textDetections.forEach((txt) => {
          const key = `"${txt.text.length > 18 ? txt.text.substring(0, 18) + "..." : txt.text}"`;
          const box = txt.boxes.find((b) => Math.abs(b.timestamp - ts) < 0.6);
          row[key] = box ? txt.confidence : 0;
        });
      } else if (selectedFeature === "person_detection" && result.people) {
        result.people.forEach((p) => {
          const key = `Person #${p.personId}`;
          const box = p.boxes.find((b) => Math.abs(b.timestamp - ts) < 0.6);
          row[key] = box ? 0.95 : 0;
        });
      } else if (selectedFeature === "speech_transcription" && result.speech) {
        result.speech.forEach((s, idx) => {
          const key = `Speech Segment #${idx + 1}`;
          const active = ts >= s.startTime && ts <= s.endTime;
          row[key] = active ? s.confidence : 0;
        });
      } else if (selectedFeature === "shot_change" && result.shots) {
        result.shots.forEach((s, idx) => {
          const key = `Shot #${idx + 1}`;
          const active = ts >= s.startTime && ts <= s.endTime;
          row[key] = active ? s.confidence : 0;
        });
      } else if (selectedFeature === "explicit_content" && result.explicitContent) {
        const exp = result.explicitContent;
        const getVal = (rating: string) => {
          switch (rating) {
            case "VERY_LIKELY": return 0.95;
            case "LIKELY": return 0.75;
            case "POSSIBLE": return 0.5;
            case "UNLIKELY": return 0.25;
            default: return 0.05;
          }
        };
        row["Adult Content"] = getVal(exp.adult);
        row["Violence"] = getVal(exp.violence);
        row["Racy Content"] = getVal(exp.racy);
        row["Medical / Sensitive"] = getVal(exp.medical);
      }

      return row;
    });

    // Compute summary stats per entity
    const metaList: EntityMeta[] = allKeys.map((key, idx) => {
      const values = data.map((d) => (d[key] as number) || 0);
      const nonZeroValues = values.filter((v) => v > 0);
      const maxScore = values.length > 0 ? Math.max(...values) : 0;
      const avgScore =
        nonZeroValues.length > 0
          ? nonZeroValues.reduce((a, b) => a + b, 0) / nonZeroValues.length
          : 0;

      // Approximate active time
      const activePoints = nonZeroValues.length;
      const activeDuration = Math.min(
        duration,
        parseFloat(((activePoints / Math.max(1, data.length)) * (duration - startTime)).toFixed(1))
      );

      const info = entityMap.get(key);
      return {
        key,
        label: info?.label || key,
        category: info?.category,
        color: PALETTE[idx % PALETTE.length],
        maxScore,
        avgScore,
        activeDuration,
      };
    });

    return { timeSeriesData: data, entityMetadataList: metaList };
  }, [result, selectedFeature, duration, startTime]);

  // Keys to display based on user selection or defaults
  const activeKeys = useMemo(() => {
    if (entityMetadataList.length === 0) return [];
    if (selectedEntityKeys.length > 0) {
      return selectedEntityKeys;
    }
    // Default: Show top 5 entities by maxScore or all if <= 5
    return entityMetadataList
      .filter((e) => e.maxScore >= minConfidence)
      .slice(0, 5)
      .map((e) => e.key);
  }, [entityMetadataList, selectedEntityKeys, minConfidence]);

  // Aggregate Stats
  const stats = useMemo(() => {
    if (entityMetadataList.length === 0) {
      return { peakScore: 0, overallAvg: 0, activeCoveragePct: 0, topEntity: "None" };
    }
    const peak = Math.max(...entityMetadataList.map((e) => e.maxScore), 0);
    const sumAvg = entityMetadataList.reduce((acc, e) => acc + e.avgScore, 0);
    const overallAvg = sumAvg / Math.max(1, entityMetadataList.length);

    // Compute temporal coverage %
    let coveredPoints = 0;
    timeSeriesData.forEach((row) => {
      const hasSignal = activeKeys.some((k) => (row[k] as number) > 0.05);
      if (hasSignal) coveredPoints++;
    });
    const activeCoveragePct = Math.round((coveredPoints / Math.max(1, timeSeriesData.length)) * 100);

    const top = entityMetadataList.slice().sort((a, b) => b.maxScore - a.maxScore)[0];

    return {
      peakScore: peak,
      overallAvg,
      activeCoveragePct,
      topEntity: top ? top.label : "None",
    };
  }, [entityMetadataList, timeSeriesData, activeKeys]);

  const toggleEntity = (key: string) => {
    setSelectedEntityKeys((prev) => {
      const current = prev.length > 0 ? prev : entityMetadataList.slice(0, 5).map((e) => e.key);
      if (current.includes(key)) {
        const next = current.filter((k) => k !== key);
        return next.length === 0 ? [key] : next;
      } else {
        return [...current, key];
      }
    });
  };

  const soloEntity = (key: string) => {
    setSelectedEntityKeys([key]);
  };

  const selectAll = () => {
    setSelectedEntityKeys(entityMetadataList.map((e) => e.key));
  };

  const selectTop3 = () => {
    const top = entityMetadataList.slice().sort((a, b) => b.maxScore - a.maxScore).slice(0, 3);
    setSelectedEntityKeys(top.map((e) => e.key));
  };

  if (entityMetadataList.length === 0) {
    return null;
  }

  return (
    <div
      id="entity-confidence-timeline"
      className={`p-5 border rounded-2xl space-y-5 transition-all duration-200 ${
        isLight
          ? "bg-white border-zinc-200 text-zinc-900 shadow-sm"
          : "bg-slate-950/60 border-slate-800/90 text-zinc-100 shadow-xl"
      }`}
    >
      {/* Header & Controls Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-800/40 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-indigo-500"></span>
            </span>
            <h4
              className={`font-display font-bold text-sm tracking-wide flex items-center gap-2 ${
                isLight ? "text-zinc-900" : "text-zinc-100"
              }`}
            >
              <TrendingUp className="h-4.5 w-4.5 text-indigo-500" />
              Granular Entity Confidence Timeline
            </h4>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              {entityMetadataList.length} Tracks
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Temporal confidence scores and probability curves sampled across video duration ({duration.toFixed(1)}s).
          </p>
        </div>

        {/* View Mode & Threshold Selectors */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Chart Type Toggle */}
          <div className={`p-1 rounded-xl flex items-center border ${
            isLight ? "bg-zinc-100 border-zinc-200" : "bg-slate-900 border-slate-800"
          }`}>
            <button
              onClick={() => setChartType("area")}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                chartType === "area"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
              title="Continuous Area Trajectory"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Area</span>
            </button>
            <button
              onClick={() => setChartType("line")}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                chartType === "line"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
              title="Precision Line Signal"
            >
              <Activity className="h-3.5 w-3.5" />
              <span>Line</span>
            </button>
            <button
              onClick={() => setChartType("bars")}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                chartType === "bars"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
              title="Temporal Segment Intervals"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Peaks</span>
            </button>
          </div>

          {/* Interpolation / Curve Mode */}
          {chartType !== "bars" && (
            <select
              value={curveType}
              onChange={(e) => setCurveType(e.target.value as any)}
              className={`text-xs font-semibold py-1.5 px-2.5 rounded-xl border transition-all cursor-pointer focus:outline-none ${
                isLight
                  ? "bg-zinc-50 border-zinc-300 text-zinc-800"
                  : "bg-slate-900 border-slate-800 text-zinc-300"
              }`}
            >
              <option value="monotone">Smooth Spline</option>
              <option value="stepAfter">Step Intervals</option>
              <option value="linear">Linear</option>
            </select>
          )}

          {/* Threshold Filter Toggle */}
          <button
            onClick={() => setShowConfidenceThresholdLine((prev) => !prev)}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-all flex items-center gap-1.5 cursor-pointer ${
              showConfidenceThresholdLine
                ? isLight
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-emerald-950/40 text-emerald-300 border-emerald-800/60"
                : isLight
                ? "bg-zinc-100 text-zinc-500 border-zinc-200"
                : "bg-slate-900 text-zinc-400 border-slate-800"
            }`}
            title="Toggle 80% High Confidence Reference Baseline"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            <span>80% Baseline</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Highlights */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className={`p-3 border rounded-xl space-y-1 ${
          isLight ? "bg-zinc-50 border-zinc-200" : "bg-slate-900/40 border-slate-800/60"
        }`}>
          <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider block">
            Peak Confidence
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono font-bold text-lg text-emerald-400">
              {Math.round(stats.peakScore * 100)}%
            </span>
            <Flame className="h-3.5 w-3.5 text-emerald-500" />
          </div>
          <span className="text-[10px] text-zinc-500 truncate block">
            Top: {stats.topEntity}
          </span>
        </div>

        <div className={`p-3 border rounded-xl space-y-1 ${
          isLight ? "bg-zinc-50 border-zinc-200" : "bg-slate-900/40 border-slate-800/60"
        }`}>
          <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider block">
            Mean Confidence
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono font-bold text-lg text-indigo-400">
              {Math.round(stats.overallAvg * 100)}%
            </span>
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
          </div>
          <span className="text-[10px] text-zinc-500 truncate block">
            Across active windows
          </span>
        </div>

        <div className={`p-3 border rounded-xl space-y-1 ${
          isLight ? "bg-zinc-50 border-zinc-200" : "bg-slate-900/40 border-slate-800/60"
        }`}>
          <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider block">
            Timeline Coverage
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono font-bold text-lg text-sky-400">
              {stats.activeCoveragePct}%
            </span>
            <Clock className="h-3.5 w-3.5 text-sky-500" />
          </div>
          <span className="text-[10px] text-zinc-500 truncate block">
            Signal active duration
          </span>
        </div>

        <div className={`p-3 border rounded-xl space-y-1 ${
          isLight ? "bg-zinc-50 border-zinc-200" : "bg-slate-900/40 border-slate-800/60"
        }`}>
          <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider block">
            Active Visual Tracks
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono font-bold text-lg text-amber-400">
              {activeKeys.length} / {entityMetadataList.length}
            </span>
            <Layers className="h-3.5 w-3.5 text-amber-500" />
          </div>
          <span className="text-[10px] text-zinc-500 truncate block">
            Plotted on canvas
          </span>
        </div>
      </div>

      {/* Entity Multi-Select Chips Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-zinc-400 font-semibold">
            <Filter className="h-3.5 w-3.5 text-indigo-400" />
            <span>Select Entity Signal Tracks to Compare:</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={selectTop3}
              className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer underline decoration-indigo-500/40"
            >
              Top 3
            </button>
            <span className="text-zinc-600">•</span>
            <button
              onClick={selectAll}
              className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer underline decoration-indigo-500/40"
            >
              Select All ({entityMetadataList.length})
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1 max-h-36 overflow-y-auto pr-1">
          {entityMetadataList.map((entity) => {
            const isSelected = activeKeys.includes(entity.key);
            const isHovered = activeHighlightKey === entity.key;

            return (
              <div
                key={entity.key}
                onMouseEnter={() => setActiveHighlightKey(entity.key)}
                onMouseLeave={() => setActiveHighlightKey(null)}
                className={`group inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer select-none ${
                  isSelected
                    ? isLight
                      ? "bg-zinc-100 border-zinc-300 text-zinc-900 shadow-sm"
                      : "bg-slate-900/90 border-slate-700 text-zinc-100 shadow-md"
                    : isLight
                    ? "bg-zinc-50/60 border-zinc-200 text-zinc-400 opacity-60 hover:opacity-100"
                    : "bg-slate-950/40 border-slate-900 text-zinc-500 opacity-50 hover:opacity-100"
                }`}
                style={{
                  borderLeftColor: entity.color,
                  borderLeftWidth: "4px",
                }}
              >
                <button
                  onClick={() => toggleEntity(entity.key)}
                  className="flex items-center gap-1.5 text-left cursor-pointer"
                >
                  <span className="truncate max-w-[140px]">{entity.label}</span>
                  <span
                    className="text-[10px] font-mono px-1.5 py-0.2 rounded font-bold"
                    style={{
                      backgroundColor: `${entity.color}20`,
                      color: entity.color,
                    }}
                  >
                    {Math.round(entity.maxScore * 100)}%
                  </span>
                </button>

                {/* Solo button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    soloEntity(entity.key);
                  }}
                  className="opacity-0 group-hover:opacity-100 text-[10px] uppercase font-bold text-zinc-400 hover:text-indigo-400 px-1 py-0.5 rounded transition-all cursor-pointer"
                  title={`Solo ${entity.label}`}
                >
                  Solo
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Interactive Recharts Canvas */}
      <div className="w-full h-[340px] select-none pt-2">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === "area" ? (
            <AreaChart
              data={timeSeriesData}
              margin={{ top: 10, right: 20, left: -10, bottom: 5 }}
            >
              <defs>
                {entityMetadataList.map((entity) => (
                  <linearGradient
                    key={`grad-${entity.key}`}
                    id={`grad-${entity.key.replace(/[^a-zA-Z0-9]/g, "_")}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor={entity.color} stopOpacity={0.45} />
                    <stop offset="95%" stopColor={entity.color} stopOpacity={0.0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={isLight ? "#e4e4e7" : "#1e293b"}
                vertical={false}
              />
              <XAxis
                dataKey="time"
                stroke={isLight ? "#71717a" : "#64748b"}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val) => `${val.toFixed(1)}s`}
                tick={{ fontSize: 11, fontFamily: "monospace" }}
              />
              <YAxis
                stroke={isLight ? "#71717a" : "#64748b"}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val) => `${Math.round(val * 100)}%`}
                tick={{ fontSize: 11, fontFamily: "monospace" }}
                domain={[0, 1.0]}
              />
              <RechartsTooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div
                        className={`p-3.5 border rounded-2xl shadow-2xl backdrop-blur-xl min-w-[220px] ${
                          isLight
                            ? "bg-white/95 border-zinc-200 text-zinc-900"
                            : "bg-slate-950/95 border-slate-800 text-zinc-100"
                        }`}
                      >
                        <div className="flex items-center justify-between border-b border-zinc-800/40 pb-2 mb-2">
                          <span className="font-mono text-xs font-bold text-indigo-400 flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {typeof label === "number" ? label.toFixed(2) : label}s / {duration.toFixed(1)}s
                          </span>
                          <span className="text-[10px] text-zinc-400 font-mono">
                            {payload.length} Signals
                          </span>
                        </div>
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {payload.map((entry: any, idx: number) => {
                            const val = entry.value !== undefined ? (entry.value as number) : 0;
                            const isConfidenceHigh = val >= 0.8;
                            const isConfidenceMed = val >= 0.5 && val < 0.8;

                            return (
                              <div
                                key={idx}
                                className="flex items-center justify-between gap-3 text-xs"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: entry.color }}
                                  />
                                  <span className="font-semibold text-zinc-300 truncate max-w-[130px]">
                                    {entry.name}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0 font-mono font-bold">
                                  <span
                                    style={{ color: entry.color }}
                                    className="text-xs"
                                  >
                                    {Math.round(val * 100)}%
                                  </span>
                                  {isConfidenceHigh && (
                                    <span className="text-[9px] bg-emerald-500/20 text-emerald-400 px-1 rounded">
                                      High
                                    </span>
                                  )}
                                  {isConfidenceMed && (
                                    <span className="text-[9px] bg-amber-500/20 text-amber-400 px-1 rounded">
                                      Med
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              {showConfidenceThresholdLine && (
                <ReferenceLine
                  y={0.8}
                  stroke="#10b981"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  label={{
                    value: "80% High Confidence",
                    fill: "#10b981",
                    fontSize: 10,
                    position: "insideTopRight",
                  }}
                />
              )}
              {activeKeys.map((key) => {
                const entity = entityMetadataList.find((e) => e.key === key);
                const color = entity ? entity.color : "#6366f1";
                const isHighlight = activeHighlightKey === key;

                return (
                  <Area
                    key={key}
                    type={curveType}
                    dataKey={key}
                    name={entity?.label || key}
                    stroke={color}
                    strokeWidth={isHighlight ? 3.5 : 2}
                    fill={`url(#grad-${key.replace(/[^a-zA-Z0-9]/g, "_")})`}
                    activeDot={{ r: 6, stroke: color, strokeWidth: 2, fill: "#fff" }}
                    dot={false}
                  />
                );
              })}
              <Brush
                dataKey="time"
                height={26}
                stroke={isLight ? "#6366f1" : "#818cf8"}
                fill={isLight ? "#f4f4f5" : "#0f172a"}
                tickFormatter={(t) => `${t.toFixed(1)}s`}
              />
            </AreaChart>
          ) : chartType === "line" ? (
            <LineChart
              data={timeSeriesData}
              margin={{ top: 10, right: 20, left: -10, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={isLight ? "#e4e4e7" : "#1e293b"}
                vertical={false}
              />
              <XAxis
                dataKey="time"
                stroke={isLight ? "#71717a" : "#64748b"}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val) => `${val.toFixed(1)}s`}
                tick={{ fontSize: 11, fontFamily: "monospace" }}
              />
              <YAxis
                stroke={isLight ? "#71717a" : "#64748b"}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val) => `${Math.round(val * 100)}%`}
                tick={{ fontSize: 11, fontFamily: "monospace" }}
                domain={[0, 1.0]}
              />
              <RechartsTooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div
                        className={`p-3.5 border rounded-2xl shadow-2xl backdrop-blur-xl min-w-[200px] ${
                          isLight
                            ? "bg-white/95 border-zinc-200 text-zinc-900"
                            : "bg-slate-950/95 border-slate-800 text-zinc-100"
                        }`}
                      >
                        <div className="font-mono text-xs font-bold text-indigo-400 mb-2 border-b border-zinc-800/40 pb-1">
                          Timestamp: {typeof label === "number" ? label.toFixed(2) : label}s
                        </div>
                        <div className="space-y-1.5">
                          {payload.map((entry: any, idx: number) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: entry.color }}
                                />
                                <span className="font-semibold text-zinc-300">{entry.name}</span>
                              </div>
                              <span
                                className="font-mono font-bold"
                                style={{ color: entry.color }}
                              >
                                {entry.value !== undefined ? `${Math.round(entry.value * 100)}%` : "0%"}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              {showConfidenceThresholdLine && (
                <ReferenceLine
                  y={0.8}
                  stroke="#10b981"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                />
              )}
              {activeKeys.map((key) => {
                const entity = entityMetadataList.find((e) => e.key === key);
                const color = entity ? entity.color : "#6366f1";
                const isHighlight = activeHighlightKey === key;

                return (
                  <Line
                    key={key}
                    type={curveType}
                    dataKey={key}
                    name={entity?.label || key}
                    stroke={color}
                    strokeWidth={isHighlight ? 3.5 : 2.5}
                    activeDot={{ r: 6 }}
                    dot={{ r: 2.5, strokeWidth: 1 }}
                  />
                );
              })}
              <Brush
                dataKey="time"
                height={26}
                stroke={isLight ? "#6366f1" : "#818cf8"}
                fill={isLight ? "#f4f4f5" : "#0f172a"}
                tickFormatter={(t) => `${t.toFixed(1)}s`}
              />
            </LineChart>
          ) : (
            <BarChart
              data={entityMetadataList.filter((e) => activeKeys.includes(e.key))}
              layout="vertical"
              margin={{ top: 10, right: 30, left: 30, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={isLight ? "#e4e4e7" : "#1e293b"}
                horizontal={false}
              />
              <XAxis
                type="number"
                domain={[0, 1.0]}
                stroke={isLight ? "#71717a" : "#64748b"}
                tickFormatter={(val) => `${Math.round(val * 100)}%`}
                tick={{ fontSize: 11, fontFamily: "monospace" }}
              />
              <YAxis
                type="category"
                dataKey="label"
                stroke={isLight ? "#71717a" : "#64748b"}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
                width={120}
              />
              <RechartsTooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload as (typeof entityMetadataList)[0];
                    return (
                      <div
                        className={`p-3.5 border rounded-2xl shadow-xl backdrop-blur-md ${
                          isLight
                            ? "bg-white/95 border-zinc-200 text-zinc-900"
                            : "bg-slate-950/95 border-slate-800 text-zinc-100"
                        }`}
                      >
                        <h5 className="font-bold text-xs text-indigo-400 mb-1">{data.label}</h5>
                        {data.category && (
                          <p className="text-[10px] text-zinc-400 mb-2">Category: {data.category}</p>
                        )}
                        <div className="space-y-1 text-xs font-mono">
                          <div className="flex justify-between gap-4">
                            <span className="text-zinc-400">Peak Confidence:</span>
                            <span className="font-bold text-emerald-400">{Math.round(data.maxScore * 100)}%</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-zinc-400">Average Confidence:</span>
                            <span className="font-bold text-indigo-400">{Math.round(data.avgScore * 100)}%</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-zinc-400">Active Duration:</span>
                            <span className="font-bold text-sky-400">{data.activeDuration.toFixed(1)}s</span>
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar dataKey="maxScore" radius={[0, 6, 6, 0]}>
                {entityMetadataList.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};
