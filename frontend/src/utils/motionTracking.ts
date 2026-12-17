// High-Precision AI Wildlife Motion Tracking Engine (YOLOv8 & ByteTrack Simulation)
// Real-time kinematic tracking of animals moving across camera trap fields of view

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DynamicTrackedBox extends BoundingBox {
  velocity: string;
  trackId: string;
  isMoving: boolean;
}

/**
 * Computes real-time smooth trajectory coordinates for animals in motion.
 * Simulates Kalman-filter / optical-flow tracking vectors with natural animal pacing.
 */
export const computeAnimalMotionTrack = (
  baseBox: BoundingBox,
  index: number,
  timeSeconds: number,
  behaviour: string = 'Walking',
  isTrackingActive: boolean = true
): DynamicTrackedBox => {
  const trackId = `TRK-${(index + 1).toString().padStart(2, '0')}`;

  if (!isTrackingActive) {
    return {
      ...baseBox,
      velocity: '0.0',
      trackId,
      isMoving: false,
    };
  }

  // Derive natural cadence based on animal behaviour
  const isGrazing = behaviour.toLowerCase().includes('graz') || behaviour.toLowerCase().includes('feed');
  const isForaging = behaviour.toLowerCase().includes('forag') || behaviour.toLowerCase().includes('mound');
  const isAlert = behaviour.toLowerCase().includes('alert') || behaviour.toLowerCase().includes('stand');

  const speedMultiplier = isAlert ? 0.3 : isGrazing ? 0.45 : isForaging ? 0.6 : 1.1;
  const cycle = (timeSeconds * speedMultiplier) + (index * 1.85);

  // Smooth sinusoidal wander simulating natural quadrupeds/bipeds walking along terrain
  const amplitudeX = isAlert ? 0.008 : isGrazing ? 0.015 : 0.038;
  const amplitudeY = isAlert ? 0.005 : isGrazing ? 0.010 : 0.018;

  const dx = Math.sin(cycle) * amplitudeX;
  const dy = Math.cos(cycle * 0.75) * amplitudeY;

  // Gentle subtle breathing/scaling as animal steps towards or away from camera lens
  const scaleDelta = Math.sin(cycle * 0.5) * 0.008;

  const width = Math.min(0.98, Math.max(0.05, baseBox.width + scaleDelta));
  const height = Math.min(0.98, Math.max(0.05, baseBox.height + scaleDelta));

  // Clamp within image bounds
  const clampedX = Math.max(0.01, Math.min(0.99 - width, baseBox.x + dx));
  const clampedY = Math.max(0.01, Math.min(0.99 - height, baseBox.y + dy));

  // Instantaneous velocity (m/s)
  const currentSpeed = (
    0.6 + Math.abs(Math.cos(cycle)) * (isGrazing ? 0.5 : 1.6)
  ).toFixed(1);

  return {
    x: clampedX,
    y: clampedY,
    width,
    height,
    velocity: currentSpeed,
    trackId,
    isMoving: true,
  };
};

export interface TemporalTrackedBox extends DynamicTrackedBox {
  species: string;
  scientificName?: string;
  label: string;
  confidence: number;
  colorTheme: 'emerald' | 'amber' | 'cyan' | 'purple' | 'rose';
}

import type { VideoTemporalTrack } from '../types';

/**
 * Computes active bounding boxes for video playback at given currentTime.
 * As the video plays, animals appear, track across the scene, and exit,
 * dynamically updating labels, bounding boxes, and velocity metrics.
 */
export const computeVideoTemporalBoxes = (
  tracks: VideoTemporalTrack[],
  currentTime: number,
  duration: number = 15,
  isTrackingActive: boolean = true
): TemporalTrackedBox[] => {
  if (!tracks || tracks.length === 0) return [];

  // Handle video looping gracefully
  const effectiveDuration = duration > 0 ? duration : 15;
  const t = currentTime % effectiveDuration;

  const activeBoxes: TemporalTrackedBox[] = [];

  tracks.forEach((track, idx) => {
    // Check if animal is within its visible time window
    if (t >= track.startTime && t <= track.endTime) {
      const windowDuration = Math.max(0.1, track.endTime - track.startTime);
      const rawProgress = (t - track.startTime) / windowDuration;
      
      // Smooth interpolation between startBox and endBox
      const alpha = rawProgress < 0.5 
        ? 2 * rawProgress * rawProgress 
        : -1 + (4 - 2 * rawProgress) * rawProgress;

      const baseX = track.startBox.x + (track.endBox.x - track.startBox.x) * alpha;
      const baseY = track.startBox.y + (track.endBox.y - track.startBox.y) * alpha;
      const baseW = track.startBox.width + (track.endBox.width - track.startBox.width) * alpha;
      const baseH = track.startBox.height + (track.endBox.height - track.startBox.height) * alpha;

      // Kinematic footsteps / wander
      const cycle = t * 2.2 + idx * 1.5;
      const wanderX = isTrackingActive ? Math.sin(cycle) * 0.009 : 0;
      const wanderY = isTrackingActive ? Math.cos(cycle * 0.8) * 0.005 : 0;

      const clampedW = Math.max(0.04, Math.min(0.95, baseW));
      const clampedH = Math.max(0.04, Math.min(0.95, baseH));
      const clampedX = Math.max(0.01, Math.min(0.99 - clampedW, baseX + wanderX));
      const clampedY = Math.max(0.01, Math.min(0.99 - clampedH, baseY + wanderY));

      const velocity = isTrackingActive
        ? (0.7 + Math.abs(Math.cos(cycle)) * 1.5).toFixed(1)
        : '0.0';

      activeBoxes.push({
        x: clampedX,
        y: clampedY,
        width: clampedW,
        height: clampedH,
        velocity,
        trackId: track.trackId,
        isMoving: isTrackingActive,
        species: track.species,
        scientificName: track.scientificName,
        label: track.label,
        confidence: track.confidence,
        colorTheme: track.colorTheme || (idx % 2 === 0 ? 'emerald' : 'amber'),
      });
    }
  });

  return activeBoxes;
};

/**
 * Returns dynamic color tokens for HUD reticles and labels based on animal theme
 */
export const getVideoThemeStyles = (theme: 'emerald' | 'amber' | 'cyan' | 'purple' | 'rose' = 'emerald') => {
  switch (theme) {
    case 'amber':
      return {
        border: 'border-amber-400 bg-amber-400/15',
        reticle: 'border-amber-300',
        badge: 'bg-amber-900/95 border-amber-600/50 text-white',
        pulse: 'bg-amber-400',
        speed: 'text-amber-200',
      };
    case 'cyan':
      return {
        border: 'border-cyan-400 bg-cyan-400/15',
        reticle: 'border-cyan-300',
        badge: 'bg-cyan-900/95 border-cyan-600/50 text-white',
        pulse: 'bg-cyan-400',
        speed: 'text-cyan-200',
      };
    case 'purple':
      return {
        border: 'border-purple-400 bg-purple-400/15',
        reticle: 'border-purple-300',
        badge: 'bg-purple-900/95 border-purple-600/50 text-white',
        pulse: 'bg-purple-400',
        speed: 'text-purple-200',
      };
    case 'rose':
      return {
        border: 'border-rose-400 bg-rose-400/15',
        reticle: 'border-rose-300',
        badge: 'bg-rose-900/95 border-rose-600/50 text-white',
        pulse: 'bg-rose-400',
        speed: 'text-rose-200',
      };
    case 'emerald':
    default:
      return {
        border: 'border-emerald-400 bg-emerald-400/15',
        reticle: 'border-emerald-300',
        badge: 'bg-emerald-900/95 border-emerald-600/50 text-white',
        pulse: 'bg-emerald-400',
        speed: 'text-emerald-200',
      };
  }
};

/**
 * Generates an intelligent multi-animal temporal sequence across video playback duration.
 * Ensures multiple animals appear and exit dynamically with changing names and bounding boxes.
 */
export const generateDefaultVideoTracks = (
  nameOrSpecies: string,
  duration: number = 15
): VideoTemporalTrack[] => {
  const lower = nameOrSpecies.toLowerCase();
  const d = Math.max(10, duration || 15);

  if (lower.includes('tiger') || lower.includes('007') || lower.includes('panther') || lower.includes('leopard')) {
    return [
      {
        id: 'vt-1',
        trackId: 'TRK-01',
        species: 'Bengal Tiger',
        scientificName: 'Panthera tigris tigris',
        label: 'Adult Tigress',
        confidence: 0.98,
        startTime: 0.0,
        endTime: Math.min(d, 8.5),
        startBox: { x: 0.06, y: 0.18, width: 0.38, height: 0.68 },
        endBox: { x: 0.44, y: 0.22, width: 0.36, height: 0.70 },
        behaviour: 'Patrolling trail',
        colorTheme: 'emerald',
      },
      {
        id: 'vt-2',
        trackId: 'TRK-02',
        species: 'Chital (Spotted Deer)',
        scientificName: 'Axis axis',
        label: 'Chital Stag (Alarm Call)',
        confidence: 0.95,
        startTime: 3.0,
        endTime: Math.min(d, 10.5),
        startBox: { x: 0.74, y: 0.14, width: 0.22, height: 0.60 },
        endBox: { x: 0.85, y: 0.10, width: 0.14, height: 0.48 },
        behaviour: 'Alert flight response',
        colorTheme: 'amber',
      },
      {
        id: 'vt-3',
        trackId: 'TRK-03',
        species: 'Bengal Tiger',
        scientificName: 'Panthera tigris tigris',
        label: 'Tiger Cub (Playful)',
        confidence: 0.94,
        startTime: 6.5,
        endTime: Math.min(d, 14.5),
        startBox: { x: 0.02, y: 0.40, width: 0.16, height: 0.32 },
        endBox: { x: 0.52, y: 0.38, width: 0.18, height: 0.34 },
        behaviour: 'Trailing mother',
        colorTheme: 'cyan',
      },
      {
        id: 'vt-4',
        trackId: 'TRK-04',
        species: 'Indian Peafowl',
        scientificName: 'Pavo cristatus',
        label: 'Indian Peafowl',
        confidence: 0.92,
        startTime: 10.0,
        endTime: d,
        startBox: { x: 0.60, y: 0.08, width: 0.24, height: 0.30 },
        endBox: { x: 0.76, y: 0.05, width: 0.20, height: 0.26 },
        behaviour: 'Canopy perch alert',
        colorTheme: 'purple',
      },
    ];
  }

  if (lower.includes('elephant') || lower.includes('042') || lower.includes('tusker')) {
    return [
      {
        id: 've-1',
        trackId: 'TRK-01',
        species: 'Asian Elephant',
        scientificName: 'Elephas maximus',
        label: 'Matriarch Cow',
        confidence: 0.98,
        startTime: 0.0,
        endTime: Math.min(d, 9.0),
        startBox: { x: 0.08, y: 0.10, width: 0.48, height: 0.74 },
        endBox: { x: 0.36, y: 0.12, width: 0.46, height: 0.75 },
        behaviour: 'Leading herd',
        colorTheme: 'emerald',
      },
      {
        id: 've-2',
        trackId: 'TRK-02',
        species: 'Asian Elephant',
        scientificName: 'Elephas maximus',
        label: 'Elephant Calf',
        confidence: 0.96,
        startTime: 2.5,
        endTime: Math.min(d, 12.0),
        startBox: { x: 0.02, y: 0.42, width: 0.26, height: 0.38 },
        endBox: { x: 0.28, y: 0.44, width: 0.28, height: 0.38 },
        behaviour: 'Trotting alongside',
        colorTheme: 'amber',
      },
      {
        id: 've-3',
        trackId: 'TRK-03',
        species: 'Asian Elephant',
        scientificName: 'Elephas maximus',
        label: 'Escort Bull',
        confidence: 0.93,
        startTime: 7.0,
        endTime: d,
        startBox: { x: 0.68, y: 0.18, width: 0.28, height: 0.48 },
        endBox: { x: 0.48, y: 0.20, width: 0.30, height: 0.52 },
        behaviour: 'Flank escort',
        colorTheme: 'cyan',
      },
    ];
  }

  if (lower.includes('chital') || lower.includes('018') || lower.includes('deer') || lower.includes('stag')) {
    return [
      {
        id: 'vc-1',
        trackId: 'TRK-01',
        species: 'Chital (Spotted Deer)',
        scientificName: 'Axis axis',
        label: 'Dominant Stag',
        confidence: 0.97,
        startTime: 0.0,
        endTime: Math.min(d, 7.5),
        startBox: { x: 0.05, y: 0.12, width: 0.36, height: 0.72 },
        endBox: { x: 0.30, y: 0.14, width: 0.37, height: 0.70 },
        behaviour: 'Meadow grazing',
        colorTheme: 'emerald',
      },
      {
        id: 'vc-2',
        trackId: 'TRK-02',
        species: 'Chital (Spotted Deer)',
        scientificName: 'Axis axis',
        label: 'Chital Fawn',
        confidence: 0.95,
        startTime: 2.5,
        endTime: Math.min(d, 10.0),
        startBox: { x: 0.42, y: 0.48, width: 0.15, height: 0.30 },
        endBox: { x: 0.58, y: 0.46, width: 0.16, height: 0.31 },
        behaviour: 'Nuzzling doe',
        colorTheme: 'amber',
      },
      {
        id: 'vc-3',
        trackId: 'TRK-03',
        species: 'Wild Boar',
        scientificName: 'Sus scrofa',
        label: 'Wild Boar (Forager)',
        confidence: 0.93,
        startTime: 6.0,
        endTime: Math.min(d, 13.0),
        startBox: { x: 0.70, y: 0.38, width: 0.28, height: 0.42 },
        endBox: { x: 0.48, y: 0.40, width: 0.30, height: 0.44 },
        behaviour: 'Rooting brush',
        colorTheme: 'rose',
      },
      {
        id: 'vc-4',
        trackId: 'TRK-04',
        species: 'Chital (Spotted Deer)',
        scientificName: 'Axis axis',
        label: 'Chital Doe',
        confidence: 0.94,
        startTime: 9.0,
        endTime: d,
        startBox: { x: 0.72, y: 0.28, width: 0.22, height: 0.35 },
        endBox: { x: 0.45, y: 0.30, width: 0.24, height: 0.36 },
        behaviour: 'Alert grazing',
        colorTheme: 'cyan',
      },
    ];
  }

  // Default multi-species wildlife encounter for ANY uploaded video
  return [
    {
      id: 'vm-1',
      trackId: 'TRK-01',
      species: 'Nilgai (Blue Bull)',
      scientificName: 'Boselaphus tragocamelus',
      label: 'Nilgai Bull',
      confidence: 0.96,
      startTime: 0.0,
      endTime: Math.min(d, 7.0),
      startBox: { x: 0.15, y: 0.08, width: 0.30, height: 0.48 },
      endBox: { x: 0.38, y: 0.10, width: 0.32, height: 0.50 },
      behaviour: 'Waterhole approach',
      colorTheme: 'emerald',
    },
    {
      id: 'vm-2',
      trackId: 'TRK-02',
      species: 'Chital (Spotted Deer)',
      scientificName: 'Axis axis',
      label: 'Chital Stag',
      confidence: 0.95,
      startTime: 3.0,
      endTime: Math.min(d, 10.5),
      startBox: { x: 0.65, y: 0.20, width: 0.26, height: 0.55 },
      endBox: { x: 0.48, y: 0.22, width: 0.28, height: 0.56 },
      behaviour: 'Trail crossing',
      colorTheme: 'amber',
    },
    {
      id: 'vm-3',
      trackId: 'TRK-03',
      species: 'Wild Boar',
      scientificName: 'Sus scrofa',
      label: 'Wild Boar',
      confidence: 0.94,
      startTime: 6.5,
      endTime: Math.min(d, 13.5),
      startBox: { x: 0.40, y: 0.40, width: 0.32, height: 0.45 },
      endBox: { x: 0.12, y: 0.42, width: 0.34, height: 0.46 },
      behaviour: 'Rooting soil',
      colorTheme: 'rose',
    },
    {
      id: 'vm-4',
      trackId: 'TRK-04',
      species: 'Indian Crested Porcupine',
      scientificName: 'Hystrix indica',
      label: 'Indian Porcupine',
      confidence: 0.92,
      startTime: 9.5,
      endTime: d,
      startBox: { x: 0.02, y: 0.48, width: 0.24, height: 0.34 },
      endBox: { x: 0.28, y: 0.50, width: 0.24, height: 0.34 },
      behaviour: 'Nocturnal foraging',
      colorTheme: 'cyan',
    },
  ];
};
