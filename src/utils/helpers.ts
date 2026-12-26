import { Spot } from '../types';

// İki GPS koordinatı arasındaki mesafeyi metre cinsinden hesaplar
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistance(meters: number | null): string {
  if (meters === null) return 'Konum yok';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

// Canlı nabız verisinin tazeliğine göre renk ve etiket döndürür
export function getFreshnessInfo(isoDate: string): {
  label: string;
  color: string;
  bg: string;
} {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const diffMin = Math.max(0, Math.floor(diffMs / 60000));

  if (diffMin < 2) {
    return { label: 'Az önce güncellendi', color: '#059669', bg: '#D1FAE5' };
  }
  if (diffMin < 60) {
    return { label: `${diffMin} dk önce`, color: '#059669', bg: '#D1FAE5' };
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 6) {
    return { label: `${diffHours} sa önce`, color: '#D97706', bg: '#FEF3C7' };
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 1) {
    return { label: `${diffHours} sa önce`, color: '#64748B', bg: '#F1F5F9' };
  }
  return { label: `${diffDays} gün önce`, color: '#64748B', bg: '#F1F5F9' };
}

// 0 - 100 arası otomatik Ders Verimi Skoru hesaplar
export function calculateProductivityScore(spot: Spot): number {
  const outletMap = { 'Her Masada': 35, 'Duvar Kenarı': 20, Yok: 5 };
  const wifiMap = { Hızlı: 25, 'İdare Eder': 15, Çekmiyor: 5 };
  const noiseMap = { Fısıltı: 20, Normal: 15, 'Kafe Uğultusu': 8 };
  const occupancyMap = { Boş: 20, Orta: 14, Kalabalık: 6, 'Yer Yok': 0 };

  return (
    (outletMap[spot.outlet_status] ?? 10) +
    (wifiMap[spot.wifi_quality] ?? 10) +
    (noiseMap[spot.noise_level] ?? 10) +
    (occupancyMap[spot.occupancy] ?? 10)
  );
}

// Profil ekranı için kullanıcı rütbesi
export function getUserRank(
  totalMinutes: number,
  spotCount: number,
  logCount: number
): { title: string; nextGoal: string; score: number } {
  const score = totalMinutes + spotCount * 30 + logCount * 15;

  if (score >= 250) {
    return { title: 'Kampüs Efsanesi', nextGoal: 'Zirvedesin!', score };
  }
  if (score >= 120) {
    return {
      title: 'Kütüphane Bekçisi',
      nextGoal: `Kampüs Efsanesi için ${250 - score} puan kaldı`,
      score,
    };
  }
  if (score >= 40) {
    return {
      title: 'Priz Avcısı',
      nextGoal: `Kütüphane Bekçisi için ${120 - score} puan kaldı`,
      score,
    };
  }
  return {
    title: 'Çaylak Kâşif',
    nextGoal: `Priz Avcısı için ${40 - score} puan kaldı`,
    score,
  };
}