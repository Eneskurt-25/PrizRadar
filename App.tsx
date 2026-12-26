import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { Session } from '@supabase/supabase-js';
import { supabase } from './src/lib/supabase';
import { Spot, StudySession } from './src/types';

import AuthScreen from './src/screens/AuthScreen';
import RadarScreen from './src/screens/RadarScreen';
import AddSpotScreen from './src/screens/AddSpotScreen';
import SpotDetailScreen from './src/screens/SpotDetailScreen';
import FocusScreen from './src/screens/FocusScreen';
import ProfileScreen from './src/screens/ProfileScreen';

type MainTab = 'radar' | 'add' | 'focus' | 'profile';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTab] = useState<MainTab>('radar');
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [editingSpot, setEditingSpot] = useState<Spot | null>(null);
  const [focusSpotId, setFocusSpotId] = useState<string | null>(null);

  const [spots, setSpots] = useState<Spot[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [userLogCount, setUserLogCount] = useState(0);
  const [loadingData, setLoadingData] = useState(false);

  const [userCoords, setUserCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const requestLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return null;
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coords = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };
      setUserCoords(coords);
      return coords;
    } catch {
      return null;
    }
  }, []);

  const loadAllData = useCallback(async () => {
    if (!session?.user) return;
    setLoadingData(true);
    try {
      const uid = session.user.id;
      const [spotsRes, favRes, sessRes, logRes] = await Promise.all([
        supabase
          .from('spots')
          .select('*')
          .order('last_status_at', { ascending: false }),
        supabase.from('favorites').select('spot_id').eq('user_id', uid),
        supabase
          .from('study_sessions')
          .select('*')
          .eq('user_id', uid)
          .order('created_at', { ascending: false }),
        supabase
          .from('spot_logs')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', uid),
      ]);

      if (spotsRes.data) setSpots(spotsRes.data as Spot[]);
      if (favRes.data) setFavoriteIds(favRes.data.map((f) => f.spot_id));
      if (sessRes.data) setSessions(sessRes.data as StudySession[]);
      setUserLogCount(logRes.count ?? 0);
    } finally {
      setLoadingData(false);
    }
  }, [session?.user]);

  useEffect(() => {
    if (session?.user) {
      loadAllData();
      requestLocation();
    } else {
      setSpots([]);
      setFavoriteIds([]);
      setSessions([]);
      setSelectedSpotId(null);
      setEditingSpot(null);
      setFocusSpotId(null);
      setActiveTab('radar');
    }
  }, [session?.user, loadAllData, requestLocation]);

  const handleToggleFavorite = async (spotId: string) => {
    if (!session?.user) return;
    const uid = session.user.id;
    const exists = favoriteIds.includes(spotId);

    if (exists) {
      setFavoriteIds((prev) => prev.filter((id) => id !== spotId));
      await supabase
        .from('favorites')
        .delete()
        .eq('user_id', uid)
        .eq('spot_id', spotId);
    } else {
      setFavoriteIds((prev) => [...prev, spotId]);
      await supabase
        .from('favorites')
        .insert({ user_id: uid, spot_id: spotId });
    }
  };

  const handleSeedDemo = async () => {
    if (!session?.user) return;
    const uid = session.user.id;
    const userName =
      session.user.user_metadata?.full_name ||
      session.user.email?.split('@')[0] ||
      'Öğrenci';

    const baseLat = userCoords?.latitude ?? 38.3324;
    const baseLng = userCoords?.longitude ?? 38.4408;

    const demoSpots = [
      {
        user_id: uid,
        creator_name: userName,
        name: 'Merkez Kütüphane 2. Kat',
        category: 'Kütüphane',
        address_note: 'Bireysel çalışma salonu, cam kenarı masalar',
        description:
          'Her masada çift priz ve okuma lambası var. Final haftası sabah 09:00 öncesi yer bulunur.',
        occupancy: 'Boş',
        outlet_status: 'Her Masada',
        noise_level: 'Fısıltı',
        wifi_quality: 'Hızlı',
        is_open_late: true,
        active_studiers: 4,
        latitude: baseLat + 0.0009,
        longitude: baseLng + 0.0007,
      },
      {
        user_id: uid,
        creator_name: userName,
        name: 'Mühendislik Kantin Üstü',
        category: 'Fakülte',
        address_note: '2. kat balkon tarafındaki uzun ahşap masalar',
        description:
          'Grup ödevi ve kodlama için ideal. Duvar kenarlarında 4 adet üçlü priz bulunuyor.',
        occupancy: 'Orta',
        outlet_status: 'Duvar Kenarı',
        noise_level: 'Normal',
        wifi_quality: 'Hızlı',
        is_open_late: false,
        active_studiers: 2,
        latitude: baseLat - 0.0014,
        longitude: baseLng + 0.0011,
      },
      {
        user_id: uid,
        creator_name: userName,
        name: 'Kampüs Kahve & Roastery',
        category: 'Kafe',
        address_note: 'Arka bahçe kapalı cam alan',
        description:
          'Kahve eşliğinde kod yazmak için güzel, akşamları hafif müzik çalıyor.',
        occupancy: 'Kalabalık',
        outlet_status: 'Duvar Kenarı',
        noise_level: 'Kafe Uğultusu',
        wifi_quality: 'İdare Eder',
        is_open_late: true,
        active_studiers: 3,
        latitude: baseLat + 0.0021,
        longitude: baseLng - 0.0012,
      },
    ];

    const { error } = await supabase.from('spots').insert(demoSpots);
    if (error) {
      Alert.alert('Hata', error.message);
      return;
    }
    await loadAllData();
  };

  if (!authReady) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color="#F59E0B" />
      </View>
    );
  }

  if (!session?.user) {
    return (
      <SafeAreaProvider>
        <StatusBar barStyle="light-content"  />
        <SafeAreaView style={styles.safeDark}>
          <AuthScreen />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  const userId = session.user.id;
  const userEmail = session.user.email ?? '';
  const userName =
    session.user.user_metadata?.full_name || userEmail.split('@')[0] || 'Öğrenci';

  const selectedSpot = spots.find((s) => s.id === selectedSpotId) ?? null;
  const focusSpot = spots.find((s) => s.id === focusSpotId) ?? null;

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content"  />
      <SafeAreaView style={styles.safeDark} edges={['top']}>
        <View style={styles.mainContainer}>
          {selectedSpot ? (
            <SpotDetailScreen
              spot={selectedSpot}
              userId={userId}
              userName={userName}
              isFavorite={favoriteIds.includes(selectedSpot.id)}
              userCoords={userCoords}
              onBack={() => setSelectedSpotId(null)}
              onToggleFavorite={handleToggleFavorite}
              onStartFocus={(spot) => {
                setFocusSpotId(spot.id);
                setSelectedSpotId(null);
                setActiveTab('focus');
              }}
              onEditSpot={(spot) => {
                setEditingSpot(spot);
                setSelectedSpotId(null);
                setActiveTab('add');
              }}
              onSpotUpdated={loadAllData}
              onSpotDeleted={async () => {
                setSelectedSpotId(null);
                await loadAllData();
              }}
            />
          ) : (
            <>
              <View style={{ flex: 1 }}>
                {activeTab === 'radar' && (
                  <RadarScreen
                    spots={spots}
                    favoriteIds={favoriteIds}
                    userCoords={userCoords}
                    loading={loadingData}
                    onRefresh={loadAllData}
                    onRequestLocation={requestLocation}
                    onSelectSpot={(spot) => setSelectedSpotId(spot.id)}
                    onToggleFavorite={handleToggleFavorite}
                    onSeedDemo={handleSeedDemo}
                  />
                )}

                {activeTab === 'add' && (
                  <AddSpotScreen
                    userId={userId}
                    userName={userName}
                    editingSpot={editingSpot}
                    onSaved={async () => {
                      setEditingSpot(null);
                      await loadAllData();
                      setActiveTab('radar');
                    }}
                    onCancelEdit={() => {
                      setEditingSpot(null);
                      setActiveTab('radar');
                    }}
                  />
                )}

                {activeTab === 'focus' && (
                  <FocusScreen
                    spot={focusSpot}
                    spots={spots}
                    userId={userId}
                    userName={userName}
                    onSelectSpot={(s) => setFocusSpotId(s?.id ?? null)}
                    onSessionFinished={loadAllData}
                  />
                )}

                {activeTab === 'profile' && (
                  <ProfileScreen
                    userId={userId}
                    userName={userName}
                    userEmail={userEmail}
                    spots={spots}
                    favoriteIds={favoriteIds}
                    sessions={sessions}
                    userLogCount={userLogCount}
                    onSelectSpot={(spot) => setSelectedSpotId(spot.id)}
                    onSignOut={async () => {
                      await supabase.auth.signOut();
                    }}
                  />
                )}
              </View>

              {/* ALT MENÜ (4 SEKME) */}
              <SafeAreaView style={styles.tabBarSafe} edges={['bottom']}>
                <View style={styles.tabBar}>
                  {(
                    [
                      { key: 'radar', label: 'Radar', icon: 'radio' },
                      { key: 'add', label: 'Ekle', icon: 'add-circle' },
                      { key: 'focus', label: 'Odaklan', icon: 'timer' },
                      { key: 'profile', label: 'Profil', icon: 'person' },
                    ] as const
                  ).map((tab) => {
                    const active = activeTab === tab.key;
                    return (
                      <TouchableOpacity
                        key={tab.key}
                        style={styles.tabItem}
                        onPress={() => {
                          if (tab.key !== 'add') setEditingSpot(null);
                          setActiveTab(tab.key);
                        }}
                      >
                        <Ionicons
                          name={tab.icon}
                          size={22}
                          color={active ? '#F59E0B' : '#94A3B8'}
                        />
                        <Text
                          style={[
                            styles.tabLabel,
                            active && styles.tabLabelActive,
                          ]}
                        >
                          {tab.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </SafeAreaView>
            </>
          )}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeDark: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  mainContainer: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  tabBarSafe: {
    backgroundColor: '#0F172A',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingTop: 8,
    paddingBottom: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94A3B8',
  },
  tabLabelActive: {
    color: '#F59E0B',
    fontWeight: '800',
  },
});