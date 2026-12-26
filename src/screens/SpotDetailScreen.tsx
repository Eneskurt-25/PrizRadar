import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import {
  NoiseType,
  OccupancyType,
  OutletType,
  Spot,
  SpotLog,
  WifiType,
} from '../types';
import {
  calculateDistanceMeters,
  calculateProductivityScore,
  formatDistance,
  getFreshnessInfo,
} from '../utils/helpers';

interface SpotDetailScreenProps {
  spot: Spot;
  userId: string;
  userName: string;
  isFavorite: boolean;
  userCoords: { latitude: number; longitude: number } | null;
  onBack: () => void;
  onToggleFavorite: (spotId: string) => void;
  onStartFocus: (spot: Spot) => void;
  onEditSpot: (spot: Spot) => void;
  onSpotUpdated: () => Promise<void>;
  onSpotDeleted: () => Promise<void>;
}

const OCCUPANCIES: OccupancyType[] = ['Boş', 'Orta', 'Kalabalık', 'Yer Yok'];
const OUTLETS: OutletType[] = ['Her Masada', 'Duvar Kenarı', 'Yok'];
const NOISES: NoiseType[] = ['Fısıltı', 'Normal', 'Kafe Uğultusu'];
const WIFIS: WifiType[] = ['Hızlı', 'İdare Eder', 'Çekmiyor'];

export default function SpotDetailScreen({
  spot,
  userId,
  userName,
  isFavorite,
  userCoords,
  onBack,
  onToggleFavorite,
  onStartFocus,
  onEditSpot,
  onSpotUpdated,
  onSpotDeleted,
}: SpotDetailScreenProps) {
  const [logs, setLogs] = useState<SpotLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [pulseModalVisible, setPulseModalVisible] = useState(false);

  const [occupancy, setOccupancy] = useState<OccupancyType>(spot.occupancy);
  const [outletStatus, setOutletStatus] = useState<OutletType>(spot.outlet_status);
  const [noiseLevel, setNoiseLevel] = useState<NoiseType>(spot.noise_level);
  const [wifiQuality, setWifiQuality] = useState<WifiType>(spot.wifi_quality);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isOwner = spot.user_id === userId;
  const score = calculateProductivityScore(spot);
  const freshness = getFreshnessInfo(spot.last_status_at);

  const distance =
    userCoords && spot.latitude !== null && spot.longitude !== null
      ? calculateDistanceMeters(
          userCoords.latitude,
          userCoords.longitude,
          spot.latitude,
          spot.longitude
        )
      : null;

  const fetchLogs = async () => {
    setLogsLoading(true);
    const { data } = await supabase
      .from('spot_logs')
      .select('*')
      .eq('spot_id', spot.id)
      .order('created_at', { ascending: false })
      .limit(5);
    setLogs((data as SpotLog[]) ?? []);
    setLogsLoading(false);
  };

  useEffect(() => {
    setOccupancy(spot.occupancy);
    setOutletStatus(spot.outlet_status);
    setNoiseLevel(spot.noise_level);
    setWifiQuality(spot.wifi_quality);
    fetchLogs();
  }, [spot.id, spot.last_status_at]);

  const handleUpdatePulse = async () => {
    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();

      const { error: spotErr } = await supabase
        .from('spots')
        .update({
          occupancy,
          outlet_status: outletStatus,
          noise_level: noiseLevel,
          wifi_quality: wifiQuality,
          last_status_at: nowIso,
        })
        .eq('id', spot.id);

      if (spotErr) throw spotErr;

      const { error: logErr } = await supabase.from('spot_logs').insert({
        spot_id: spot.id,
        user_id: userId,
        user_name: userName,
        occupancy,
        outlet_status: outletStatus,
        noise_level: noiseLevel,
        wifi_quality: wifiQuality,
        note: note.trim() || null,
      });

      if (logErr) throw logErr;

      setNote('');
      setPulseModalVisible(false);
      await onSpotUpdated();
      await fetchLogs();
      Alert.alert('Canlı Nabız Güncellendi', 'Katkın için +15 kâşif puanı kazandın!');
    } catch (err: any) {
      Alert.alert('Hata', err?.message || 'Durum güncellenemedi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Mekânı Sil',
      `"${spot.name}" kaydını silmek istediğine emin misin?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase
              .from('spots')
              .delete()
              .eq('id', spot.id);
            if (error) {
              Alert.alert('Hata', error.message);
              return;
            }
            await onSpotDeleted();
          },
        },
      ]
    );
  };

  const openMaps = () => {
    if (spot.latitude === null || spot.longitude === null) {
      Alert.alert('Konum Yok', 'Bu mekân için GPS koordinatı girilmemiş.');
      return;
    }
    Linking.openURL(
      `https://www.google.com/maps/search/?api=1&query=${spot.latitude},${spot.longitude}`
    );
  };

  const renderPicker = <T extends string>(
    label: string,
    options: T[],
    selected: T,
    onSelect: (val: T) => void
  ) => (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.modalLabel}>{label}</Text>
      <View style={styles.chipRow}>
        {options.map((opt) => {
          const active = opt === selected;
          return (
            <TouchableOpacity
              key={opt}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => onSelect(opt)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {opt}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      {/* ÜST BAR */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.iconBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={22} color="#F8FAFC" />
        </TouchableOpacity>
        <Text style={styles.topTitle} numberOfLines={1}>
          Mekân Detayı
        </Text>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => onToggleFavorite(spot.id)}
        >
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={22}
            color={isFavorite ? '#EF4444' : '#F8FAFC'}
          />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* FOTOĞRAF */}
        <View style={styles.heroWrap}>
          {spot.image_url ? (
            <Image source={{ uri: spot.image_url }} style={styles.heroImage} />
          ) : (
            <View style={styles.heroPlaceholder}>
              <Ionicons name="laptop-outline" size={48} color="#64748B" />
              <Text style={styles.heroPlaceholderText}>{spot.category}</Text>
            </View>
          )}
          <View style={styles.scoreBadge}>
            <Ionicons name="sparkles" size={14} color="#0F172A" />
            <Text style={styles.scoreText}>Ders Verimi: {score}/100</Text>
          </View>
        </View>

        <View style={styles.content}>
          {/* BAŞLIK & TAZELİK */}
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.categoryTag}>{spot.category}</Text>
              <Text style={styles.name}>{spot.name}</Text>
            </View>
            <View style={[styles.freshPill, { backgroundColor: freshness.bg }]}>
              <View style={[styles.dot, { backgroundColor: freshness.color }]} />
              <Text style={[styles.freshText, { color: freshness.color }]}>
                {freshness.label}
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Ionicons name="location-outline" size={15} color="#0284C7" />
              <Text style={styles.metaText}>{formatDistance(distance)}</Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons name="people-outline" size={15} color="#4F46E5" />
              <Text style={styles.metaText}>
                {spot.active_studiers} kişi şu an burada
              </Text>
            </View>
            {spot.is_open_late && (
              <View style={styles.metaItem}>
                <Ionicons name="moon-outline" size={15} color="#D97706" />
                <Text style={styles.metaText}>Gece Açık</Text>
              </View>
            )}
          </View>

          {!!spot.address_note && (
            <View style={styles.infoBox}>
              <Ionicons name="map-outline" size={16} color="#475569" />
              <Text style={styles.infoBoxText}>{spot.address_note}</Text>
            </View>
          )}

          {!!spot.description && (
            <Text style={styles.description}>{spot.description}</Text>
          )}

          {/* 4'LÜ CANLI DURUM KARTI */}
          <View style={styles.grid}>
            <View style={styles.gridCard}>
              <Ionicons name="people" size={18} color="#0F172A" />
              <Text style={styles.gridLabel}>Doluluk</Text>
              <Text style={styles.gridValue}>{spot.occupancy}</Text>
            </View>
            <View style={styles.gridCard}>
              <Ionicons name="flash" size={18} color="#D97706" />
              <Text style={styles.gridLabel}>Priz</Text>
              <Text style={styles.gridValue}>{spot.outlet_status}</Text>
            </View>
            <View style={styles.gridCard}>
              <Ionicons name="volume-medium" size={18} color="#4F46E5" />
              <Text style={styles.gridLabel}>Ortam Sesi</Text>
              <Text style={styles.gridValue}>{spot.noise_level}</Text>
            </View>
            <View style={styles.gridCard}>
              <Ionicons name="wifi" size={18} color="#0284C7" />
              <Text style={styles.gridLabel}>Wi-Fi</Text>
              <Text style={styles.gridValue}>{spot.wifi_quality}</Text>
            </View>
          </View>

          {/* ANA AKSİYON BUTONLARI */}
          <TouchableOpacity
            style={styles.focusBtn}
            onPress={() => onStartFocus(spot)}
          >
            <Ionicons name="timer" size={20} color="#0F172A" />
            <Text style={styles.focusBtnText}>
              Burada Çalışmaya Başla (Odak Modu)
            </Text>
          </TouchableOpacity>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.pulseBtn}
              onPress={() => setPulseModalVisible(true)}
            >
              <Ionicons name="pulse" size={18} color="#FFFFFF" />
              <Text style={styles.pulseBtnText}>Durumu Şimdi Güncelle</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.mapBtn} onPress={openMaps}>
              <Ionicons name="navigate" size={18} color="#0F172A" />
              <Text style={styles.mapBtnText}>Yol Tarifi</Text>
            </TouchableOpacity>
          </View>

          {/* SAHİBİ İSE DÜZENLE / SİL */}
          {isOwner && (
            <View style={styles.ownerRow}>
              <TouchableOpacity
                style={styles.editBtn}
                onPress={() => onEditSpot(spot)}
              >
                <Ionicons name="create-outline" size={17} color="#0F172A" />
                <Text style={styles.editBtnText}>Düzenle</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
                <Ionicons name="trash-outline" size={17} color="#DC2626" />
                <Text style={styles.deleteBtnText}>Mekânı Sil</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* SON CANLI NABIZ GEÇMİŞİ */}
          <Text style={styles.sectionTitle}>Son Canlı Nabız Bildirimleri</Text>
          {logsLoading ? (
            <ActivityIndicator color="#0F172A" style={{ marginTop: 12 }} />
          ) : logs.length === 0 ? (
            <Text style={styles.emptyLogs}>Henüz güncelleme geçmişi yok.</Text>
          ) : (
            logs.map((log) => (
              <View key={log.id} style={styles.logCard}>
                <View style={styles.logTop}>
                  <Text style={styles.logUser}>{log.user_name}</Text>
                  <Text style={styles.logTime}>
                    {getFreshnessInfo(log.created_at).label}
                  </Text>
                </View>
                <Text style={styles.logSummary}>
                  {log.occupancy} • Priz: {log.outlet_status} • {log.noise_level} •
                  Wi-Fi: {log.wifi_quality}
                </Text>
                {!!log.note && <Text style={styles.logNote}>“{log.note}”</Text>}
              </View>
            ))
          )}

          <Text style={styles.creatorFoot}>
            Ekleyen: {spot.creator_name}
          </Text>
        </View>
      </ScrollView>

      {/* CANLI NABIZ GÜNCELLEME MODALI */}
      <Modal
        visible={pulseModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPulseModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Canlı Nabız Güncelle</Text>
              <TouchableOpacity onPress={() => setPulseModalVisible(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled">
              {renderPicker('Doluluk Durumu', OCCUPANCIES, occupancy, setOccupancy)}
              {renderPicker('Priz Durumu', OUTLETS, outletStatus, setOutletStatus)}
              {renderPicker('Ortam Sesi', NOISES, noiseLevel, setNoiseLevel)}
              {renderPicker('Wi-Fi', WIFIS, wifiQuality, setWifiQuality)}

              <Text style={styles.modalLabel}>Kısa Not (İsteğe bağlı)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Örn. Cam kenarında 3 prizli masa boş"
                placeholderTextColor="#94A3B8"
                value={note}
                onChangeText={setNote}
              />

              <TouchableOpacity
                style={[styles.modalSaveBtn, submitting && { opacity: 0.7 }]}
                onPress={handleUpdatePulse}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#0F172A" />
                ) : (
                  <Text style={styles.modalSaveText}>Canlı Durumu Yayınla</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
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
  topBar: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '800',
  },
  scroll: {
    paddingBottom: 36,
  },
  heroWrap: {
    height: 220,
    backgroundColor: '#CBD5E1',
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E2E8F0',
  },
  heroPlaceholderText: {
    color: '#64748B',
    fontWeight: '700',
    marginTop: 6,
  },
  scoreBadge: {
    position: 'absolute',
    bottom: 12,
    left: 14,
    backgroundColor: '#F59E0B',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 12,
  },
  scoreText: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 13,
  },
  content: {
    padding: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  categoryTag: {
    color: '#D97706',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  name: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  freshPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    marginTop: 4,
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
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 10,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '600',
  },
  infoBox: {
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  infoBoxText: {
    flex: 1,
    color: '#334155',
    fontSize: 13,
  },
  description: {
    marginTop: 10,
    color: '#475569',
    fontSize: 14,
    lineHeight: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 16,
  },
  gridCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  gridLabel: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 6,
    fontWeight: '600',
  },
  gridValue: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  focusBtn: {
    marginTop: 18,
    backgroundColor: '#F59E0B',
    height: 52,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  focusBtnText: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  pulseBtn: {
    flex: 1.4,
    backgroundColor: '#0F172A',
    height: 46,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pulseBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  mapBtn: {
    flex: 1,
    backgroundColor: '#E2E8F0',
    height: 46,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  mapBtnText: {
    color: '#0F172A',
    fontWeight: '700',
    fontSize: 13,
  },
  ownerRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    height: 42,
    borderRadius: 12,
  },
  editBtnText: {
    color: '#0F172A',
    fontWeight: '700',
    fontSize: 13,
  },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    height: 42,
    borderRadius: 12,
  },
  deleteBtnText: {
    color: '#DC2626',
    fontWeight: '700',
    fontSize: 13,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 22,
    marginBottom: 10,
  },
  emptyLogs: {
    color: '#64748B',
    fontSize: 13,
  },
  logCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 13,
    padding: 12,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  logTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logUser: {
    fontWeight: '700',
    color: '#0F172A',
    fontSize: 13,
  },
  logTime: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '600',
  },
  logSummary: {
    color: '#334155',
    fontSize: 12,
    marginTop: 4,
    fontWeight: '600',
  },
  logNote: {
    color: '#475569',
    fontSize: 12,
    marginTop: 4,
    fontStyle: 'italic',
  },
  creatorFoot: {
    marginTop: 16,
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  chipActive: {
    backgroundColor: '#0F172A',
  },
  chipText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#F59E0B',
    fontWeight: '700',
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 16,
  },
  modalSaveBtn: {
    backgroundColor: '#F59E0B',
    height: 48,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  modalSaveText: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
  },
});