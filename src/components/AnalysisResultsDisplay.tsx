import React from "react";
import { VideoFeature, VideoAnalysisResult, CuratedVideo } from "../types";
import { jsPDF } from "jspdf";
import { EntityConfidenceTimeline } from "./EntityConfidenceTimeline";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
} from "recharts";
import {
  Tag,
  Smile,
  ShieldAlert,
  Award,
  Box,
  UserCheck,
  Film,
  Languages,
  Type,
  TrendingUp,
  Cpu,
  Bookmark,
  Download,
  FileJson,
  History,
  Tv,
  FileText,
} from "lucide-react";

interface AnalysisResultsDisplayProps {
  selectedFeature: VideoFeature;
  result: VideoAnalysisResult | null;
  theme?: "light" | "dark-hc";
  onSaveToHistory?: () => void;
  video?: CuratedVideo | null;
}

export const AnalysisResultsDisplay: React.FC<AnalysisResultsDisplayProps> = ({
  selectedFeature,
  result,
  theme = "dark-hc",
  onSaveToHistory,
  video,
}) => {
  if (!result) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center border border-zinc-900 bg-zinc-950/40 rounded-2xl">
        <Cpu className="h-8 w-8 text-zinc-600 mb-2" />
        <h4 className="font-display font-semibold text-sm text-zinc-300">No Analysis Cached Yet</h4>
        <p className="text-xs text-zinc-500 max-w-[280px] mt-1 leading-relaxed">
          Select a feature above and click <strong>Analyze Video Feature</strong> to process live frames.
        </p>
      </div>
    );
  }

  const chartData = React.useMemo(() => {
    if (!result) return [];
    
    const duration = video?.duration || 10;
    
    if (selectedFeature === "face_detection" && result.faces) {
      const tsSet = new Set<number>();
      result.faces.forEach(f => f.boundingBoxes.forEach(b => tsSet.add(parseFloat(b.timestamp.toFixed(1)))));
      tsSet.add(0);
      tsSet.add(parseFloat(duration.toFixed(1)));
      const sortedTs = Array.from(tsSet).sort((a, b) => a - b);
      
      return sortedTs.map(ts => {
        const point: any = { time: ts };
        result.faces?.forEach(face => {
          const matchingBox = face.boundingBoxes.find(b => Math.abs(b.timestamp - ts) < 0.6);
          const key = `Face #${face.faceId}`;
          if (matchingBox) {
            if (matchingBox.emotions) {
              point[`${key} Joy`] = matchingBox.emotions.joy;
              point[`${key} Sorrow`] = matchingBox.emotions.sorrow;
              point[`${key} Surprise`] = matchingBox.emotions.surprise;
              point[`${key} Anger`] = matchingBox.emotions.anger;
            } else {
              point[key] = 1.0;
            }
          } else {
            if (face.boundingBoxes[0]?.emotions) {
              point[`${key} Joy`] = 0;
              point[`${key} Sorrow`] = 0;
              point[`${key} Surprise`] = 0;
              point[`${key} Anger`] = 0;
            } else {
              point[key] = 0;
            }
          }
        });
        return point;
      });
    }
    
    if (selectedFeature === "object_tracking" && result.objects) {
      const tsSet = new Set<number>();
      result.objects.forEach(o => o.boxes.forEach(b => tsSet.add(parseFloat(b.timestamp.toFixed(1)))));
      tsSet.add(0);
      tsSet.add(parseFloat(duration.toFixed(1)));
      const sortedTs = Array.from(tsSet).sort((a, b) => a - b);
      
      return sortedTs.map(ts => {
        const point: any = { time: ts };
        result.objects?.forEach(obj => {
          const key = `${obj.entity} (#${obj.trackId})`;
          const matchingBox = obj.boxes.find(b => Math.abs(b.timestamp - ts) < 0.6);
          point[key] = matchingBox ? obj.confidence : 0;
        });
        return point;
      });
    }
    
    if (selectedFeature === "logo_recognition" && result.logos) {
      const tsSet = new Set<number>();
      result.logos.forEach(l => l.boxes.forEach(b => tsSet.add(parseFloat(b.timestamp.toFixed(1)))));
      tsSet.add(0);
      tsSet.add(parseFloat(duration.toFixed(1)));
      const sortedTs = Array.from(tsSet).sort((a, b) => a - b);
      
      return sortedTs.map(ts => {
        const point: any = { time: ts };
        result.logos?.forEach(logo => {
          const key = logo.description;
          const matchingBox = logo.boxes.find(b => Math.abs(b.timestamp - ts) < 0.6);
          point[key] = matchingBox ? logo.confidence : 0;
        });
        return point;
      });
    }

    if (selectedFeature === "text_detection" && result.textDetections) {
      const tsSet = new Set<number>();
      result.textDetections.forEach(t => t.boxes.forEach(b => tsSet.add(parseFloat(b.timestamp.toFixed(1)))));
      tsSet.add(0);
      tsSet.add(parseFloat(duration.toFixed(1)));
      const sortedTs = Array.from(tsSet).sort((a, b) => a - b);
      
      return sortedTs.map(ts => {
        const point: any = { time: ts };
        result.textDetections?.forEach(txt => {
          const key = `"${txt.text.substring(0, 15)}"`;
          const matchingBox = txt.boxes.find(b => Math.abs(b.timestamp - ts) < 0.6);
          point[key] = matchingBox ? txt.confidence : 0;
        });
        return point;
      });
    }

    if (selectedFeature === "person_detection" && result.people) {
      const tsSet = new Set<number>();
      result.people.forEach(p => p.boxes.forEach(b => tsSet.add(parseFloat(b.timestamp.toFixed(1)))));
      tsSet.add(0);
      tsSet.add(parseFloat(duration.toFixed(1)));
      const sortedTs = Array.from(tsSet).sort((a, b) => a - b);
      
      return sortedTs.map(ts => {
        const point: any = { time: ts };
        result.people?.forEach(person => {
          const key = `Person #${person.personId}`;
          const matchingBox = person.boxes.find(b => Math.abs(b.timestamp - ts) < 0.6);
          point[key] = matchingBox ? 1.0 : 0;
        });
        return point;
      });
    }

    if (selectedFeature === "label_detection" && result.labels) {
      const tsSet = new Set<number>();
      for (let i = 0; i <= duration; i += 1.0) {
        tsSet.add(i);
      }
      const sortedTs = Array.from(tsSet).sort((a, b) => a - b);
      
      return sortedTs.map(ts => {
        const point: any = { time: ts };
        result.labels?.forEach(label => {
          const key = label.entity;
          const activeSegment = label.segments.find(seg => ts >= seg.startTime && ts <= seg.endTime);
          point[key] = activeSegment ? activeSegment.confidence : 0;
        });
        return point;
      });
    }

    if (selectedFeature === "speech_transcription" && result.speech) {
      const tsSet = new Set<number>();
      for (let i = 0; i <= duration; i += 1.0) {
        tsSet.add(i);
      }
      const sortedTs = Array.from(tsSet).sort((a, b) => a - b);
      
      return sortedTs.map(ts => {
        const point: any = { time: ts };
        result.speech?.forEach((s, idx) => {
          const key = `Speech Seg #${idx + 1}`;
          const isActive = ts >= s.startTime && ts <= s.endTime;
          point[key] = isActive ? s.confidence : 0;
        });
        return point;
      });
    }

    if (selectedFeature === "shot_change" && result.shots) {
      const tsSet = new Set<number>();
      for (let i = 0; i <= duration; i += 1.0) {
        tsSet.add(i);
      }
      const sortedTs = Array.from(tsSet).sort((a, b) => a - b);
      
      return sortedTs.map(ts => {
        const point: any = { time: ts };
        result.shots?.forEach((s, idx) => {
          const key = `Shot #${idx + 1}`;
          const isActive = ts >= s.startTime && ts <= s.endTime;
          point[key] = isActive ? s.confidence : 0;
        });
        return point;
      });
    }

    return [];
  }, [result, selectedFeature, video]);

  const chartKeys = React.useMemo(() => {
    if (chartData.length === 0) return [];
    return Object.keys(chartData[0]).filter(k => k !== "time");
  }, [chartData]);

  const visibleKeys = React.useMemo(() => {
    if (chartKeys.length <= 5) return chartKeys;
    return chartKeys.slice(0, 5);
  }, [chartKeys]);

  const convertToCSV = (feature: VideoFeature, data: VideoAnalysisResult): string => {
    let rows: string[][] = [];

    switch (feature) {
      case "label_detection":
        rows.push(["Entity", "Categories", "Confidence", "Start Time (s)", "End Time (s)", "Segment Confidence"]);
        if (data.labels) {
          data.labels.forEach((item) => {
            const categories = item.categories.join("; ");
            item.segments.forEach((seg) => {
              rows.push([
                item.entity,
                categories,
                item.confidence.toString(),
                seg.startTime.toFixed(2),
                seg.endTime.toFixed(2),
                seg.confidence.toString(),
              ]);
            });
          });
        }
        break;

      case "face_detection":
        rows.push(["Face ID", "Timestamp (s)", "xMin (%)", "yMin (%)", "xMax (%)", "yMax (%)", "Joy (%)", "Sorrow (%)", "Surprise (%)", "Anger (%)"]);
        if (data.faces) {
          data.faces.forEach((face) => {
            face.boundingBoxes.forEach((b) => {
              const emo = b.emotions || { joy: 0, sorrow: 0, surprise: 0, anger: 0 };
              rows.push([
                face.faceId.toString(),
                b.timestamp.toFixed(2),
                b.box.xMin.toFixed(1),
                b.box.yMin.toFixed(1),
                b.box.xMax.toFixed(1),
                b.box.yMax.toFixed(1),
                (emo.joy * 100).toFixed(0),
                (emo.sorrow * 100).toFixed(0),
                (emo.surprise * 100).toFixed(0),
                (emo.anger * 100).toFixed(0),
              ]);
            });
          });
        }
        break;

      case "explicit_content":
        rows.push(["Category", "Likelihood Rating"]);
        if (data.explicitContent) {
          const ec = data.explicitContent;
          rows.push(["Adult / Pornographic", ec.adult]);
          rows.push(["Medical / Surgery", ec.medical]);
          rows.push(["Violence & Gore", ec.violence]);
          rows.push(["Racy & Suggestive", ec.racy]);
          rows.push(["Spoof / Meme Satire", ec.spoof]);
        }
        break;

      case "logo_recognition":
        rows.push(["Description", "Confidence", "Timestamp (s)", "xMin (%)", "yMin (%)", "xMax (%)", "yMax (%)"]);
        if (data.logos) {
          data.logos.forEach((logo) => {
            logo.boxes.forEach((b) => {
              rows.push([
                logo.description,
                logo.confidence.toString(),
                b.timestamp.toFixed(2),
                b.box.xMin.toFixed(1),
                b.box.yMin.toFixed(1),
                b.box.xMax.toFixed(1),
                b.box.yMax.toFixed(1),
              ]);
            });
          });
        }
        break;

      case "object_tracking":
        rows.push(["Entity", "Confidence", "Track ID", "Timestamp (s)", "xMin (%)", "yMin (%)", "xMax (%)", "yMax (%)"]);
        if (data.objects) {
          data.objects.forEach((obj) => {
            obj.boxes.forEach((b) => {
              rows.push([
                obj.entity,
                obj.confidence.toString(),
                obj.trackId.toString(),
                b.timestamp.toFixed(2),
                b.box.xMin.toFixed(1),
                b.box.yMin.toFixed(1),
                b.box.xMax.toFixed(1),
                b.box.yMax.toFixed(1),
              ]);
            });
          });
        }
        break;

      case "person_detection":
        rows.push(["Person ID", "Attire/Clothing", "Timestamp (s)", "xMin (%)", "yMin (%)", "xMax (%)", "yMax (%)"]);
        if (data.people) {
          data.people.forEach((p) => {
            const clothing = p.clothing ? p.clothing.join("; ") : "";
            p.boxes.forEach((b) => {
              rows.push([
                p.personId.toString(),
                clothing,
                b.timestamp.toFixed(2),
                b.box.xMin.toFixed(1),
                b.box.yMin.toFixed(1),
                b.box.xMax.toFixed(1),
                b.box.yMax.toFixed(1),
              ]);
            });
          });
        }
        break;

      case "shot_change":
        rows.push(["Shot Number", "Start Time (s)", "End Time (s)", "Confidence"]);
        if (data.shots) {
          data.shots.forEach((shot, idx) => {
            rows.push([
              (idx + 1).toString(),
              shot.startTime.toFixed(2),
              shot.endTime.toFixed(2),
              shot.confidence.toString(),
            ]);
          });
        }
        break;

      case "speech_transcription":
        rows.push(["Start Time (s)", "End Time (s)", "Text", "Confidence"]);
        if (data.speech) {
          data.speech.forEach((line) => {
            rows.push([
              line.startTime.toFixed(2),
              line.endTime.toFixed(2),
              line.text,
              line.confidence.toString(),
            ]);
          });
        }
        break;

      case "text_detection":
        rows.push(["Text", "Confidence", "Timestamp (s)", "xMin (%)", "yMin (%)", "xMax (%)", "yMax (%)"]);
        if (data.textDetections) {
          data.textDetections.forEach((txt) => {
            txt.boxes.forEach((b) => {
              rows.push([
                txt.text,
                txt.confidence.toString(),
                b.timestamp.toFixed(2),
                b.box.xMin.toFixed(1),
                b.box.yMin.toFixed(1),
                b.box.xMax.toFixed(1),
                b.box.yMax.toFixed(1),
              ]);
            });
          });
        }
        break;

      default:
        rows.push(["Summary"]);
        rows.push([data.summary]);
    }

    return rows.map((r) => r.map(cell => {
      // Escape cells if they contain commas, quotes, or newlines
      const escaped = cell.replace(/"/g, '""');
      if (cell.includes(",") || cell.includes("\"") || cell.includes("\n")) {
        return `"${escaped}"`;
      }
      return escaped;
    }).join(",")).join("\n");
  };

  const downloadJSON = () => {
    const filename = `video_intelligence_${selectedFeature}_${new Date().toISOString().split('T')[0]}.json`;
    const jsonStr = JSON.stringify(result, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const downloadCSV = () => {
    const filename = `video_intelligence_${selectedFeature}_${new Date().toISOString().split('T')[0]}.csv`;
    const csvContent = convertToCSV(selectedFeature, result);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const downloadPDF = () => {
    if (!result) return;

    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - 2 * margin;

    let y = 15;

    // Helper to check for space and add page
    const checkPageBreak = (neededHeight: number) => {
      if (y + neededHeight > pageHeight - margin) {
        doc.addPage();
        y = margin;
        drawFooter();
      }
    };

    // Footer drawer
    const drawFooter = () => {
      const pageCount = doc.internal.pages.length - 1;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(113, 113, 122);
      doc.text(
        `AI Studio Video Analysis Studio  |  Generated on ${new Date().toLocaleDateString()}`,
        margin,
        pageHeight - 8
      );
      doc.text(
        `Page ${pageCount}`,
        pageWidth - margin,
        pageHeight - 8,
        { align: "right" }
      );
    };

    // Draw header banner
    doc.setFillColor(15, 23, 42); // slate-900 background for top banner
    doc.rect(0, 0, pageWidth, 40, "F");

    // Decorative emerald accent line
    doc.setFillColor(16, 185, 129); // emerald-500
    doc.rect(0, 40, pageWidth, 2, "F");

    // Title text inside banner
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text("VIDEO INTELLIGENCE & AI ANALYSIS REPORT", margin, 18);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text(`Target Feature: ${selectedFeature.replace("_", " ").toUpperCase()}`, margin, 26);
    doc.text(`Source Media: ${video?.title || "Uploaded Video File"}`, margin, 32);

    y = 52;

    // Metadata Block
    doc.setDrawColor(228, 228, 231); // zinc-200
    doc.setFillColor(250, 250, 250); // zinc-50
    doc.roundedRect(margin, y, contentWidth, 24, 2, 2, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122); // zinc-500

    doc.text("RESOLUTION", margin + 5, y + 6);
    doc.text("DURATION", margin + 45, y + 6);
    doc.text("FILE SIZE", margin + 85, y + 6);
    doc.text("CODEC", margin + 125, y + 6);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(24, 24, 27); // zinc-900

    doc.text(video?.resolution || "1920x1080 (1080p)", margin + 5, y + 14);
    doc.text(`${video?.duration || 10}s`, margin + 45, y + 14);
    doc.text(video?.fileSize || "4.8 MB", margin + 85, y + 14);
    doc.text(video?.codec || "H.264 / AVC", margin + 125, y + 14);

    y += 34;

    // 1. Executive Summary
    checkPageBreak(30);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(79, 70, 229); // indigo-600
    doc.text("1. EXECUTIVE SUMMARY & TEXTUAL ANALYSIS", margin, y);
    doc.setDrawColor(79, 70, 229);
    doc.setLineWidth(0.3);
    doc.line(margin, y + 2, margin + 80, y + 2);
    y += 8;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(39, 39, 42); // zinc-800
    
    const summaryLines = doc.splitTextToSize(result.summary, contentWidth);
    summaryLines.forEach((line: string) => {
      checkPageBreak(5);
      doc.text(line, margin, y);
      y += 5.5;
    });

    y += 6;

    // 2. Insights & Key Trends
    if (result.insights && result.insights.length > 0) {
      checkPageBreak(30);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(16, 185, 129); // emerald-600
      doc.text("2. TEMPORAL INSIGHTS & DETECTED PATTERNS", margin, y);
      doc.setDrawColor(16, 185, 129);
      doc.line(margin, y + 2, margin + 80, y + 2);
      y += 8;

      result.insights.forEach((insight: string) => {
        const bulletLines = doc.splitTextToSize(`•  ${insight}`, contentWidth - 4);
        bulletLines.forEach((line: string, lineIdx: number) => {
          checkPageBreak(5);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9.5);
          doc.setTextColor(39, 39, 42);
          doc.text(line, margin + (lineIdx === 0 ? 0 : 4), y);
          y += 5.5;
        });
        y += 1.5;
      });
    }

    y += 6;

    // 3. Selected Keyframe Metadata & Visual Extractions
    checkPageBreak(35);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(14, 165, 233); // sky-500
    doc.text("3. SELECTED KEYFRAME METADATA & VISUAL EXTRACTION", margin, y);
    doc.setDrawColor(14, 165, 233);
    doc.setLineWidth(0.3);
    doc.line(margin, y + 2, margin + 115, y + 2);
    y += 8;

    const keyframeList = result.keyframes || [];
    const segStart = result.segmentStart !== undefined ? result.segmentStart : 0;
    const segEnd = result.segmentEnd !== undefined ? result.segmentEnd : (video?.duration || 10);

    // Metadata summary line
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105); // slate-600
    doc.text(
      `Analysis Segment Window: ${segStart.toFixed(1)}s - ${segEnd.toFixed(1)}s  |  Frames Sampled: ${keyframeList.length || 6}  |  Interval: ${((segEnd - segStart) / Math.max(1, (keyframeList.length || 6) + 1)).toFixed(2)}s`,
      margin,
      y
    );
    y += 7;

    if (keyframeList.length > 0) {
      const colWidth = 56;
      const rowHeight = 36;
      const imgWidth = 54;
      const imgHeight = 28;

      let currentX = margin;
      let maxRowY = y;

      keyframeList.forEach((kf, index) => {
        checkPageBreak(rowHeight + 10);

        const colIndex = index % 3;
        if (colIndex === 0 && index > 0) {
          y = maxRowY + 6;
          checkPageBreak(rowHeight + 10);
        }

        currentX = margin + colIndex * (colWidth + 4);

        doc.setDrawColor(226, 232, 240); // slate-200
        doc.setFillColor(248, 250, 252); // slate-50
        doc.roundedRect(currentX, y, colWidth, rowHeight, 1.5, 1.5, "FD");

        if (kf.base64) {
          try {
            let imgData = kf.base64;
            if (!imgData.startsWith("data:")) {
              imgData = `data:image/jpeg;base64,${imgData}`;
            }
            doc.addImage(imgData, "JPEG", currentX + 1, y + 1, imgWidth, imgHeight);
          } catch {
            doc.setFillColor(241, 245, 249);
            doc.rect(currentX + 1, y + 1, imgWidth, imgHeight, "F");
            doc.setFontSize(8);
            doc.setTextColor(148, 163, 184);
            doc.text("Frame Image", currentX + 15, y + 15);
          }
        }

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42); // slate-900
        doc.text(`Frame #${index + 1} (${kf.timestamp.toFixed(1)}s)`, currentX + 2, y + rowHeight - 2);

        maxRowY = Math.max(maxRowY, y + rowHeight);
      });

      y = maxRowY + 8;
    } else {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text("Keyframe metadata generated across 1 FPS frame sampling timeline interval.", margin, y);
      y += 6;
    }

    y += 4;

    // 4. Technical Feature Details logs
    checkPageBreak(30);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(124, 58, 237); // violet-600
    doc.text(`4. CHRONOLOGICAL STREAM LOGS (${selectedFeature.toUpperCase()})`, margin, y);
    doc.setDrawColor(124, 58, 237);
    doc.line(margin, y + 2, margin + 110, y + 2);
    y += 8;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(39, 39, 42);

    // Render features dynamically in a structured text layout inside PDF
    if (selectedFeature === "label_detection" && result.labels) {
      result.labels.forEach((lbl) => {
        checkPageBreak(12);
        doc.setFont("helvetica", "bold");
        doc.text(`• ${lbl.entity}`, margin, y);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.text(`(Confidence: ${Math.round(lbl.confidence * 100)}%, categories: ${lbl.categories.join(", ") || "None"})`, margin + 4, y + 4.5);
        y += 9;
      });
    } else if (selectedFeature === "face_detection" && result.faces) {
      result.faces.forEach((face) => {
        checkPageBreak(15);
        doc.setFont("helvetica", "bold");
        doc.text(`• Face Profile #${face.faceId}`, margin, y);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        const boxes = face.boundingBoxes;
        const start = boxes[0]?.timestamp.toFixed(1) || "0.0";
        const end = boxes[boxes.length - 1]?.timestamp.toFixed(1) || "0.0";
        doc.text(`Track range: ${start}s - ${end}s (${boxes.length} frames detected)`, margin + 4, y + 4.5);
        if (boxes[0]?.emotions) {
          const em = boxes[0].emotions;
          doc.text(`Emotions detected: Joy ${Math.round(em.joy*100)}%, Sorrow ${Math.round(em.sorrow*100)}%, Surprise ${Math.round(em.surprise*100)}%, Anger ${Math.round(em.anger*100)}%`, margin + 4, y + 8.5);
          y += 4;
        }
        y += 9;
      });
    } else if (selectedFeature === "explicit_content" && result.explicitContent) {
      const ec = result.explicitContent;
      const categories = [
        { label: "Adult / Pornographic Content", rating: ec.adult },
        { label: "Medical / Surgery Content", rating: ec.medical },
        { label: "Violence & Gore", rating: ec.violence },
        { label: "Racy / Suggestive Content", rating: ec.racy },
        { label: "Spoof / Meme Satire", rating: ec.spoof },
      ];
      categories.forEach((cat) => {
        checkPageBreak(8);
        doc.setFont("helvetica", "bold");
        doc.text(`• ${cat.label}:`, margin, y);
        doc.setFont("helvetica", "normal");
        doc.text(`Rating Likelihood: ${cat.rating}`, margin + 50, y);
        y += 6;
      });
    } else if (selectedFeature === "logo_recognition" && result.logos) {
      result.logos.forEach((logo) => {
        checkPageBreak(10);
        doc.setFont("helvetica", "bold");
        doc.text(`• ${logo.description}`, margin, y);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.text(`Confidence: ${Math.round(logo.confidence * 100)}% | Found at keyframe markers: ${logo.boxes.map(b => `${b.timestamp.toFixed(1)}s`).join(", ")}`, margin + 4, y + 4.5);
        y += 9;
      });
    } else if (selectedFeature === "object_tracking" && result.objects) {
      result.objects.forEach((obj) => {
        checkPageBreak(10);
        doc.setFont("helvetica", "bold");
        doc.text(`• Tracked Object: ${obj.entity} (Track ID: ${obj.trackId})`, margin, y);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.text(`Confidence score: ${Math.round(obj.confidence * 100)}% over timeline points: ${obj.boxes.map(b => `${b.timestamp.toFixed(1)}s`).join(", ")}`, margin + 4, y + 4.5);
        y += 9;
      });
    } else if (selectedFeature === "person_detection" && result.people) {
      result.people.forEach((p) => {
        checkPageBreak(10);
        doc.setFont("helvetica", "bold");
        doc.text(`• Detected Person #${p.personId}`, margin, y);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.text(`Attire characteristics: ${p.clothing ? p.clothing.join(", ") : "Unspecified/Default apparel"}`, margin + 4, y + 4.5);
        y += 9;
      });
    } else if (selectedFeature === "shot_change" && result.shots) {
      result.shots.forEach((shot, index) => {
        checkPageBreak(8);
        doc.setFont("helvetica", "bold");
        doc.text(`• Shot segment #${index + 1}:`, margin, y);
        doc.setFont("helvetica", "normal");
        doc.text(`${shot.startTime.toFixed(2)}s to ${shot.endTime.toFixed(2)}s  (Confidence: ${Math.round(shot.confidence * 100)}%)`, margin + 35, y);
        y += 7;
      });
    } else if (selectedFeature === "speech_transcription" && result.speech) {
      result.speech.forEach((line, index) => {
        checkPageBreak(15);
        doc.setFont("helvetica", "bold");
        doc.text(`Dialogue segment #${index + 1} (${line.startTime.toFixed(1)}s - ${line.endTime.toFixed(1)}s):`, margin, y);
        doc.setFont("helvetica", "italic");
        doc.setFontSize(9);
        const wrappedLine = doc.splitTextToSize(`"${line.text}"`, contentWidth - 6);
        wrappedLine.forEach((subLine: string) => {
          checkPageBreak(5);
          doc.text(subLine, margin + 4, y + 4.5);
          y += 5;
        });
        y += 4;
      });
    } else if (selectedFeature === "text_detection" && result.textDetections) {
      result.textDetections.forEach((txt) => {
        checkPageBreak(10);
        doc.setFont("helvetica", "bold");
        doc.text(`• Found Overlay Text: "${txt.text}"`, margin, y);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.text(`Confidence rating: ${Math.round(txt.confidence * 100)}% detected on screen.`, margin + 4, y + 4.5);
        y += 9;
      });
    }

    drawFooter();

    // Trigger Browser Save file
    const filename = `video_ai_intelligence_report_${new Date().toISOString().split('T')[0]}.pdf`;
    doc.save(filename);
  };

  // Render Explicit Content moderation meters
  const renderExplicitMeters = () => {
    const data = result.explicitContent;
    if (!data) return <p className="text-xs text-slate-500">No content moderation data.</p>;

    const likelihoodColors = {
      VERY_UNLIKELY: { bg: "bg-emerald-500/15", text: "text-emerald-400", border: "border-emerald-500/20", width: "15%" },
      UNLIKELY: { bg: "bg-emerald-500/10", text: "text-emerald-500", border: "border-emerald-500/10", width: "35%" },
      POSSIBLE: { bg: "bg-amber-500/15", text: "text-amber-400", border: "border-amber-500/20", width: "60%" },
      LIKELY: { bg: "bg-rose-500/15", text: "text-rose-400", border: "border-rose-500/20", width: "85%" },
      VERY_LIKELY: { bg: "bg-rose-600/20", text: "text-rose-500", border: "border-rose-600/30", width: "100%" },
    };

    const categories = [
      { name: "Adult / Pornographic", val: data.adult },
      { name: "Medical / Surgery", val: data.medical },
      { name: "Violence & Gore", val: data.violence },
      { name: "Racy & Suggestive", val: data.racy },
      { name: "Spoof / Meme Satire", val: data.spoof },
    ];

    return (
      <div className="space-y-4">
        <div className="p-3 bg-indigo-950/20 border border-indigo-500/20 rounded-xl">
          <h5 className="text-xs font-mono font-semibold text-indigo-400 uppercase tracking-wider mb-1">Moderation Summary</h5>
          <p className="text-sm text-slate-300 leading-relaxed font-sans">{data.summary || "All content levels clear."}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {categories.map((cat, idx) => {
            const config = likelihoodColors[cat.val || "VERY_UNLIKELY"];
            return (
              <div key={idx} className="p-3.5 bg-zinc-900/10 border border-zinc-800/50 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-300">{cat.name}</span>
                  <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${config.bg} ${config.text} ${config.border}`}>
                    {cat.val}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${cat.val === "VERY_UNLIKELY" || cat.val === "UNLIKELY" ? "bg-emerald-500" : cat.val === "POSSIBLE" ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: config.width }}></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // Render Label Detection card rows
  const renderLabels = () => {
    const list = result.labels;
    if (!list || list.length === 0) return <p className="text-xs text-zinc-500">No label annotations found.</p>;

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {list.map((item, idx) => (
          <div key={idx} className="p-4 bg-zinc-900/20 border border-zinc-850 rounded-xl space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h5 className="font-display font-semibold text-sm text-zinc-200 capitalize">{item.entity}</h5>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {item.categories.map((cat, cIdx) => (
                    <span key={cIdx} className="text-[10px] bg-zinc-900 text-zinc-400 px-1.5 py-0.5 rounded font-mono border border-zinc-800">
                      {cat}
                    </span>
                  ))}
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2 py-1 rounded">
                {Math.round(item.confidence * 100)}%
              </span>
            </div>

            {/* Segment tracking details */}
            <div className="border-t border-slate-800/50 pt-2.5">
              <span className="text-[10px] uppercase font-mono tracking-wider text-slate-500 font-semibold block mb-1">
                Segment Occurrence:
              </span>
              <div className="space-y-1">
                {item.segments.map((seg, sIdx) => (
                  <div key={sIdx} className="flex justify-between items-center text-xs font-mono text-slate-400">
                    <span>{seg.startTime.toFixed(1)}s — {seg.endTime.toFixed(1)}s</span>
                    <span className="text-slate-500">Conf: {Math.round(seg.confidence * 100)}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  // Render Face Detection profiles
  const renderFaces = () => {
    const list = result.faces;
    if (!list || list.length === 0) return <p className="text-xs text-slate-500">No face profiles matched.</p>;

    return (
      <div className="space-y-3">
        {list.map((face, idx) => {
          const boxesWithEmotions = face.boundingBoxes.filter(b => b.emotions);
          // Aggregate maximum emotions
          const latestEmotions = boxesWithEmotions[0]?.emotions || { joy: 0, sorrow: 0, surprise: 0, anger: 0 };

          return (
            <div key={idx} className="p-4 bg-slate-900/30 border border-slate-800/80 rounded-xl space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-800/50 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg">
                    <Smile className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h5 className="font-display font-semibold text-sm text-slate-200">Face Profile #{face.faceId}</h5>
                    <p className="text-xs text-slate-500">Tracked over {face.boundingBoxes.length} timestamp coordinates</p>
                  </div>
                </div>
                <div className="text-xs text-slate-400 font-mono">
                  Timeline: {face.boundingBoxes[0]?.timestamp.toFixed(1)}s — {face.boundingBoxes[face.boundingBoxes.length - 1]?.timestamp.toFixed(1)}s
                </div>
              </div>

              {/* Emotions list progress */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {Object.entries(latestEmotions).map(([key, val]) => (
                  <div key={key} className="bg-slate-900/50 border border-slate-800/50 rounded-lg p-2.5 space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="capitalize text-slate-400 font-medium">{key}</span>
                      <span className="font-mono text-emerald-400 font-semibold">{Math.round((val as number) * 100)}%</span>
                    </div>
                    <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${(val as number) * 100}%` }}></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  // Render Brand Logos list
  const renderLogos = () => {
    const list = result.logos;
    if (!list || list.length === 0) return <p className="text-xs text-slate-500">No brand logos discovered.</p>;

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {list.map((logo, idx) => (
          <div key={idx} className="p-4 bg-slate-900/30 border border-slate-800/80 rounded-xl flex items-center justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <Award className="h-4 w-4 text-sky-400" />
                <h5 className="font-display font-semibold text-sm text-slate-200">{logo.description}</h5>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Found at: {logo.boxes.map(b => `${b.timestamp.toFixed(1)}s`).join(", ")}
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2 py-1 rounded">
              {Math.round(logo.confidence * 100)}%
            </span>
          </div>
        ))}
      </div>
    );
  };

  // Render Object Tracking list
  const renderObjects = () => {
    const list = result.objects;
    if (!list || list.length === 0) return <p className="text-xs text-slate-500">No objects tracked.</p>;

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {list.map((obj, idx) => (
          <div key={idx} className="p-4 bg-slate-900/30 border border-slate-800/80 rounded-xl space-y-2">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-1.5">
                <Box className="h-4 w-4 text-amber-400" />
                <h5 className="font-display font-semibold text-sm text-slate-200 capitalize">{obj.entity}</h5>
              </div>
              <span className="text-[10px] font-mono bg-amber-500/10 text-amber-400 border border-amber-500/20 px-1.5 py-0.5 rounded">
                Track ID: {obj.trackId}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Keyframes: {obj.boxes.map(b => `${b.timestamp.toFixed(1)}s`).join(", ")}
            </p>
          </div>
        ))}
      </div>
    );
  };

  // Render Person Detection attire & details
  const renderPeople = () => {
    const list = result.people;
    if (!list || list.length === 0) return <p className="text-xs text-slate-500">No people tracked.</p>;

    return (
      <div className="space-y-3">
        {list.map((p, idx) => (
          <div key={idx} className="p-4 bg-slate-900/30 border border-slate-800/80 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="p-2 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-lg">
                <UserCheck className="h-4.5 w-4.5" />
              </div>
              <div className="space-y-1">
                <h5 className="font-display font-semibold text-sm text-slate-200">Person #{p.personId}</h5>
                <div className="flex flex-wrap gap-1">
                  {p.clothing ? p.clothing.map((cl, clIdx) => (
                    <span key={clIdx} className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded font-mono">
                      {cl}
                    </span>
                  )) : (
                    <span className="text-[10px] text-slate-500 italic">No attire detected</span>
                  )}
                </div>
              </div>
            </div>
            <div className="text-xs text-slate-400 font-mono text-right">
              Tracked Coordinates: {p.boxes.length} frames
            </div>
          </div>
        ))}
      </div>
    );
  };

  // Render Shot segments
  const renderShots = () => {
    const list = result.shots;
    if (!list || list.length === 0) return <p className="text-xs text-slate-500">No scene shifts detected.</p>;

    return (
      <div className="space-y-3">
        <div className="flex h-4 bg-slate-800/60 border border-slate-800 rounded-full overflow-hidden w-full">
          {list.map((shot, idx) => {
            const colors = ["bg-indigo-500", "bg-sky-500", "bg-emerald-500", "bg-amber-500"];
            const bgClass = colors[idx % colors.length];
            const duration = shot.endTime - shot.startTime;
            return (
              <div
                key={idx}
                className={`${bgClass} h-full border-r border-slate-950/20`}
                style={{ flexGrow: duration }}
                title={`Shot ${idx + 1}: ${shot.startTime.toFixed(1)}s - ${shot.endTime.toFixed(1)}s`}
              />
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {list.map((shot, idx) => (
            <div key={idx} className="p-3 bg-slate-900/30 border border-slate-800/80 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono text-indigo-400 uppercase tracking-wider font-semibold">Shot #{idx + 1}</span>
                <p className="text-xs text-slate-300 font-mono mt-0.5">{shot.startTime.toFixed(1)}s — {shot.endTime.toFixed(1)}s</p>
              </div>
              <span className="text-xs font-mono text-slate-400">
                Confidence: {Math.round(shot.confidence * 100)}%
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Render Speech Transcription logs
  const renderSpeech = () => {
    const list = result.speech;
    if (!list || list.length === 0) return <p className="text-xs text-slate-500">No dialogue transcripts.</p>;

    return (
      <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
        {list.map((line, idx) => (
          <div key={idx} className="p-3.5 bg-slate-900/30 border border-slate-800/80 rounded-xl space-y-1.5 hover:bg-slate-900/50 transition-colors">
            <div className="flex justify-between items-center border-b border-slate-800/50 pb-1.5">
              <span className="text-[10px] font-mono text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.5 rounded">
                Time: {line.startTime.toFixed(1)}s — {line.endTime.toFixed(1)}s
              </span>
              <span className="text-xs font-mono text-slate-500">
                Confidence: {Math.round(line.confidence * 100)}%
              </span>
            </div>
            <p className="text-sm text-slate-200 italic font-serif leading-relaxed">
              "{line.text}"
            </p>
          </div>
        ))}
      </div>
    );
  };

  // Render OCR visual text detections
  const renderTextDetections = () => {
    const list = result.textDetections;
    if (!list || list.length === 0) return <p className="text-xs text-slate-500">No on-screen text discovered.</p>;

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {list.map((txt, idx) => (
          <div key={idx} className="p-4 bg-slate-900/30 border border-slate-800/80 rounded-xl flex items-center justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <Type className="h-4 w-4 text-rose-400" />
                <h5 className="font-mono text-sm text-slate-200">"{txt.text}"</h5>
              </div>
              <p className="text-xs text-slate-500">
                Found in {txt.boxes.length} timeline frame segments
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2 py-1 rounded">
              {Math.round(txt.confidence * 100)}%
            </span>
          </div>
        ))}
      </div>
    );
  };

  // Switch to the correct layout block
  const renderFeatureDetails = () => {
    switch (selectedFeature) {
      case "label_detection":
        return renderLabels();
      case "face_detection":
        return renderFaces();
      case "explicit_content":
        return renderExplicitMeters();
      case "logo_recognition":
        return renderLogos();
      case "object_tracking":
        return renderObjects();
      case "person_detection":
        return renderPeople();
      case "shot_change":
        return renderShots();
      case "speech_transcription":
        return renderSpeech();
      case "text_detection":
        return renderTextDetections();
      default:
        return null;
    }
  };

  const isLight = theme === "light";

  return (
    <div className="space-y-4">
      {/* Header summaries */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* API Response Summary */}
        <div className={`p-4 border rounded-2xl space-y-2 transition-colors duration-200 lg:col-span-2 ${
          isLight ? "bg-white border-zinc-200 text-zinc-900" : "bg-zinc-950 border-zinc-900 text-zinc-100"
        }`}>
          <h4 className={`font-display font-semibold text-sm flex items-center gap-1.5 ${
            isLight ? "text-zinc-800" : "text-zinc-300"
          }`}>
            <Bookmark className="h-4 w-4 text-indigo-500" />
            AI Video Understanding Summary
          </h4>
          <p className={`text-xs md:text-sm leading-relaxed font-sans ${
            isLight ? "text-zinc-600" : "text-zinc-400"
          }`}>
            {result.summary}
          </p>
        </div>
 
        {/* AI Key Insights */}
        <div className={`p-4 border rounded-2xl space-y-2 flex flex-col justify-between transition-colors duration-200 ${
          isLight ? "bg-white border-zinc-200 text-zinc-900" : "bg-zinc-950 border-zinc-900 text-zinc-100"
        }`}>
          <div>
            <h4 className={`font-display font-semibold text-sm flex items-center gap-1.5 ${
              isLight ? "text-zinc-800" : "text-zinc-300"
            }`}>
              <TrendingUp className="h-4 w-4 text-emerald-500" />
              Temporal Insights
            </h4>
            <ul className="text-xs list-disc list-inside space-y-1.5 mt-2 leading-relaxed">
              {result.insights && result.insights.length > 0 ? (
                result.insights.map((ins, index) => (
                  <li key={index} className="pl-1">
                    <span className={isLight ? "text-zinc-650" : "text-zinc-400"}>{ins}</span>
                  </li>
                ))
              ) : (
                <>
                  <li className={isLight ? "text-zinc-650" : "text-zinc-400"}>Analyzed {selectedFeature.replace("_", " ")} tracks over timeline indices.</li>
                  <li className={isLight ? "text-zinc-650" : "text-zinc-400"}>No explicit content violations found within clips.</li>
                </>
              )}
            </ul>
          </div>
        </div>
      </div>
 
      {/* Technical Video Metadata Section */}
      {video && (
        <div className={`p-4 border rounded-2xl transition-colors duration-200 ${
          isLight
            ? "bg-white border-zinc-200 text-zinc-900 shadow-sm"
            : "bg-zinc-950 border-zinc-900 text-zinc-100 shadow-lg"
        }`}>
          <div className="flex items-center justify-between border-b border-zinc-800/40 pb-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
              </span>
              <h4 className={`font-display font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5 ${
                isLight ? "text-zinc-800" : "text-indigo-400"
              }`}>
                <Tv className="h-4 w-4 text-indigo-500" />
                Technical Video Stream Metadata
              </h4>
            </div>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md border ${
              isLight
                ? "bg-zinc-100 border-zinc-200 text-zinc-600"
                : "bg-zinc-900/40 border-zinc-800 text-zinc-500"
            }`}>
              Stream Category: {video.category}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="space-y-0.5">
              <span className="text-[10px] text-zinc-500 font-mono font-bold block uppercase tracking-wider">Stream Resolution</span>
              <span className={`text-xs font-mono font-bold ${isLight ? "text-zinc-900" : "text-zinc-300"}`}>
                {video.resolution || "1920x1080 (1080p)"}
              </span>
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] text-zinc-500 font-mono font-bold block uppercase tracking-wider">Target Frame Rate</span>
              <span className={`text-xs font-mono font-bold ${isLight ? "text-zinc-900" : "text-zinc-300"}`}>
                {video.frameRate ? `${video.frameRate}` : "30 fps"}
              </span>
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] text-zinc-500 font-mono font-bold block uppercase tracking-wider">Source File Size</span>
              <span className={`text-xs font-mono font-bold ${isLight ? "text-zinc-900" : "text-zinc-300"}`}>
                {video.fileSize || "4.8 MB"}
              </span>
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] text-zinc-500 font-mono font-bold block uppercase tracking-wider">Decoding Codec</span>
              <span className={`text-xs font-mono font-bold ${isLight ? "text-zinc-900" : "text-zinc-300"}`}>
                {video.codec || "H.264 / AVC"}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Captured Keyframes Metadata UI Section */}
      {result.keyframes && result.keyframes.length > 0 && (
        <div className={`p-4 border rounded-2xl transition-colors duration-200 ${
          isLight
            ? "bg-white border-zinc-200 text-zinc-900 shadow-sm"
            : "bg-zinc-950 border-zinc-900 text-zinc-100 shadow-lg"
        }`}>
          <div className="flex items-center justify-between border-b border-zinc-800/40 pb-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-500"></span>
              </span>
              <h4 className={`font-display font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5 ${
                isLight ? "text-zinc-800" : "text-sky-400"
              }`}>
                <Film className="h-4 w-4 text-sky-500" />
                Captured Keyframe Visual Metadata ({result.keyframes.length} Frames)
              </h4>
            </div>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md border ${
              isLight
                ? "bg-zinc-100 border-zinc-200 text-zinc-600"
                : "bg-zinc-900/40 border-zinc-800 text-zinc-500"
            }`}>
              Segment: {result.segmentStart !== undefined ? result.segmentStart.toFixed(1) : "0.0"}s - {result.segmentEnd !== undefined ? result.segmentEnd.toFixed(1) : (video?.duration || 10).toFixed(1)}s
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {result.keyframes.map((kf, idx) => (
              <div key={idx} className={`p-2 border rounded-xl space-y-1.5 flex flex-col justify-between ${
                isLight ? "bg-zinc-50 border-zinc-200" : "bg-zinc-900/40 border-zinc-800"
              }`}>
                <div className="relative aspect-video rounded-lg overflow-hidden bg-black/40 border border-zinc-800/50">
                  <img
                    src={kf.base64.startsWith("data:") ? kf.base64 : `data:image/jpeg;base64,${kf.base64}`}
                    alt={`Keyframe ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1 right-1 text-[9px] font-mono bg-black/80 text-sky-400 px-1 rounded border border-sky-500/30">
                    {kf.timestamp.toFixed(1)}s
                  </span>
                </div>
                <div className="flex justify-between items-center text-[10px] font-mono text-zinc-400">
                  <span>Frame #{idx + 1}</span>
                  <span className="text-zinc-500">{kf.timestamp.toFixed(1)}s</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Granular Entity Confidence Scores Timeline Chart */}
      <EntityConfidenceTimeline
        selectedFeature={selectedFeature}
        result={result}
        video={video}
        theme={theme}
      />

      {/* Feature Specific Detail List Card */}
      <div className={`p-5 border rounded-2xl space-y-4 shadow-sm transition-colors duration-200 ${
        isLight ? "bg-white border-zinc-200" : "bg-zinc-950/50 border-zinc-900"
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800/40 pb-3">
          <h4 className={`font-display font-bold text-base flex items-center gap-2 ${
            isLight ? "text-zinc-900" : "text-zinc-100"
          }`}>
            {selectedFeature === "label_detection" && <Tag className="h-5 w-5 text-indigo-500" />}
            {selectedFeature === "face_detection" && <Smile className="h-5 w-5 text-emerald-500" />}
            {selectedFeature === "explicit_content" && <ShieldAlert className="h-5 w-5 text-rose-500" />}
            {selectedFeature === "logo_recognition" && <Award className="h-5 w-5 text-sky-500" />}
            {selectedFeature === "object_tracking" && <Box className="h-5 w-5 text-amber-500" />}
            {selectedFeature === "person_detection" && <UserCheck className="h-5 w-5 text-indigo-500" />}
            {selectedFeature === "shot_change" && <Film className="h-5 w-5 text-emerald-500" />}
            {selectedFeature === "speech_transcription" && <Languages className="h-5 w-5 text-indigo-500" />}
            {selectedFeature === "text_detection" && <Type className="h-5 w-5 text-rose-500" />}
            API Response Payload: {selectedFeature.replace("_", " ").toUpperCase()}
          </h4>

          <div className="flex items-center gap-2 flex-wrap">
            {onSaveToHistory && (
              <button
                onClick={onSaveToHistory}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold py-1.5 px-3 rounded-lg transition-all shadow-sm focus:ring-2 min-h-[36px] cursor-pointer ${
                  isLight
                    ? "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 focus:ring-indigo-550"
                    : "bg-indigo-950/40 hover:bg-indigo-950/80 text-indigo-300 border border-indigo-900 focus:ring-indigo-500"
                }`}
                title="Pin this analysis to your history log"
                aria-label="Save analysis to history"
              >
                <History className="h-4 w-4 text-indigo-500" />
                <span>Save to History</span>
              </button>
            )}
            <button
              onClick={downloadJSON}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold py-1.5 px-3 rounded-lg transition-all shadow-sm focus:ring-2 min-h-[36px] cursor-pointer ${
                isLight
                  ? "bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-300 focus:ring-zinc-600"
                  : "bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 focus:ring-white"
              }`}
              title="Download results as JSON file"
              aria-label="Download results as JSON"
            >
              <FileJson className="h-4 w-4 text-indigo-500" />
              <span>Download as JSON</span>
            </button>
            <button
              onClick={downloadCSV}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold py-1.5 px-3 rounded-lg transition-all shadow-sm focus:ring-2 min-h-[36px] cursor-pointer ${
                isLight
                  ? "bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-300 focus:ring-zinc-600"
                  : "bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 focus:ring-white"
              }`}
              title="Download results as CSV file"
              aria-label="Download results as CSV"
            >
              <Download className="h-4 w-4 text-emerald-500" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={downloadPDF}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold py-1.5 px-3 rounded-lg transition-all shadow-sm focus:ring-2 min-h-[36px] cursor-pointer ${
                isLight
                  ? "bg-indigo-600 hover:bg-indigo-700 text-white border border-indigo-700 focus:ring-indigo-500"
                  : "bg-indigo-500 hover:bg-indigo-600 text-zinc-100 border border-indigo-600 focus:ring-white"
              }`}
              title="Download results as professional PDF document"
              aria-label="Download results as PDF"
            >
              <FileText className="h-4 w-4 text-white" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>
 
        {renderFeatureDetails()}
      </div>
    </div>
  );
};
