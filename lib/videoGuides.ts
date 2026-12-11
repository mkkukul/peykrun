import { BilingualText, WorkoutType } from "./types";

export interface SessionVideoGuide {
  youtubeId: string;
  title: BilingualText;
  topic: BilingualText;
  url: string;
  embedUrl: string;
}

const VIDEOS = {
  endurance: {
    youtubeId: "k8qWuBzccHw",
    title: {
      tr: "Uzun Koşu, Dayanıklılık & Ultra Stratejisi",
      en: "Long Run, Endurance & Ultra Strategy",
    },
    topic: { tr: "Dayanıklılık & Ekonomi", en: "Endurance & Economy" },
  },
  speedTempo: {
    youtubeId: "lbCZMrakm2Q",
    title: {
      tr: "Tempo, Eşik & İnterval Antrenman Rehberi",
      en: "Tempo, Threshold & Interval Guide",
    },
    topic: { tr: "Hız & Tempo", en: "Speed & Tempo" },
  },
  hillsTrail: {
    youtubeId: "O0L5SjOjKKU",
    title: {
      tr: "Yokuş Çıkış, Teknik İniş & Patika Tekniği",
      en: "Uphill Climb, Tech Descent & Trail Form",
    },
    topic: { tr: "Yokuş & Patika", en: "Hills & Trail" },
  },
  recoveryDrills: {
    youtubeId: "m8WFz0Qa0yc",
    title: {
      tr: "Nefes, Denge, Kuvvet & Toparlanma Drilleri",
      en: "Breathing, Balance, Strength & Recovery",
    },
    topic: { tr: "Toparlanma & Driller", en: "Recovery & Drills" },
  },
} as const;

export function getVideoForWorkoutType(type: WorkoutType): SessionVideoGuide {
  let picked: (typeof VIDEOS)[keyof typeof VIDEOS] = VIDEOS.endurance;
  if (type === "tempo" || type === "interval" || type === "fartlek") {
    picked = VIDEOS.speedTempo;
  } else if (type === "hill" || type === "walkJog") {
    picked = VIDEOS.hillsTrail;
  } else if (type === "rest" || type === "cross") {
    picked = VIDEOS.recoveryDrills;
  }
  return {
    youtubeId: picked.youtubeId,
    title: picked.title,
    topic: picked.topic,
    url: `https://www.youtube.com/watch?v=${picked.youtubeId}`,
    embedUrl: `https://www.youtube.com/embed/${picked.youtubeId}?rel=0`,
  };
}
