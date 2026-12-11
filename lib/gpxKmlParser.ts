import { ElevationPoint, GpxRouteData, TargetDistance } from "./types";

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

interface RawTrackPoint {
  lat: number;
  lon: number;
  ele: number;
}

function buildRouteFromPoints(
  rawPoints: RawTrackPoint[],
  fileName: string,
  routeName: string
): GpxRouteData {
  if (rawPoints.length < 2) {
    throw new Error("Insufficient track points found in file.");
  }

  let totalDistanceKm = 0;
  let elevationGainM = 0;
  let elevationLossM = 0;
  let minElevationM = rawPoints[0].ele;
  let maxElevationM = rawPoints[0].ele;

  // Apply 3-point moving average smoothing for GPS elevation noise reduction
  const smoothedEle = rawPoints.map((pt, i) => {
    const prev = rawPoints[Math.max(0, i - 1)].ele;
    const next = rawPoints[Math.min(rawPoints.length - 1, i + 1)].ele;
    return (prev + pt.ele + next) / 3;
  });

  const cumulative: ElevationPoint[] = [{ km: 0, ele: Math.round(smoothedEle[0]) }];
  let lastAcceptedEle = smoothedEle[0];

  for (let i = 1; i < rawPoints.length; i++) {
    const segKm = haversineKm(
      rawPoints[i - 1].lat,
      rawPoints[i - 1].lon,
      rawPoints[i].lat,
      rawPoints[i].lon
    );
    // Filter absurd GPS spikes (> 5 km single jump)
    if (segKm < 5) {
      totalDistanceKm += segKm;
    }

    const ele = smoothedEle[i];
    if (ele < minElevationM) minElevationM = ele;
    if (ele > maxElevationM) maxElevationM = ele;

    const delta = ele - lastAcceptedEle;
    // 2.5m hysteresis threshold to prevent GPS micro-jitter overcounting
    if (Math.abs(delta) >= 2.5) {
      if (delta > 0) elevationGainM += delta;
      else elevationLossM += Math.abs(delta);
      lastAcceptedEle = ele;
    }

    cumulative.push({
      km: +totalDistanceKm.toFixed(2),
      ele: Math.round(ele),
    });
  }

  // Downsample to max 90 crisp chart points
  const targetCount = 90;
  let points: ElevationPoint[] = cumulative;
  if (cumulative.length > targetCount) {
    points = [];
    const step = (cumulative.length - 1) / (targetCount - 1);
    for (let i = 0; i < targetCount; i++) {
      points.push(cumulative[Math.round(i * step)]);
    }
  }

  return {
    fileName,
    routeName: routeName || fileName.replace(/\.(gpx|kml)$/i, ""),
    distanceKm: Math.max(0.5, +totalDistanceKm.toFixed(1)),
    elevationGainM: Math.round(elevationGainM),
    elevationLossM: Math.round(elevationLossM),
    minElevationM: Math.round(minElevationM),
    maxElevationM: Math.round(maxElevationM),
    points,
  };
}

export function parseGpxOrKmlText(text: string, fileName: string): GpxRouteData {
  const parser = new DOMParser();
  const xml = parser.parseFromString(text, "application/xml");

  const parserError = xml.querySelector("parsererror");
  if (parserError) {
    throw new Error("Invalid XML structure in GPX/KML file.");
  }

  const isKml =
    fileName.toLowerCase().endsWith(".kml") ||
    xml.getElementsByTagName("kml").length > 0 ||
    xml.getElementsByTagName("coordinates").length > 0;

  if (isKml) {
    const nameEl =
      xml.getElementsByTagName("name")[0] ??
      xml.querySelector("Document > name");
    const routeName = nameEl?.textContent?.trim() || fileName;
    const rawPoints: RawTrackPoint[] = [];

    const coordNodes = xml.getElementsByTagName("coordinates");
    for (let c = 0; c < coordNodes.length; c++) {
      const content = coordNodes[c].textContent?.trim() || "";
      const tuples = content.split(/\s+/).filter(Boolean);
      for (const tuple of tuples) {
        const parts = tuple.split(",").map(Number);
        if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
          rawPoints.push({
            lon: parts[0],
            lat: parts[1],
            ele: Number.isFinite(parts[2]) ? parts[2] : 0,
          });
        }
      }
    }

    // Fallback for gx:coord elements (lon lat ele)
    if (rawPoints.length < 2) {
      const gxCoords = xml.getElementsByTagName("gx:coord");
      for (let i = 0; i < gxCoords.length; i++) {
        const parts = (gxCoords[i].textContent?.trim() || "").split(/\s+/).map(Number);
        if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
          rawPoints.push({
            lon: parts[0],
            lat: parts[1],
            ele: Number.isFinite(parts[2]) ? parts[2] : 0,
          });
        }
      }
    }

    return buildRouteFromPoints(rawPoints, fileName, routeName);
  }

  // GPX parsing (<trkpt> or <rtept>)
  const nameEl =
    xml.querySelector("trk > name") ??
    xml.querySelector("metadata > name") ??
    xml.querySelector("rte > name");
  const routeName = nameEl?.textContent?.trim() || fileName;

  const ptNodes =
    xml.getElementsByTagName("trkpt").length > 0
      ? xml.getElementsByTagName("trkpt")
      : xml.getElementsByTagName("rtept");

  const rawPoints: RawTrackPoint[] = [];
  for (let i = 0; i < ptNodes.length; i++) {
    const node = ptNodes[i];
    const lat = Number(node.getAttribute("lat"));
    const lon = Number(node.getAttribute("lon"));
    const eleText = node.getElementsByTagName("ele")[0]?.textContent;
    const ele = eleText ? Number(eleText) : 0;
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      rawPoints.push({ lat, lon, ele: Number.isFinite(ele) ? ele : 0 });
    }
  }

  return buildRouteFromPoints(rawPoints, fileName, routeName);
}

export function mapDistanceKmToCategory(distanceKm: number): TargetDistance {
  if (distanceKm <= 6) return "5k";
  if (distanceKm <= 13) return "10k";
  if (distanceKm <= 28) return "21k";
  if (distanceKm <= 44) return "42k";
  if (distanceKm <= 84) return "50k-80k";
  return "100k-160k";
}

export function generateSampleAladaglarGpx(): string {
  // Generates a realistic ~45km / ~3,300m D+ alpine sky trail GPX peaking at 3,520m
  const totalPts = 90;
  const startLat = 37.82;
  const startLon = 35.12;
  const pts: string[] = [];

  for (let i = 0; i < totalPts; i++) {
    const t = i / (totalPts - 1);
    const lat = startLat + t * 0.36;
    const lon = startLon + Math.sin(t * Math.PI * 2) * 0.08;
    // 3 sharp alpine peaks reaching > 3350m
    const baseEle = 1520;
    const wave1 = Math.max(0, Math.sin(t * Math.PI * 3)) * 1850;
    const wave2 = Math.sin(t * Math.PI * 9) * 180;
    const ele = Math.round(baseEle + wave1 + wave2 + (t > 0.35 && t < 0.7 ? 240 : 0));
    pts.push(`      <trkpt lat="${lat.toFixed(5)}" lon="${lon.toFixed(5)}"><ele>${ele}</ele></trkpt>`);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Peykrun">
  <trk>
    <name>Aladaglar Sky Trail 45K (Sample)</name>
    <trkseg>
${pts.join("\n")}
    </trkseg>
  </trk>
</gpx>`;
}
