import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { OccupancyType, Spot } from '../types';

interface FocusScreenProps {
  spot: Spot | null;
  spots: Spot[];
  userId: string;
  userName: string;
  onSelectSpot: (spot: Spot | null) => void;
  onSessionFinished: () => Promise<void>;
}

const PRESETS = [
  { label: '25 dk Pomodoro', minutes: 25 },
  { label: '50 dk Derin', minutes: 50 },
  { label: '1 dk Demo', minutes: 1 },
];

const OCCUPANCIES: OccupancyType[] = ['Boş', 'Orta', 'Kalabalık', 'Yer Yok'];

export default function FocusScreen({
  spot,
  spots,
  userId,
  userName,
  onSelectSpot,
  onSessionFinished,
}: FocusScreenProps) {
  const [selectedMinutes, setSelectedMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [checkedInSpotId, setCheckedInSpotId] = useState<string | null>(null);
  const [checkoutModal, setCheckoutModal] = useState(false);
  const [exitOccupancy, setExitOccupancy] = useState<OccupancyType>('Orta');
  const [saving, setSaving] = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (spot) {
      setExitOccupancy(spot.occupancy);
    }
  }, [spot?.id]);

  useEffect(() => {
    if (running) {
      timerRef.current = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            if (timerRef.current) clearInterval(timerRef.current);
            setRunning(false);
            setCheckoutModal(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [running]);

  const updateActiveStudiers = async (targetSpotId: string, delta: number) => {
    const { data } = await supabase
      .from('spots')
      .select('active_studiers')
      .eq('id', targetSpotId)
      .single();

    if (data) {
      const nextVal = Math.max(0, (data.active_studiers ?? 0) + delta);
      await supabase
        .from('spots')
        .update({ active_studiers: nextVal })
        .eq('id', targetSpotId);
    }
  };

  const handleSelectPreset = (minutes: number) => {
    if (running) return;
    setSelectedMinutes(minutes);
    setSecondsLeft(minutes * 60);
  };

  const handleToggleRun = async () => {
    if (!spot) {
      Alert.alert(
        'Mekân Seç',
        'Odak oturumunu başlatmak için önce aşağıdan bir çalışma alanı seç.'
      );
      return;
    }

    if (!running) {
      if (checkedInSpotId !== spot.id) {
        await updateActiveStudiers(spot.id, 1);
        setCheckedInSpotId(spot.id);
        await onSessionFinished();
      }
      setRunning(true);
    } else {
      setRunning(false);
    }
  };

  const handleReset = async () => {
    setRunning(false);
    if (checkedInSpotId) {
      await updateActiveStudiers(checkedInSpotId, -1);
      setCheckedInSpotId(null);
      await onSessionFinished();
    }
    setSecondsLeft(selectedMinutes * 60);
  };

  const handleFinishNow = () => {
    if (!spot) {
      Alert.alert('Mekân Seç', 'Önce bir çalışma alanı seçmelisin.');
      return;
    }
    setRunning(false);
    setCheckoutModal(true);
  };

  const handleConfirmCheckout = async () => {
    if (!spot) return;
    setSaving(true);
    try {
      const elapsedMin = Math.max(
        1,
        Math.round((selectedMinutes * 60 - secondsLeft) / 60) || selectedMinutes
      );

      const { error: sessErr } = await supabase.from('study_sessions').insert({
        spot_id: spot.id,
        spot_name: spot.name,
        user_id: userId,
        duration_minutes: elapsedMin,
      });
      if (sessErr) throw sessErr;

      if (checkedInSpotId) {
        await updateActiveStudiers(checkedInSpotId, -1);
        setCheckedInSpotId(null);
      }

      await supabase
        .from('spots')
        .update({
          occupancy: exitOccupancy,
          last_status_at: new Date().toISOString(),
        })
        .eq('id', spot.id);

      await supabase.from('spot_logs').insert({
        spot_id: spot.id,
        user_id: userId,
        user_name: userName,
        occupancy: exitOccupancy,
        outlet_status: spot.outlet_status,
        noise_level: spot.noise_level,
        wifi_quality: spot.wifi_quality,
        note: `${elapsedMin} dk çalışma sonrası çıkış bildirimi.`,
      });

      setCheckoutModal(false);
      setSecondsLeft(selectedMinutes * 60);
      await onSessionFinished();
      Alert.alert(
        'Tebrikler!',
        `${elapsedMin} dakikalık odak oturumun kaydedildi ve mekânın canlı durumu güncellendi.`
      );
    } catch (err: any) {
      Alert.alert('Hata', err?.message || 'Oturum kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Odak Modu (Masadayım)</Text>
        <Text style={styles.headerSub}>
          Çalışırken aktif kişi sayısı artar, çıkarken tek tıkla durum güncellenir
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* SEÇİLİ MEKAN */}
        <Text style={styles.sectionLabel}>Çalıştığın Mekân</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.spotList}
        >
          {spots.map((s) => {
            const active = spot?.id === s.id;
            return (
              <TouchableOpacity
                key={s.id}
                disabled={running}
                style={[styles.spotChip, active && styles.spotChipActive]}
                onPress={() => onSelectSpot(s)}
              >
                <Ionicons
                  name="location"
                  size={14}
                  color={active ? '#0F172A' : '#64748B'}
                />
                <Text
                  style={[
                    styles.spotChipText,
                    active && styles.spotChipTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {s.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* SÜRE SEÇİMİ */}
        <View style={styles.presetRow}>
          {PRESETS.map((p) => {
            const active = selectedMinutes === p.minutes;
            return (
              <TouchableOpacity
                key={p.minutes}
                disabled={running}
                style={[styles.presetBtn, active && styles.presetBtnActive]}
                onPress={() => handleSelectPreset(p.minutes)}
              >
                <Text
                  style={[
                    styles.presetText,
                    active && styles.presetTextActive,
                  ]}
                >
                  {p.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* SAYAÇ DAİRESİ */}
        <View style={styles.timerCard}>
          <View style={[styles.circle, running && styles.circleActive]}>
            <Text style={styles.timerLabel}>
              {running ? 'ODAKLANILIYOR' : 'HAZIR'}
            </Text>
            <Text style={styles.timerText}>
              {mins}:{secs}
            </Text>
            <Text style={styles.timerSpot} numberOfLines={1}>
              {spot ? spot.name : 'Yukarıdan mekân seç'}
            </Text>
          </View>

          <View style={styles.controls}>
            <TouchableOpacity
              style={styles.playBtn}
              onPress={handleToggleRun}
            >
              <Ionicons
                name={running ? 'pause' : 'play'}
                size={22}
                color="#0F172A"
              />
              <Text style={styles.playBtnText}>
                {running ? 'Duraklat' : 'Masaya Otur & Başlat'}
              </Text>
            </TouchableOpacity>

            <View style={styles.secondaryRow}>
              <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
                <Ionicons name="refresh" size={18} color="#475569" />
                <Text style={styles.resetText}>Sıfırla</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.finishBtn}
                onPress={handleFinishNow}
              >
                <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                <Text style={styles.finishText}>Bitir & Kaydet</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* ÇIKIŞ KONTROL MODALI */}
      <Modal
        visible={checkoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setCheckoutModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalIcon}>
              <Ionicons name="trophy" size={28} color="#0F172A" />
            </View>
            <Text style={styles.modalTitle}>Çalışma Tamamlandı!</Text>
            <Text style={styles.modalSub}>
              Çıkarken “{spot?.name}” şu an ne kadar dolu?
            </Text>

            <View style={styles.occGrid}>
              {OCCUPANCIES.map((occ) => {
                const active = exitOccupancy === occ;
                return (
                  <TouchableOpacity
                    key={occ}
                    style={[styles.occChip, active && styles.occChipActive]}
                    onPress={() => setExitOccupancy(occ)}
                  >
                    <Text
                      style={[
                        styles.occChipText,
                        active && styles.occChipTextActive,
                      ]}
                    >
                      {occ}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.confirmBtn}
              disabled={saving}
              onPress={handleConfirmCheckout}
            >
              {saving ? (
                <ActivityIndicator color="#0F172A" />
              ) : (
                <Text style={styles.confirmBtnText}>
                  Oturumu Kaydet & Nabzı Güncelle
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={{ marginTop: 10, padding: 6 }}
              onPress={() => setCheckoutModal(false)}
            >
              <Text style={{ color: '#64748B', fontWeight: '600' }}>İptal</Text>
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
    paddingTop: 14,
    paddingBottom: 16,
  },
  headerTitle: {
    color: '#F8FAFC',
    fontSize: 20,
    fontWeight: '800',
  },
  headerSub: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 3,
  },
  scroll: {
    padding: 16,
    paddingBottom: 32,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
  },
  spotList: {
    gap: 8,
    paddingBottom: 14,
  },
  spotChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    maxWidth: 210,
  },
  spotChipActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B',
  },
  spotChipText: {
    color: '#334155',
    fontWeight: '600',
    fontSize: 13,
  },
  spotChipTextActive: {
    color: '#0F172A',
    fontWeight: '800',
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 18,
  },
  presetBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  presetBtnActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  presetText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
  },
  presetTextActive: {
    color: '#F59E0B',
  },
  timerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  circle: {
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 8,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  circleActive: {
    borderColor: '#F59E0B',
    backgroundColor: '#FFFBEB',
  },
  timerLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#D97706',
    letterSpacing: 1,
  },
  timerText: {
    fontSize: 48,
    fontWeight: '800',
    color: '#0F172A',
    marginVertical: 4,
  },
  timerSpot: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    textAlign: 'center',
  },
  controls: {
    width: '100%',
    marginTop: 22,
    gap: 10,
  },
  playBtn: {
    backgroundColor: '#F59E0B',
    height: 52,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  playBtnText: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  resetBtn: {
    flex: 1,
    backgroundColor: '#E2E8F0',
    height: 46,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  resetText: {
    color: '#334155',
    fontWeight: '700',
    fontSize: 13,
  },
  finishBtn: {
    flex: 1.4,
    backgroundColor: '#0F172A',
    height: 46,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  finishText: {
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
  modalIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSub: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    marginTop: 6,
  },
  occGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
    marginBottom: 18,
  },
  occChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  occChipActive: {
    backgroundColor: '#0F172A',
  },
  occChipText: {
    color: '#334155',
    fontWeight: '700',
    fontSize: 13,
  },
  occChipTextActive: {
    color: '#F59E0B',
  },
  confirmBtn: {
    width: '100%',
    backgroundColor: '#F59E0B',
    height: 48,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 14,
  },
});