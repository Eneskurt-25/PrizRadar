export type CategoryType = 'Kütüphane' | 'Kafe' | 'Fakülte' | 'Yurt';
export type OccupancyType = 'Boş' | 'Orta' | 'Kalabalık' | 'Yer Yok';
export type OutletType = 'Her Masada' | 'Duvar Kenarı' | 'Yok';
export type NoiseType = 'Fısıltı' | 'Normal' | 'Kafe Uğultusu';
export type WifiType = 'Hızlı' | 'İdare Eder' | 'Çekmiyor';
export type StudyMode = 'Tümü' | 'Kodlama' | 'Sınav' | 'Grup' | 'Gece';

export interface Spot {
  id: string;
  user_id: string;
  creator_name: string;
  name: string;
  category: CategoryType;
  description: string | null;
  address_note: string | null;
  image_url: string | null;
  latitude: number | null;
  longitude: number | null;
  occupancy: OccupancyType;
  outlet_status: OutletType;
  noise_level: NoiseType;
  wifi_quality: WifiType;
  is_open_late: boolean;
  active_studiers: number;
  last_status_at: string;
  created_at: string;
}

export interface SpotLog {
  id: string;
  spot_id: string;
  user_id: string;
  user_name: string;
  occupancy: OccupancyType;
  outlet_status: OutletType;
  noise_level: NoiseType;
  wifi_quality: WifiType;
  note: string | null;
  created_at: string;
}

export interface StudySession {
  id: string;
  spot_id: string;
  spot_name: string;
  user_id: string;
  duration_minutes: number;
  created_at: string;
}