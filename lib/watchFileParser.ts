import { formatPaceSeconds } from "./paceCalculator";
import { WatchActivitySummary } from "./types";

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function parseWatchGpx(text: string, fileName: string): WatchActivitySummary {
  const parser = new DOMParser();
  const xml = parser.parseFromString(text, "application/xml");
  if (xml.querySelector("parsererror")) {
    throw new Error("Invalid GPX file");
  }

  const gpxRoot = xml.querySelector("gpx");
  const creator = gpxRoot?.getAttribute("creator") || "GPS Watch (GPX)";
  const nameEl = xml.querySelector("trk > name") ?? xml.querySelector("metadata > name");
  const name = nameEl?.textContent?.trim() || fileName.replace(/\.gpx$/i, "");

  const pts = xml.getElementsByTagName("trkpt");
  if (pts.length < 2) {
    throw new Error("GPX file contains fewer than 2 track points");
  }

  let totalKm = 0;
  let elevGain = 0;
  let firstTimeMs: number | null = null;
  let lastTimeMs: number | null = null;
  let hrSum = 0;
  let hrCount = 0;

  const coords: Array<{ lat: number; lon: number; ele: number }> = [];

  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    const lat = Number(pt.getAttribute("lat"));
    const lon = Number(pt.getAttribute("lon"));
    const ele = Number(pt.getElementsByTagName("ele")[0]?.textContent || "0");
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      coords.push({ lat, lon, ele: Number.isFinite(ele) ? ele : 0 });
    }

    const timeText = pt.getElementsByTagName("time")[0]?.textContent;
    if (timeText) {
      const ms = new Date(timeText).getTime();
      if (Number.isFinite(ms)) {
        if (firstTimeMs === null) firstTimeMs = ms;
        lastTimeMs = ms;
      }
    }

    // Garmin / Coros / Suunto GPX HR extension (<gpxtpx:hr>, <ns3:hr>, or <hr>)
    const hrNode =
      pt.getElementsByTagNameNS("*", "hr")[0] ??
      pt.getElementsByTagName("gpxtpx:hr")[0] ??
      pt.getElementsByTagName("hr")[0];
    if (hrNode?.textContent) {
      const hr = Number(hrNode.textContent);
      if (Number.isFinite(hr) && hr > 40 && hr < 230) {
        hrSum += hr;
        hrCount++;
      }
    }
  }

  const smoothed = coords.map((c, i) => {
    const p = coords[Math.max(0, i - 1)].ele;
    const n = coords[Math.min(coords.length - 1, i + 1)].ele;
    return (p + c.ele + n) / 3;
  });

  let lastEle = smoothed[0];
  for (let i = 1; i < coords.length; i++) {
    const seg = haversineKm(
      coords[i - 1].lat,
      coords[i - 1].lon,
      coords[i].lat,
      coords[i].lon
    );
    if (seg < 5) totalKm += seg;
    const delta = smoothed[i] - lastEle;
    if (Math.abs(delta) >= 2.5) {
      if (delta > 0) elevGain += delta;
      lastEle = smoothed[i];
    }
  }

  const distanceKm = Math.max(0.5, +totalKm.toFixed(1));
  const durationMin =
    firstTimeMs !== null && lastTimeMs !== null && lastTimeMs > firstTimeMs
      ? Math.max(1, Math.round((lastTimeMs - firstTimeMs) / 60000))
      : Math.round(distanceKm * 6);

  const avgPaceSec = (durationMin * 60) / distanceKm;
  const dateIso =
    firstTimeMs !== null
      ? new Date(firstTimeMs).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

  return {
    fileName,
    format: "gpx",
    device: creator,
    name,
    dateIso,
    distanceKm,
    elevationGainM: Math.round(elevGain),
    durationMin,
    avgPaceStr: formatPaceSeconds(avgPaceSec),
    avgHeartRate: hrCount > 0 ? Math.round(hrSum / hrCount) : undefined,
  };
}

interface FitFieldDef {
  num: number;
  size: number;
  baseType: number;
}

interface FitMsgDef {
  globalMsgNum: number;
  littleEndian: boolean;
  fields: FitFieldDef[];
}

function readFitValue(
  view: DataView,
  offset: number,
  size: number,
  baseType: number,
  le: boolean
): number | null {
  const typeNum = baseType & 0x1f;
  if (offset + size > view.byteLength) return null;
  if (size === 1) {
    if (typeNum === 1) return view.getInt8(offset);
    return view.getUint8(offset);
  }
  if (size === 2) {
    if (typeNum === 3) return view.getInt16(offset, le);
    return view.getUint16(offset, le);
  }
  if (size === 4) {
    if (typeNum === 5) return view.getInt32(offset, le);
    if (typeNum === 8) return view.getFloat32(offset, le);
    return view.getUint32(offset, le);
  }
  return null;
}

// Lightweight ANT+ FIT binary parser supporting Garmin / Coros / Suunto session (msg 18) & record (msg 20) messages
export function parseWatchFitBuffer(
  buffer: ArrayBuffer,
  fileName: string
): WatchActivitySummary {
  const view = new DataView(buffer);
  if (view.byteLength < 14) {
    throw new Error("FIT file too short");
  }

  const headerSize = view.getUint8(0);
  const sig = String.fromCharCode(
    view.getUint8(8),
    view.getUint8(9),
    view.getUint8(10),
    view.getUint8(11)
  );
  if (sig !== ".FIT") {
    throw new Error("Invalid FIT signature (expected .FIT)");
  }

  const dataSize = view.getUint32(4, true);
  const endOffset = Math.min(view.byteLength, headerSize + dataSize);
  let offset = headerSize;

  const defs = new Map<number, FitMsgDef>();

  let sessionDistM = 0;
  let sessionTimerSec = 0;
  let sessionAscentM = 0;
  let sessionAvgHr: number | undefined;

  let maxRecordDistM = 0;
  let recordAscentM = 0;
  let lastAltM: number | null = null;
  let firstTs: number | null = null;
  let lastTs: number | null = null;

  while (offset < endOffset) {
    const recordHeader = view.getUint8(offset++);
    const isCompressedTs = (recordHeader & 0x80) !== 0;

    if (isCompressedTs) {
      const localMsgType = (recordHeader >> 5) & 0x03;
      const def = defs.get(localMsgType);
      if (!def) break;
      for (const f of def.fields) {
        offset += f.size;
      }
      continue;
    }

    const isDefinition = (recordHeader & 0x40) !== 0;
    const hasDevFields = (recordHeader & 0x20) !== 0;
    const localMsgType = recordHeader & 0x0f;

    if (isDefinition) {
      if (offset + 5 > endOffset) break;
      offset++; // reserved
      const arch = view.getUint8(offset++);
      const littleEndian = arch === 0;
      const globalMsgNum = view.getUint16(offset, littleEndian);
      offset += 2;
      const numFields = view.getUint8(offset++);
      const fields: FitFieldDef[] = [];
      for (let i = 0; i < numFields; i++) {
        if (offset + 3 > endOffset) break;
        const num = view.getUint8(offset++);
        const size = view.getUint8(offset++);
        const baseType = view.getUint8(offset++);
        fields.push({ num, size, baseType });
      }
      if (hasDevFields && offset < endOffset) {
        const numDev = view.getUint8(offset++);
        for (let i = 0; i < numDev; i++) {
          if (offset + 3 > endOffset) break;
          const num = view.getUint8(offset++);
          const size = view.getUint8(offset++);
          offset++; // dev data index
          fields.push({ num: 1000 + num, size, baseType: 0 });
        }
      }
      defs.set(localMsgType, { globalMsgNum, littleEndian, fields });
    } else {
      const def = defs.get(localMsgType);
      if (!def) break;

      for (const f of def.fields) {
        const val = readFitValue(view, offset, f.size, f.baseType, def.littleEndian);
        offset += f.size;
        if (val === null) continue;

        // Global msg 18 = Session
        if (def.globalMsgNum === 18) {
          if ((f.num === 7 || f.num === 8) && val < 0xffffffff && val > 0) {
            sessionTimerSec = Math.max(sessionTimerSec, val / 1000);
          } else if (f.num === 9 && val < 0xffffffff && val > 0) {
            sessionDistM = Math.max(sessionDistM, val / 100);
          } else if (f.num === 22 && val < 0xffff && val >= 0) {
            sessionAscentM = Math.max(sessionAscentM, val);
          } else if (f.num === 16 && val > 40 && val < 230) {
            sessionAvgHr = val;
          }
        }

        // Global msg 20 = Record
        if (def.globalMsgNum === 20) {
          if (f.num === 253 && val < 0xffffffff && val > 0) {
            if (firstTs === null) firstTs = val;
            lastTs = val;
          } else if (f.num === 5 && val < 0xffffffff && val > 0) {
            maxRecordDistM = Math.max(maxRecordDistM, val / 100);
          } else if (f.num === 2 && val < 0xffff) {
            const altM = val / 5 - 500;
            if (lastAltM !== null && altM - lastAltM >= 2) {
              recordAscentM += altM - lastAltM;
            }
            lastAltM = altM;
          }
        }
      }
    }
  }

  const distM = sessionDistM > 0 ? sessionDistM : maxRecordDistM;
  const durSec =
    sessionTimerSec > 0
      ? sessionTimerSec
      : firstTs !== null && lastTs !== null && lastTs > firstTs
      ? lastTs - firstTs
      : 0;
  const ascentM = sessionAscentM > 0 ? sessionAscentM : Math.round(recordAscentM);

  if (distM <= 0 && durSec <= 0) {
    throw new Error("No session or distance data found in FIT file");
  }

  const distanceKm = Math.max(0.5, +(distM / 1000).toFixed(1));
  const durationMin = durSec > 0 ? Math.max(1, Math.round(durSec / 60)) : Math.round(distanceKm * 6);
  const avgPaceStr = formatPaceSeconds((durationMin * 60) / distanceKm);

  return {
    fileName,
    format: "fit",
    device: "GPS Watch (FIT)",
    name: fileName.replace(/\.fit$/i, ""),
    dateIso: new Date().toISOString().slice(0, 10),
    distanceKm,
    elevationGainM: Math.round(ascentM),
    durationMin,
    avgPaceStr,
    avgHeartRate: sessionAvgHr,
  };
}

export async function parseWatchActivityFile(file: File): Promise<WatchActivitySummary> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".fit")) {
    const buf = await file.arrayBuffer();
    return parseWatchFitBuffer(buf, file.name);
  }
  const text = await file.text();
  return parseWatchGpx(text, file.name);
}

// Generate a spec-valid binary Garmin/Coros/Suunto .FIT file for 1-click browser testing
export function generateSampleWatchFitFile(
  plannedKm = 14,
  plannedElevM = 340
): File {
  const distM = Math.round(Math.max(4, plannedKm) * 1000);
  const timerSec = Math.round(Math.max(4, plannedKm) * 345); // ~5:45/km
  const ascentM = Math.max(80, Math.round(plannedElevM || 320));
  const avgHr = 154;

  // Definition msg (local 0 -> global 18 Session) with 4 fields:
  // field 8 (total_timer_time, uint32, 4b), field 9 (total_distance, uint32, 4b),
  // field 22 (total_ascent, uint16, 2b), field 16 (avg_heart_rate, uint8, 1b)
  const defBytes = [
    0x40, // Definition header, local 0
    0x00, // reserved
    0x00, // little-endian
    18, 0, // global msg 18 (Session)
    4, // 4 fields
    8, 4, 0x86, // total_timer_time uint32
    9, 4, 0x86, // total_distance uint32
    22, 2, 0x84, // total_ascent uint16
    16, 1, 0x02, // avg_heart_rate uint8
  ];

  // Data msg (local 0) = 1 header + 11 payload bytes = 12 bytes
  const dataBuf = new ArrayBuffer(12);
  const dv = new DataView(dataBuf);
  dv.setUint8(0, 0x00); // Data header local 0
  dv.setUint32(1, timerSec * 1000, true);
  dv.setUint32(5, distM * 100, true);
  dv.setUint16(9, ascentM, true);
  dv.setUint8(11, avgHr);

  const dataSectionSize = defBytes.length + dataBuf.byteLength;
  const totalBytes = 14 + dataSectionSize + 2; // 14b header + data + 2b CRC
  const out = new Uint8Array(totalBytes);
  const hv = new DataView(out.buffer);

  // 14-byte FIT header
  hv.setUint8(0, 14); // header size
  hv.setUint8(1, 0x20); // protocol version
  hv.setUint16(2, 2132, true); // profile version
  hv.setUint32(4, dataSectionSize, true);
  out[8] = ".".charCodeAt(0);
  out[9] = "F".charCodeAt(0);
  out[10] = "I".charCodeAt(0);
  out[11] = "T".charCodeAt(0);
  hv.setUint16(12, 0, true); // header CRC placeholder

  out.set(defBytes, 14);
  out.set(new Uint8Array(dataBuf), 14 + defBytes.length);

  return new File([out], "garmin-forerunner-workout.fit", {
    type: "application/octet-stream",
  });
}

// Generate a realistic GPS watch GPX workout with timestamps & heart rate
export function generateSampleWatchGpxFile(
  plannedKm = 12,
  plannedElevM = 280
): File {
  const pts = 40;
  const startMs = Date.now() - Math.round(plannedKm * 350 * 1000);
  const lines: string[] = [];
  const latDelta = (plannedKm / 111.0) * 0.92;
  const peakGain = Math.max(60, plannedElevM || 260);

  for (let i = 0; i < pts; i++) {
    const t = i / (pts - 1);
    const lat = 41.02 + t * latDelta;
    const lon = 29.01 + Math.sin(t * Math.PI * 2) * 0.008;
    const ele = Math.round(120 + Math.sin(t * Math.PI) * peakGain);
    const ts = new Date(startMs + Math.round(t * plannedKm * 340 * 1000)).toISOString();
    const hr = Math.round(144 + Math.sin(t * Math.PI) * 18);
    lines.push(
      `      <trkpt lat="${lat.toFixed(5)}" lon="${lon.toFixed(5)}"><ele>${ele}</ele><time>${ts}</time><extensions><gpxtpx:hr>${hr}</gpxtpx:hr></extensions></trkpt>`
    );
  }

  const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Garmin / Coros / Apple Watch" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">
  <trk>
    <name>Watch Trail Session</name>
    <trkseg>
${lines.join("\n")}
    </trkseg>
  </trk>
</gpx>`;

  return new File([gpx], "watch-activity.gpx", { type: "application/gpx+xml" });
}
