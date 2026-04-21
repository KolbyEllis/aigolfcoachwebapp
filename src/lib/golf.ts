import { ClubProfile } from "@/lib/clubs";

export type ShotMetrics = {
  carryDistance: number;
  ballSpeed: number;
  clubSpeed: number;
  launchAngle: number;
  spinRate: number;
  sideSpin: number;
  smashFactor: number;
  attackAngle: number;
  clubPath: number;
  faceAngle: number;
};

export type AnalysisResult = {
  score: number;
  summary: string;
  missPattern: string;
  strengths: string[];
  improvements: string[];
  drills: string[];
  productRecommendations: ProductRecommendation[];
};

export type ProductRecommendation = {
  brand: string;
  product: string;
  reason: string;
  category: string;
};

export type SessionEntry = {
  id: string;
  createdAt: string;
  clubId?: string;
  shotType: string;
  shaftProfile?: string;
  metrics: ShotMetrics;
  analysis: AnalysisResult;
};

type Target = {
  min: number;
  max: number;
  weight: number;
  betterHigh?: boolean;
};

const TARGETS: Record<keyof ShotMetrics, Target> = {
  carryDistance: { min: 215, max: 285, weight: 14, betterHigh: true },
  ballSpeed: { min: 130, max: 170, weight: 12, betterHigh: true },
  clubSpeed: { min: 88, max: 115, weight: 10, betterHigh: true },
  launchAngle: { min: 11, max: 16, weight: 10 },
  spinRate: { min: 2100, max: 3200, weight: 10 },
  sideSpin: { min: -300, max: 300, weight: 8 },
  smashFactor: { min: 1.42, max: 1.52, weight: 12, betterHigh: true },
  attackAngle: { min: 1, max: 5, weight: 8 },
  clubPath: { min: -2, max: 2, weight: 8 },
  faceAngle: { min: -1.5, max: 1.5, weight: 8 },
};

function scoreMetric(value: number, target: Target): number {
  if (value >= target.min && value <= target.max) {
    return target.weight;
  }

  const lowerDistance = Math.max(target.min - value, 0);
  const upperDistance = Math.max(value - target.max, 0);
  const distance = lowerDistance + upperDistance;
  const range = target.max - target.min || 1;
  const penalty = Math.min(1, distance / (range * 1.5));
  return Math.max(0, target.weight * (1 - penalty));
}

function detectMissPattern(metrics: ShotMetrics): string {
  const face = metrics.faceAngle;
  const path = metrics.clubPath;
  const faceToPath = face - path;

  if (faceToPath > 3 && face > 1) return "Push Slice tendency";
  if (faceToPath < -3 && face < -1) return "Pull Hook tendency";
  if (face > 2 && Math.abs(path) < 2.5) return "Push tendency";
  if (face < -2 && Math.abs(path) < 2.5) return "Pull tendency";
  if (Math.abs(face) <= 1.5 && Math.abs(path) <= 2) return "Mostly straight with manageable curvature";
  return "Two-way miss risk due to face/path variability";
}

function recommendationsForMetrics(metrics: ShotMetrics): ProductRecommendation[] {
  const recs: ProductRecommendation[] = [];

  if (metrics.spinRate > 3300) {
    recs.push({
      brand: "Titleist",
      product: "Pro V1x Left Dash",
      reason: "Lower spin profile can reduce ballooning and recover carry distance.",
      category: "Golf Ball",
    });
  }
  if (metrics.smashFactor < 1.43) {
    recs.push({
      brand: "FootJoy",
      product: "StaSof Glove",
      reason: "More grip stability can improve strike consistency and centered contact.",
      category: "Glove",
    });
  }
  if (Math.abs(metrics.clubPath) > 3) {
    recs.push({
      brand: "Tour Aim",
      product: "2.0 Alignment Sticks",
      reason: "Helps train neutral delivery and narrow path variance.",
      category: "Training Aid",
    });
  }
  if (Math.abs(metrics.faceAngle) > 2) {
    recs.push({
      brand: "Eyeline Golf",
      product: "Speed Trap 2.0",
      reason: "Provides immediate face/path feedback to tighten clubface control.",
      category: "Training Aid",
    });
  }
  if (metrics.clubSpeed < 90) {
    recs.push({
      brand: "The Stack System",
      product: "Speed Training Bundle",
      reason: "Structured speed protocol can improve club speed over 8-12 weeks.",
      category: "Speed Training",
    });
  }
  if (metrics.attackAngle < 0) {
    recs.push({
      brand: "Tee Claw",
      product: "Driver Tee Height Marker",
      reason: "Promotes better setup and upward strike for driver optimization.",
      category: "Setup Aid",
    });
  }

  if (recs.length === 0) {
    recs.push({
      brand: "SuperSpeed",
      product: "Warmup Club",
      reason: "No urgent equipment issue detected; use for consistent pre-round speed prep.",
      category: "Maintenance",
    });
  }
  return recs;
}

function getShaftGuidance(club: ClubProfile | undefined, metrics: ShotMetrics): string[] {
  if (!club) return [];
  const notes: string[] = [];
  const shaft = club.shaft.toLowerCase();

  if (shaft.includes("low spin") && metrics.spinRate > 3400) {
    notes.push("Your current low-spin shaft is still producing high spin. Re-check strike location and dynamic loft at impact.");
  }
  if (shaft.includes("stiff") && metrics.clubSpeed < 88) {
    notes.push("Speed is on the lower side for this stiff profile; test a softer flex to improve launch and carry consistency.");
  }
  if (shaft.includes("r flex") && metrics.ballSpeed < 120 && metrics.clubSpeed > 90) {
    notes.push("Current regular-flex profile may be too soft at your speed window; consider a firmer hybrid shaft test.");
  }
  if (shaft.includes("low kick") && metrics.launchAngle < 10) {
    notes.push("Low-kick shaft should help launch. If launch stays low, check ball position and tee/lie setup first.");
  }

  return notes;
}

export function buildAnalysis(
  shotType: string,
  metrics: ShotMetrics,
  history: SessionEntry[],
  club?: ClubProfile,
): AnalysisResult {
  const baseScore = (Object.keys(TARGETS) as (keyof ShotMetrics)[]).reduce((sum, key) => {
    return sum + scoreMetric(metrics[key], TARGETS[key]);
  }, 0);
  const score = Math.round(baseScore);

  const strengths: string[] = [];
  const improvements: string[] = [];
  const drills: string[] = [];

  if (metrics.smashFactor >= 1.46) strengths.push("Strong strike efficiency with quality face contact.");
  if (metrics.launchAngle >= 11 && metrics.launchAngle <= 15) strengths.push("Launch window is in a playable range.");
  if (Math.abs(metrics.clubPath) <= 2 && Math.abs(metrics.faceAngle) <= 1.5) {
    strengths.push("Face-to-path control is solid and should tighten dispersion.");
  }

  if (metrics.smashFactor < 1.43) {
    improvements.push("Smash factor is low, indicating off-center impact and energy loss.");
    drills.push("Hit 20 balls with impact spray, keeping at least 70% within center quarter.");
  }
  if (metrics.spinRate > 3300) {
    improvements.push("Spin rate is high, likely costing carry and total distance.");
    drills.push("Practice high-tee, ball-forward setup and sweep through the ball.");
  }
  if (Math.abs(metrics.faceAngle) > 2) {
    improvements.push("Face angle variability is likely causing directional misses.");
    drills.push("Use a tee gate 10 feet ahead and start 8/10 drives through center.");
  }
  if (Math.abs(metrics.clubPath) > 3) {
    improvements.push("Club path is outside neutral and can create curve inconsistency.");
    drills.push("Run alignment-stick path drills: 3 sets of 10 with neutral path target.");
  }
  const shaftGuidance = getShaftGuidance(club, metrics);
  improvements.push(...shaftGuidance);

  const recent = history.slice(-5);
  const hasHistory = recent.length > 0;
  const avgScore =
    hasHistory ? recent.reduce((sum, item) => sum + item.analysis.score, 0) / recent.length : score;
  const trend = score >= avgScore ? "improving" : "below your recent average";
  const missPattern = detectMissPattern(metrics);

  const shaftText = club ? ` Shaft profile considered: ${club.shaft}.` : "";
  const summary = `For this ${shotType.toLowerCase()} shot, your performance score is ${score}/100 and is ${trend}. Current miss pattern points to: ${missPattern}. Focus first on strike quality and face control to tighten dispersion while preserving speed.${shaftText}`;

  return {
    score,
    summary,
    missPattern,
    strengths: strengths.length ? strengths : ["Baseline consistency is building; keep collecting dated sessions."],
    improvements: improvements.length ? improvements : ["No major red flags. Focus on repeatability and shot shaping windows."],
    drills: drills.length ? drills : ["Run 10-shot combines with one swing thought and track dispersion pattern."],
    productRecommendations: recommendationsForMetrics(metrics),
  };
}
