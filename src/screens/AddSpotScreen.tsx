import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { decode } from 'base64-arraybuffer';
import { supabase } from '../lib/supabase';
import {
  CategoryType,
  NoiseType,
  OccupancyType,
  OutletType,
  Spot,
  WifiType,
} from '../types';

interface AddSpotScreenProps {
  userId: string;
  userName: string;
  editingSpot?: Spot | null;
  onSaved: () => Promise<void>;
  onCancelEdit?: () => void;
}

const CATEGORIES: CategoryType[] = ['Kütüphane', 'Kafe', 'Fakülte', 'Yurt'];
const OCCUPANCIES: OccupancyType[] = ['Boş', 'Orta', 'Kalabalık', 'Yer Yok'];
const OUTLETS: OutletType[] = ['Her Masada', 'Duvar Kenarı', 'Yok'];
const NOISES: NoiseType[] = ['Fısıltı', 'Normal', 'Kafe Uğultusu'];
const WIFIS: WifiType[] = ['Hızlı', 'İdare Eder', 'Çekmiyor'];

export default function AddSpotScreen({
  userId,
  userName,
  editingSpot,
  onSaved,
  onCancelEdit,
}: AddSpotScreenProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CategoryType>('Kütüphane');
  const [addressNote, setAddressNote] = useState('');
  const [description, setDescription] = useState('');
  const [occupancy, setOccupancy] = useState<OccupancyType>('Boş');
  const [outletStatus, setOutletStatus] = useState<OutletType>('Her Masada');
  const [noiseLevel, setNoiseLevel] = useState<NoiseType>('Fısıltı');
  const [wifiQuality, setWifiQuality] = useState<WifiType>('Hızlı');
  const [isOpenLate, setIsOpenLate] = useState(false);

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);

  const [locLoading, setLocLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingSpot) {
      setName(editingSpot.name);
      setCategory(editingSpot.category);
      setAddressNote(editingSpot.address_note ?? '');
      setDescription(editingSpot.description ?? '');
      setOccupancy(editingSpot.occupancy);
      setOutletStatus(editingSpot.outlet_status);
      setNoiseLevel(editingSpot.noise_level);
      setWifiQuality(editingSpot.wifi_quality);
      setIsOpenLate(editingSpot.is_open_late);
      setImageUri(editingSpot.image_url);
      setImageBase64(null);
      setLatitude(editingSpot.latitude);
      setLongitude(editingSpot.longitude);
    } else {
      resetForm();
    }
  }, [editingSpot]);

  const resetForm = () => {
    setName('');
    setCategory('Kütüphane');
    setAddressNote('');
    setDescription('');
    setOccupancy('Boş');
    setOutletStatus('Her Masada');
    setNoiseLevel('Fısıltı');
    setWifiQuality('Hızlı');
    setIsOpenLate(false);
    setImageUri(null);
    setImageBase64(null);
    setLatitude(null);
    setLongitude(null);
  };

  const handlePickImage = async (fromCamera: boolean) => {
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('İzin Gerekli', 'Kamera kullanmak için izin vermelisin.');
          return;
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('İzin Gerekli', 'Galeriye erişmek için izin vermelisin.');
          return;
        }
      }

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [16, 10],
            quality: 0.6,
            base64: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [16, 10],
            quality: 0.6,
            base64: true,
          });

      if (!result.canceled && result.assets[0]) {
        setImageUri(result.assets[0].uri);
        setImageBase64(result.assets[0].base64 ?? null);
      }
    } catch (err: any) {
      Alert.alert('Fotoğraf Hatası', err?.message || 'Görsel alınamadı.');
    }
  };

  const handleCaptureLocation = async () => {
    setLocLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Konum İzni', 'GPS konumu almak için konum izni vermelisin.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLatitude(pos.coords.latitude);
      setLongitude(pos.coords.longitude);
    } catch (err: any) {
      Alert.alert('GPS Hatası', err?.message || 'Konum alınamadı.');
    } finally {
      setLocLoading(false);
    }
  };

  const uploadImageIfNeeded = async (): Promise<string | null> => {
    if (!imageBase64) return imageUri;

    const filePath = `${userId}/${Date.now()}.jpg`;
    const { error } = await supabase.storage
      .from('spot-images')
      .upload(filePath, decode(imageBase64), {
        contentType: 'image/jpeg',
        upsert: true,
      });

    if (error) {
      throw new Error(`Fotoğraf yüklenemedi: ${error.message}`);
    }

    const { data } = supabase.storage.from('spot-images').getPublicUrl(filePath);
    return data.publicUrl;
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Eksik Bilgi', 'Lütfen mekân adını yaz.');
      return;
    }

    setSaving(true);
    try {
      const finalImageUrl = await uploadImageIfNeeded();

      const payload = {
        name: name.trim(),
        category,
        address_note: addressNote.trim() || null,
        description: description.trim() || null,
        occupancy,
        outlet_status: outletStatus,
        noise_level: noiseLevel,
        wifi_quality: wifiQuality,
        is_open_late: isOpenLate,
        image_url: finalImageUrl,
        latitude,
        longitude,
        last_status_at: new Date().toISOString(),
      };

      if (editingSpot) {
        const { error } = await supabase
          .from('spots')
          .update(payload)
          .eq('id', editingSpot.id);
        if (error) throw error;
        Alert.alert('Güncellendi', 'Mekân bilgileri başarıyla güncellendi.');
      } else {
        const { data: inserted, error } = await supabase
          .from('spots')
          .insert({
            ...payload,
            user_id: userId,
            creator_name: userName,
          })
          .select()
          .single();

        if (error) throw error;

        if (inserted) {
          await supabase.from('spot_logs').insert({
            spot_id: inserted.id,
            user_id: userId,
            user_name: userName,
            occupancy,
            outlet_status: outletStatus,
            noise_level: noiseLevel,
            wifi_quality: wifiQuality,
            note: 'İlk keşif kaydı oluşturuldu.',
          });
        }
        Alert.alert('Harika!', 'Yeni çalışma alanı radara eklendi.');
        resetForm();
      }

      await onSaved();
    } catch (err: any) {
      Alert.alert('Kayıt Hatası', err?.message || 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  const renderChips = <T extends string>(
    options: T[],
    selected: T,
    onSelect: (v: T) => void
  ) => (
    <View style={styles.chipGrid}>
      {options.map((opt) => {
        const active = selected === opt;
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
  );

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          {editingSpot ? 'Mekânı Düzenle' : 'Yeni Çalışma Alanı Ekle'}
        </Text>
        {editingSpot && onCancelEdit && (
          <TouchableOpacity onPress={onCancelEdit}>
            <Text style={styles.cancelText}>İptal</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {/* FOTOĞRAF ALANI (KAMERA + GALERİ) */}
        <Text style={styles.sectionLabel}>Mekân / Priz Fotoğrafı</Text>
        {imageUri ? (
          <View style={styles.previewWrap}>
            <Image source={{ uri: imageUri }} style={styles.previewImg} />
            <TouchableOpacity
              style={styles.removeImgBtn}
              onPress={() => {
                setImageUri(null);
                setImageBase64(null);
              }}
            >
              <Ionicons name="trash" size={16} color="#FFFFFF" />
              <Text style={styles.removeImgText}>Kaldır</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.mediaRow}>
          <TouchableOpacity
            style={styles.mediaBtn}
            onPress={() => handlePickImage(true)}
          >
            <Ionicons name="camera" size={20} color="#0F172A" />
            <Text style={styles.mediaBtnText}>Kamerayla Çek</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.mediaBtnSecondary}
            onPress={() => handlePickImage(false)}
          >
            <Ionicons name="images" size={20} color="#0F172A" />
            <Text style={styles.mediaBtnText}>Galeriden Seç</Text>
          </TouchableOpacity>
        </View>

        {/* GPS KONUM ALMA */}
        <Text style={styles.sectionLabel}>GPS Konumu</Text>
        <TouchableOpacity
          style={styles.gpsCard}
          onPress={handleCaptureLocation}
          disabled={locLoading}
        >
          <View style={styles.gpsIcon}>
            {locLoading ? (
              <ActivityIndicator color="#0284C7" />
            ) : (
              <Ionicons name="locate" size={22} color="#0284C7" />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.gpsTitle}>
              {latitude !== null
                ? 'Konum Kaydedildi'
                : 'Bulunduğum Konumu Otomatik Al'}
            </Text>
            <Text style={styles.gpsSub}>
              {latitude !== null && longitude !== null
                ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
                : 'Acil Priz Bulucu mesafe hesabı için kullanılır'}
            </Text>
          </View>
          <Ionicons
            name={latitude !== null ? 'checkmark-circle' : 'chevron-forward'}
            size={22}
            color={latitude !== null ? '#10B981' : '#64748B'}
          />
        </TouchableOpacity>

        {/* TEMEL BİLGİLER */}
        <Text style={styles.sectionLabel}>Mekân Adı *</Text>
        <TextInput
          style={styles.input}
          placeholder="Örn. Merkez Kütüphane 2. Kat"
          placeholderTextColor="#94A3B8"
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.sectionLabel}>Kategori</Text>
        {renderChips(CATEGORIES, category, setCategory)}

        <Text style={styles.sectionLabel}>Kat / Masa Tarifi</Text>
        <TextInput
          style={styles.input}
          placeholder="Örn. Girişin sağındaki cam kenarı masalar"
          placeholderTextColor="#94A3B8"
          value={addressNote}
          onChangeText={setAddressNote}
        />

        <Text style={styles.sectionLabel}>Açıklama / İpucu</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Prizler nerede, kahve fiyatı veya dikkat edilmesi gerekenler..."
          placeholderTextColor="#94A3B8"
          multiline
          value={description}
          onChangeText={setDescription}
        />

        {/* CANLI DURUM SEÇİMLERİ */}
        <Text style={styles.sectionLabel}>Anlık Doluluk</Text>
        {renderChips(OCCUPANCIES, occupancy, setOccupancy)}

        <Text style={styles.sectionLabel}>Priz Durumu</Text>
        {renderChips(OUTLETS, outletStatus, setOutletStatus)}

        <Text style={styles.sectionLabel}>Ortam Sesi</Text>
        {renderChips(NOISES, noiseLevel, setNoiseLevel)}

        <Text style={styles.sectionLabel}>Wi-Fi Kalitesi</Text>
        {renderChips(WIFIS, wifiQuality, setWifiQuality)}

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Gece Geç Saate Kadar Açık</Text>
            <Text style={styles.switchSub}>22:00 sonrası açık olan yerler için</Text>
          </View>
          <Switch
            value={isOpenLate}
            onValueChange={setIsOpenLate}
            trackColor={{ false: '#CBD5E1', true: '#F59E0B' }}
            thumbColor="#FFFFFF"
          />
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.7 }]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#0F172A" />
          ) : (
            <>
              <Ionicons name="checkmark-done" size={20} color="#0F172A" />
              <Text style={styles.saveBtnText}>
                {editingSpot ? 'Değişiklikleri Kaydet' : 'Radara Yayınla'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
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
    paddingVertical: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    color: '#F8FAFC',
    fontSize: 19,
    fontWeight: '800',
  },
  cancelText: {
    color: '#F59E0B',
    fontWeight: '700',
    fontSize: 14,
  },
  scroll: {
    padding: 16,
    paddingBottom: 40,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginTop: 14,
    marginBottom: 7,
  },
  previewWrap: {
    position: 'relative',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 10,
  },
  previewImg: {
    width: '100%',
    height: 175,
    borderRadius: 16,
  },
  removeImgBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  removeImgText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  mediaRow: {
    flexDirection: 'row',
    gap: 10,
  },
  mediaBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#F59E0B',
    paddingVertical: 12,
    borderRadius: 13,
  },
  mediaBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#E2E8F0',
    paddingVertical: 12,
    borderRadius: 13,
  },
  mediaBtnText: {
    color: '#0F172A',
    fontWeight: '700',
    fontSize: 13,
  },
  gpsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  gpsIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  gpsSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14,
    color: '#0F172A',
  },
  textArea: {
    minHeight: 82,
    textAlignVertical: 'top',
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  chipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  chipText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#F59E0B',
    fontWeight: '700',
  },
  switchRow: {
    marginTop: 18,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  switchSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  saveBtn: {
    marginTop: 22,
    backgroundColor: '#F59E0B',
    height: 52,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnText: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
  },
});