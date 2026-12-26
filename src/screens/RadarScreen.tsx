import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Spot, StudyMode } from '../types';
import {
  calculateDistanceMeters,
  calculateProductivityScore,
  formatDistance,
  getFreshnessInfo,
} from '../utils/helpers';

interface RadarScreenProps {
  spots: Spot[];
  favoriteIds: string[];
  userCoords: { latitude: number; longitude: number } | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onRequestLocation: () => Promise<{ latitude: number; longitude: number } | null>;
  onSelectSpot: (spot: Spot) => void;
  onToggleFavorite: (spotId: string) => void;
  onSeedDemo: () => Promise<void>;
}

const MODES: { key: StudyMode; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'Tümü', label: 'Tümü', icon: 'apps' },
  { key: 'Kodlama', label: 'Kodlama', icon: 'code-slash' },
  { key: 'Sınav', label: 'Sınav Kampı', icon: 'book' },
  { key: 'Grup', label: 'Grup Projesi', icon: 'people' },
  { key: 'Gece', label: 'Gece Kuşu', icon: 'moon' },
];

export default function RadarScreen({
  spots,
  favoriteIds,
  userCoords,
  loading,
  onRefresh,
  onRequestLocation,
  onSelectSpot,
  onToggleFavorite,
  onSeedDemo,
}: RadarScreenProps) {
  const [search, setSearch] = useState('');
  const [selectedMode, setSelectedMode] = useState<StudyMode>('Tümü');
  const [emergencyLoading, setEmergencyLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [emergencyResult, setEmergencyResult] = useState<{
    spot: Spot;
    distance: number | null;
  } | null>(null);

  const getDistanceForSpot = (
    spot: Spot,
    coords: { latitude: number; longitude: number } | null
  ): number | null => {
    if (!coords || spot.latitude === null || spot.longitude === null) return null;
    return calculateDistanceMeters(
      coords.latitude,
      coords.longitude,
      spot.latitude,
      spot.longitude
    );
  };

  const filteredSpots = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = spots.filter((spot) => {
      if (q) {
        const hay = `${spot.name} ${spot.category} ${spot.address_note ?? ''} ${
          spot.description ?? ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (selectedMode === 'Kodlama') {
        return spot.outlet_status !== 'Yok' && spot.wifi_quality !== 'Çekmiyor';
      }
      if (selectedMode === 'Sınav') {
        return spot.noise_level === 'Fısıltı' && spot.outlet_status !== 'Yok';
      }
      if (selectedMode === 'Grup') {
        return spot.noise_level !== 'Fısıltı';
      }
      if (selectedMode === 'Gece') {
        return spot.is_open_late;
      }
      return true;
    });

    return list.sort((a, b) => {
      const distA = getDistanceForSpot(a, userCoords);
      const distB = getDistanceForSpot(b, userCoords);
      if (distA !== null && distB !== null) return distA - distB;
      if (distA !== null) return -1;
      if (distB !== null) return 1;
      return (
        new Date(b.last_status_at).getTime() - new Date(a.last_status_at).getTime()
      );
    });
  }, [spots, search, selectedMode, userCoords]);

  const handleEmergencyOutlet = async () => {
    if (spots.length === 0) {
      Alert.alert('Mekân Yok', 'Önce listeye en az bir çalışma alanı eklemelisin.');
      return;
    }

    setEmergencyLoading(true);
    try {
      const coords = userCoords ?? (await onRequestLocation());
      const candidates = spots.filter(
        (s) => s.outlet_status !== 'Yok' && s.occupancy !== 'Yer Yok'
      );

      if (candidates.length === 0) {
        Alert.alert(
          'Uygun Prizli Yer Bulunamadı',
          'Şu an prizli ve yer bulunan bir mekân kaydı yok. Yeni bir yer ekleyebilirsin!'
        );
        return;
      }

      const ranked = candidates
        .map((spot) => ({
          spot,
          distance: getDistanceForSpot(spot, coords),
          score: calculateProductivityScore(spot),
        }))
        .sort((a, b) => {
          if (a.distance !== null && b.distance !== null) {
            return a.distance - b.distance;
          }
          if (a.distance !== null) return -1;
          if (b.distance !== null) return 1;
          return b.score - a.score;
        });

      setEmergencyResult({
        spot: ranked[0].spot,
        distance: ranked[0].distance,
      });
    } finally {
      setEmergencyLoading(false);
    }
  };

  const openInMaps = (spot: Spot) => {
    if (spot.latitude === null || spot.longitude === null) {
      Alert.alert('Konum Eksik', 'Bu mekân için GPS koordinatı kaydedilmemiş.');
      return;
    }
    const url = `https://www.google.com/maps/search/?api=1&query=${spot.latitude},${spot.longitude}`;
    Linking.openURL(url);
  };

  const getOccupancyColor = (occ: Spot['occupancy']) => {
    if (occ === 'Boş') return { bg: '#D1FAE5', text: '#065F46' };
    if (occ === 'Orta') return { bg: '#FEF3C7', text: '#92400E' };
    if (occ === 'Kalabalık') return { bg: '#FFEDD5', text: '#9A3412' };
    return { bg: '#FEE2E2', text: '#991B1B' };
  };

  const renderSpotCard = ({ item }: { item: Spot }) => {
    const score = calculateProductivityScore(item);
    const freshness = getFreshnessInfo(item.last_status_at);
    const dist = getDistanceForSpot(item, userCoords);
    const isFav = favoriteIds.includes(item.id);
    const occColor = getOccupancyColor(item.occupancy);

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.9}
        onPress={() => onSelectSpot(item)}
      >
        <View style={styles.imageWrapper}>
          {item.image_url ? (
            <Image source={{ uri: item.image_url }} style={styles.cardImage} />
          ) : (
            <View style={styles.placeholderImage}>
              <Ionicons name="laptop-outline" size={36} color="#64748B" />
              <Text style={styles.placeholderText}>{item.category}</Text>
            </View>
          )}

          <View style={styles.scoreBadge}>
            <Ionicons name="sparkles" size={12} color="#0F172A" />
            <Text style={styles.scoreText}>Verim {score}</Text>
          </View>

          <TouchableOpacity
            style={styles.favBtn}
            onPress={() => onToggleFavorite(item.id)}
          >
            <Ionicons
              name={isFav ? 'heart' : 'heart-outline'}
              size={20}
              color={isFav ? '#EF4444' : '#FFFFFF'}
            />
          </TouchableOpacity>

          <View style={styles.categoryChip}>
            <Text style={styles.categoryText}>{item.category}</Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.spotName} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={styles.distBadge}>
              <Ionicons name="location-sharp" size={12} color="#0284C7" />
              <Text style={styles.distText}>{formatDistance(dist)}</Text>
            </View>
          </View>

          {!!item.address_note && (
            <Text style={styles.addressNote} numberOfLines={1}>
              {item.address_note}
            </Text>
          )}

          <View style={styles.statusRow}>
            <View style={[styles.statusPill, { backgroundColor: occColor.bg }]}>
              <Text style={[styles.statusPillText, { color: occColor.text }]}>
                {item.occupancy}
              </Text>
            </View>
            <View style={styles.statusPill}>
              <Ionicons name="flash" size={12} color="#D97706" />
              <Text style={styles.statusPillText}>{item.outlet_status}</Text>
            </View>
            <View style={styles.statusPill}>
              <Ionicons name="volume-medium" size={12} color="#475569" />
              <Text style={styles.statusPillText}>{item.noise_level}</Text>
            </View>
            <View style={styles.statusPill}>
              <Ionicons name="wifi" size={12} color="#0284C7" />
              <Text style={styles.statusPillText}>{item.wifi_quality}</Text>
            </View>
          </View>

          <View style={styles.cardFooter}>
            <View style={[styles.freshBadge, { backgroundColor: freshness.bg }]}>
              <View style={[styles.dot, { backgroundColor: freshness.color }]} />
              <Text style={[styles.freshText, { color: freshness.color }]}>
                {freshness.label}
              </Text>
            </View>

            <View style={styles.activeBox}>
              <Ionicons name="people" size={13} color="#6366F1" />
              <Text style={styles.activeText}>
                {item.active_studiers > 0
                  ? `${item.active_studiers} kişi çalışıyor`
                  : 'Şu an sakin'}
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.root}>
      {/* ÜST BAŞLIK */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerBrand}>PrizRadar</Text>
          <Text style={styles.headerSub}>Canlı Kampüs Çalışma Radarı</Text>
        </View>
        <TouchableOpacity style={styles.gpsBtn} onPress={onRequestLocation}>
          <Ionicons
            name={userCoords ? 'locate' : 'locate-outline'}
            size={16}
            color={userCoords ? '#10B981' : '#F59E0B'}
          />
          <Text style={styles.gpsBtnText}>
            {userCoords ? 'GPS Aktif' : 'Konum Aç'}
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={filteredSpots}
        keyExtractor={(item) => item.id}
        renderItem={renderSpotCard}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={onRefresh} />
        }
        ListHeaderComponent={
          <View>
            {/* ACİL PRİZ BULUCU BUTONU */}
            <TouchableOpacity
              style={styles.emergencyBanner}
              activeOpacity={0.9}
              onPress={handleEmergencyOutlet}
              disabled={emergencyLoading}
            >
              <View style={styles.emergencyIconBox}>
                {emergencyLoading ? (
                  <ActivityIndicator color="#0F172A" />
                ) : (
                  <Ionicons name="battery-dead" size={26} color="#0F172A" />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.emergencyTitle}>
                  Şarjım Bitiyor! Acil Priz Bul
                </Text>
                <Text style={styles.emergencySub}>
                  Konumuna en yakın boş ve prizli çalışma noktasını anında getirir
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color="#0F172A" />
            </TouchableOpacity>

            {/* ARAMA ÇUBUĞU */}
            <View style={styles.searchBar}>
              <Ionicons name="search" size={18} color="#64748B" />
              <TextInput
                style={styles.searchInput}
                placeholder="Kütüphane, kafe, fakülte ara..."
                placeholderTextColor="#94A3B8"
                value={search}
                onChangeText={setSearch}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={18} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            {/* MOD FİLTRELERİ */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.modeRow}
            >
              {MODES.map((m) => {
                const active = selectedMode === m.key;
                return (
                  <TouchableOpacity
                    key={m.key}
                    style={[styles.modeChip, active && styles.modeChipActive]}
                    onPress={() => setSelectedMode(m.key)}
                  >
                    <Ionicons
                      name={m.icon}
                      size={14}
                      color={active ? '#0F172A' : '#475569'}
                    />
                    <Text
                      style={[
                        styles.modeChipText,
                        active && styles.modeChipTextActive,
                      ]}
                    >
                      {m.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="compass-outline" size={44} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Uygun çalışma alanı bulunamadı</Text>
            <Text style={styles.emptySub}>
              Filtreyi değiştirebilir veya alttaki + sekmesinden yeni mekân
              ekleyebilirsin.
            </Text>
            {spots.length === 0 && (
              <TouchableOpacity
                style={styles.seedBtn}
                disabled={seeding}
                onPress={async () => {
                  setSeeding(true);
                  await onSeedDemo();
                  setSeeding(false);
                }}
              >
                {seeding ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.seedBtnText}>
                    Örnek 3 Kampüs Mekânı Yükle
                  </Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        }
      />

      {/* ACİL PRİZ SONUÇ MODALI */}
      <Modal
        visible={!!emergencyResult}
        transparent
        animationType="fade"
        onRequestClose={() => setEmergencyResult(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalTopIcon}>
              <Ionicons name="flash" size={28} color="#0F172A" />
            </View>
            <Text style={styles.modalTag}>EN YAKIN KURTARICI NOKTA</Text>
            <Text style={styles.modalSpotName}>{emergencyResult?.spot.name}</Text>
            <Text style={styles.modalMeta}>
              Mesafe: {formatDistance(emergencyResult?.distance ?? null)} • Priz:{' '}
              {emergencyResult?.spot.outlet_status} • Durum:{' '}
              {emergencyResult?.spot.occupancy}
            </Text>

            {!!emergencyResult?.spot.address_note && (
              <Text style={styles.modalAddress}>
                {emergencyResult.spot.address_note}
              </Text>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalPrimaryBtn}
                onPress={() => {
                  const chosen = emergencyResult?.spot;
                  setEmergencyResult(null);
                  if (chosen) onSelectSpot(chosen);
                }}
              >
                <Text style={styles.modalPrimaryText}>Mekânı İncele</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalMapBtn}
                onPress={() => {
                  if (emergencyResult?.spot) openInMaps(emergencyResult.spot);
                }}
              >
                <Ionicons name="navigate" size={16} color="#FFFFFF" />
                <Text style={styles.modalMapText}>Haritada Aç</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setEmergencyResult(null)}
            >
              <Text style={styles.modalCloseText}>Kapat</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  header: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerBrand: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '800',
  },
  headerSub: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1E293B',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  gpsBtnText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
  },
  emergencyBanner: {
    backgroundColor: '#F59E0B',
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
    elevation: 3,
  },
  emergencyIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emergencyTitle: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
  },
  emergencySub: {
    color: '#451A03',
    fontSize: 12,
    marginTop: 2,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 46,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    color: '#0F172A',
    fontSize: 14,
  },
  modeRow: {
    gap: 8,
    paddingBottom: 14,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modeChipActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B',
  },
  modeChipText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '600',
  },
  modeChipTextActive: {
    color: '#0F172A',
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  imageWrapper: {
    height: 155,
    backgroundColor: '#E2E8F0',
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  placeholderImage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E2E8F0',
    gap: 4,
  },
  placeholderText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
  },
  scoreBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: '#F59E0B',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  scoreText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '800',
  },
  favBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryChip: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  categoryText: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '700',
  },
  cardBody: {
    padding: 14,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  spotName: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  distBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  distText: {
    color: '#0369A1',
    fontSize: 12,
    fontWeight: '700',
  },
  addressNote: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 3,
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusPillText: {
    color: '#334155',
    fontSize: 11,
    fontWeight: '700',
  },
  cardFooter: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  freshBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  freshText: {
    fontSize: 11,
    fontWeight: '700',
  },
  activeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  activeText: {
    color: '#4F46E5',
    fontSize: 12,
    fontWeight: '600',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 44,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#334155',
    marginTop: 10,
  },
  emptySub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
  },
  seedBtn: {
    marginTop: 16,
    backgroundColor: '#0F172A',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
  seedBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    justifyContent: 'center',
    padding: 22,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
  },
  modalTopIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  modalTag: {
    color: '#D97706',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  modalSpotName: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginTop: 4,
  },
  modalMeta: {
    color: '#475569',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    fontWeight: '600',
  },
  modalAddress: {
    color: '#64748B',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 6,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
    width: '100%',
  },
  modalPrimaryBtn: {
    flex: 1,
    backgroundColor: '#F59E0B',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalPrimaryText: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 14,
  },
  modalMapBtn: {
    flex: 1,
    backgroundColor: '#0F172A',
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modalMapText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  modalCloseBtn: {
    marginTop: 12,
    padding: 8,
  },
  modalCloseText: {
    color: '#64748B',
    fontWeight: '600',
  },
});