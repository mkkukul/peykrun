import { DAY_LABELS, DISTANCE_LABELS } from "./i18n";
import { Lang, TrainingPlan, TrainingWeek } from "./types";

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function downloadWeeklySocialPng(
  plan: TrainingPlan,
  week: TrainingWeek,
  lang: Lang,
  format: "story" | "post" = "story"
): Promise<void> {
  const width = 1080;
  const height = format === "story" ? 1920 : 1080;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Deep Navy Athletic Background Gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#0A2463");
  bgGrad.addColorStop(0.55, "#0F3185");
  bgGrad.addColorStop(1, "#071842");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Decorative energetic orange radial accents
  const orb1 = ctx.createRadialGradient(920, 180, 20, 920, 180, 380);
  orb1.addColorStop(0, "rgba(255, 107, 0, 0.35)");
  orb1.addColorStop(1, "rgba(255, 107, 0, 0)");
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, width, height);

  // Top Header + Logo
  const padX = 72;
  const topY = format === "story" ? 96 : 56;

  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise<void>((resolve) => {
      img.onload = () => resolve();
      img.onerror = () => resolve();
      img.src = "/logo.png";
    });
    if (img.naturalWidth > 0) {
      drawRoundedRect(ctx, padX, topY, 92, 92, 20);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.drawImage(img, padX + 6, topY + 6, 80, 80);
    }
  } catch {
    // fallback without logo image
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 54px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Peyk", padX + 116, topY + 56);
  const peykW = ctx.measureText("Peyk").width;
  ctx.fillStyle = "#FF6B00";
  ctx.fillText("run", padX + 116 + peykW, topY + 56);

  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.font = "600 24px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    `${DISTANCE_LABELS[plan.profile.distance][lang]} • ${plan.profile.targetDistanceKm} km`,
    padX + 116,
    topY + 90
  );

  // Week Badge & Big KPI Row
  const kpiY = topY + (format === "story" ? 150 : 120);
  ctx.fillStyle = "#FF6B00";
  ctx.font = "800 32px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    `${lang === "tr" ? "HAFTA" : "WEEK"} ${week.weekNumber} / ${plan.profile.weeks} — ${week.phaseLabel[lang].toUpperCase()}`,
    padX,
    kpiY
  );

  const boxY = kpiY + 32;
  const boxH = format === "story" ? 170 : 136;
  const boxW = (width - padX * 2 - 40) / 3;

  const kpis = [
    {
      label: lang === "tr" ? "HAFTALIK HACİM" : "WEEKLY VOLUME",
      val: `${week.totalKm} km`,
    },
    {
      label: lang === "tr" ? "HEDEF D+ İRTİFA" : "TARGET D+ GAIN",
      val: `+${week.targetElevationGainM}m`,
    },
    {
      label: lang === "tr" ? "TAHMİNİ BİTİŞ" : "EST. FINISH",
      val: plan.paces.estimatedFinishFormatted,
    },
  ];

  kpis.forEach((k, idx) => {
    const bx = padX + idx * (boxW + 20);
    drawRoundedRect(ctx, bx, boxY, boxW, boxH, 24);
    ctx.fillStyle = "rgba(255,255,255,0.11)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "rgba(191,219,254,0.9)";
    ctx.font = "700 20px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(k.label, bx + 24, boxY + 46);

    ctx.fillStyle = idx === 1 ? "#FF6B00" : "#FFFFFF";
    ctx.font = `800 ${format === "story" ? 48 : 40}px 'Segoe UI', system-ui, sans-serif`;
    ctx.fillText(k.val, bx + 24, boxY + (format === "story" ? 120 : 102));
  });

  // 7-Day Workout List Card
  const listY = boxY + boxH + (format === "story" ? 46 : 28);
  const rowH = format === "story" ? 142 : 76;
  const listH = rowH * 7 + 44;

  drawRoundedRect(ctx, padX, listY, width - padX * 2, listH, 28);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();

  week.days.forEach((d, idx) => {
    const ry = listY + 26 + idx * rowH;
    if (idx > 0) {
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padX + 28, ry - 4);
      ctx.lineTo(width - padX - 28, ry - 4);
      ctx.stroke();
    }

    // Day pill
    drawRoundedRect(ctx, padX + 28, ry + 14, 118, format === "story" ? 56 : 44, 14);
    ctx.fillStyle = d.type === "long" ? "#0A2463" : d.type === "hill" || d.type === "tempo" || d.type === "interval" ? "#FF6B00" : "#F1F5F9";
    ctx.fill();

    ctx.fillStyle = d.type === "long" || d.type === "hill" || d.type === "tempo" || d.type === "interval" ? "#FFFFFF" : "#0A2463";
    ctx.font = `800 ${format === "story" ? 26 : 22}px 'Segoe UI', system-ui, sans-serif`;
    ctx.fillText(
      DAY_LABELS[d.day][lang === "tr" ? "shortTr" : "shortEn"].toUpperCase(),
      padX + 54,
      ry + (format === "story" ? 51 : 43)
    );

    // Title
    ctx.fillStyle = "#0A2463";
    ctx.font = `800 ${format === "story" ? 30 : 23}px 'Segoe UI', system-ui, sans-serif`;
    const titleStr = d.title[lang].length > 34 ? `${d.title[lang].slice(0, 33)}…` : d.title[lang];
    ctx.fillText(titleStr, padX + 168, ry + (format === "story" ? 48 : 42));

    if (format === "story") {
      ctx.fillStyle = "#64748B";
      ctx.font = "600 22px 'Segoe UI', system-ui, sans-serif";
      const sub = d.paceRange !== "—" ? `${d.paceRange} ${lang === "tr" ? "dk/km" : "min/km"}` : d.detail[lang].slice(0, 44);
      ctx.fillText(sub, padX + 168, ry + 86);
    }

    // Right km / D+
    ctx.textAlign = "right";
    ctx.fillStyle = "#FF6B00";
    ctx.font = `800 ${format === "story" ? 34 : 25}px 'Segoe UI', system-ui, sans-serif`;
    ctx.fillText(
      d.km > 0 ? `${d.km} km` : "—",
      width - padX - 28,
      ry + (format === "story" ? 48 : 42)
    );
    if (format === "story" && d.elevationGainM && d.elevationGainM > 0) {
      ctx.fillStyle = "#0A2463";
      ctx.font = "700 22px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`+${d.elevationGainM}m D+`, width - padX - 28, ry + 84);
    }
    ctx.textAlign = "left";
  });

  // Footer Branding
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = "700 26px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("peykrun.com", padX, height - 52);
  ctx.textAlign = "right";
  ctx.fillStyle = "#FF6B00";
  ctx.fillText(
    `${lang === "tr" ? "Peykrun Antrenman Motoru" : "Peykrun Training Engine"}`,
    width - padX,
    height - 52
  );
  ctx.textAlign = "left";

  const dataUrl = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = `peykrun-w${week.weekNumber}-${format}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
