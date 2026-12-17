export type CameraStatus = 'online' | 'offline' | 'maintenance' | 'alert';

export type CameraMarkerStatus = 'online' | 'offline' | 'alert' | 'maintenance';

export type ZoneId =
  | 'Zone 01'
  | 'Zone 02'
  | 'Zone 03'
  | 'Zone 04'
  | 'Zone 05'
  | 'Zone 06'
  | 'Zone 07'
  | 'Zone 08'
  | 'Zone 09'
  | 'Zone 10'
  | 'Zone A'
  | 'Zone B'
  | 'Zone C'
  | 'Zone D'
  | string;

export interface BoundingBox {
  x: number;      // 0-1 normalized coordinates (0 to 1)
  y: number;
  width: number;
  height: number;
}

export interface DetectedAnimalObject {
  id: string;
  species: string;
  scientificName?: string;
  commonName?: string;
  label: string;
  confidence: number;
  boundingBox: BoundingBox;
}

export interface Detection {
  id: string;
  image: string;
  species: string;
  scientificName?: string;
  commonName?: string;
  confidence: number;
  timestamp: string;
  cameraId: string;
  zone: ZoneId;
  zoneName?: string;
  location: {
    lat: number;
    lng: number;
    description: string;
  };
  count: number;
  behaviour?: 'Walking' | 'Foraging' | 'Resting' | 'Running' | 'Sitting' | 'Standing' | 'Swimming' | 'Perched' | 'Basking' | 'Surfacing' | string;
  boundingBox?: BoundingBox;
  detectedObjects?: DetectedAnimalObject[];
  isMultiSpecies?: boolean;
  isVerified?: boolean;
  isRare?: boolean;
  rarity?: string;
}

export interface Camera {
  id: string;
  name: string;
  zone: ZoneId;
  zoneName: string;
  status: CameraStatus;
  hasAlert?: boolean;
  alertDetails?: {
    title: string;
    severity: 'high' | 'medium' | 'low';
    timestamp: string;
  };
  lastCaptureTime: string;
  lastDetection?: {
    species: string;
    scientificName?: string;
    commonName?: string;
    timestamp: string;
    confidence: number;
    count?: number;
    behaviour?: string;
    rarity?: string;
    boundingBox?: BoundingBox;
    detectedObjects?: DetectedAnimalObject[];
    isMultiSpecies?: boolean;
  };
  location: {
    lat: number;
    lng: number;
    name: string;
  };
  model: string;
  batteryPercentage: number;
  storageUsedGb: number;
  storageTotalGb: number;
  signalStrength: 'Strong' | 'Moderate' | 'Weak' | 'None';
  uptimePercentage: number;
  thumbnailUrl: string;
}

export interface SpeciesRecord {
  id: string;
  name: string;
  scientificName: string;
  category: 'Mammal' | 'Bird' | 'Reptile' | 'Insect' | 'Mollusk' | string;
  totalDetections: number;
  estimatedUnique: number;
  percentage: number;
  rarity: 'Common' | 'Vulnerable' | 'Endangered' | 'Rare' | 'Near Threatened' | 'Protected' | string;
  lastSightingTime: string;
  lastCameraId: string;
  zonePresence: Record<string, number>;
  needsVerification?: boolean;
}

export interface ZoneSummary {
  id: ZoneId;
  name: string;
  habitatDescription: string;
  totalCameras: number;
  onlineCameras: number;
  offlineCameras: number;
  maintenanceCameras: number;
  uptimePercentage: number;
  totalDetections: number;
  estimatedUniqueAnimals: number;
  speciesObserved: number;
  rareSpeciesCount: number;
  mostCommonSpecies: string;
  mostCommonPercentage: number;
  recentIssues: Array<{
    cameraId: string;
    issue: string;
    date: string;
  }>;
}

export interface AlertItem {
  id: string;
  title: string;
  type: 'wildlife' | 'camera_outage' | 'anomaly' | 'rare_species';
  severity: 'high' | 'medium' | 'low';
  timestamp: string;
  zone: ZoneId;
  cameraId?: string;
  description: string;
  evidence?: string;
  status: 'pending' | 'acknowledged' | 'resolved';
}

export interface TelemetryResource {
  storageUsedGb: number;
  storageTotalGb: number;
  batteryOverallPct: number;
  activeCamerasCount: number;
  totalCamerasCount: number;
}

export interface VideoTemporalTrack {
  id: string;
  trackId: string;
  species: string;
  scientificName?: string;
  label: string;
  confidence: number;
  startTime: number; // in seconds
  endTime: number;   // in seconds
  startBox: BoundingBox;
  endBox: BoundingBox;
  behaviour?: string;
  colorTheme?: 'emerald' | 'amber' | 'cyan' | 'purple' | 'rose';
}

