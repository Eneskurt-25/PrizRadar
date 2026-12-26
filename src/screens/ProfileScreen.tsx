import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Spot, StudySession } from '../types';
import { getFreshnessInfo, getUserRank } from '../utils/helpers';

interface ProfileScreenProps {
  userId: string;
  userName: string;
  userEmail: string;
  spots: Spot[];
  favoriteIds: string[];
  sessions: StudySession[];
  userLogCount: number;
  onSelectSpot: (spot: Spot) => void;
  onSignOut: () => Promise<void>;
}

type SubTab = 'mine' | 'favs' | 'history';

export default function ProfileScreen({
  userId,
  userName,
  userEmail,
  spots,
  favoriteIds,
  sessions,
  userLogCount,
  onSelectSpot,
  onSignOut,
}: ProfileScreenProps) {
  const [subTab, setSubTab] = useState<SubTab>('mine');

  const mySpots = spots.filter((s) => s.user_id === userId);
  const favSpots = spots.filter((s) => favoriteIds.includes(s.id));
  const totalMinutes = sessions.reduce((sum, s) => sum + s.duration_minutes, 0);
  const rank = getUserRank(totalMinutes, mySpots.length, userLogCount);

  const confirmSignOut = () => {
    Alert.alert('Çıkış Yap', 'Hesabından çıkış yapmak istiyor musun?', [
      { text: 'İptal', style: 'cancel' },
      { text: 'Çıkış Yap', style: 'destructive', onPress: onSignOut },
    ]);
  };

  const renderSpotRow = (item: Spot) => (
    <TouchableOpacity
      key={item.id}
      style={styles.itemCard}
      onPress={() => onSelectSpot(item)}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.itemTitle}>{item.name}</Text>
        <Text style={styles.itemSub}>
          {item.category} • {item.occupancy} • Priz: {item.outlet_status}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
    </TouchableOpacity>
  );

  return (
    <View style={styles.root}>
      {/* ÜST PROFİL KARTI */}
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(userName || 'Ö').charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{userName}</Text>
            <Text style={styles.userEmail}>{userEmail}</Text>
          </View>
          <TouchableOpacity style={styles.logoutBtn} onPress={confirmSignOut}>
            <Ionicons name="log-out-outline" size={20} color="#F8FAFC" />
          </TouchableOpacity>
        </View>

        <View style={styles.rankBox}>
          <View style={styles.rankLeft}>
            <Ionicons name="ribbon" size={22} color="#F59E0B" />
            <View>
              <Text style={styles.rankTitle}>{rank.title}</Text>
              <Text style={styles.rankGoal}>{rank.nextGoal}</Text>
            </View>
          </View>
          <View style={styles.scorePill}>
            <Text style={styles.scorePillText}>{rank.score} Puan</Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* 3 İSTATİSTİK */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNum}>{totalMinutes} dk</Text>
            <Text style={styles.statLabel}>Toplam Odak</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNum}>{mySpots.length}</Text>
            <Text style={styles.statLabel}>Mekânım</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNum}>{userLogCount}</Text>
            <Text style={styles.statLabel}>Nabız Katkısı</Text>
          </View>
        </View>

        {/* ALT SEKMELER */}
        <View style={styles.subTabs}>
          <TouchableOpacity
            style={[styles.subTab, subTab === 'mine' && styles.subTabActive]}
            onPress={() => setSubTab('mine')}
          >
            <Text
              style={[
                styles.subTabText,
                subTab === 'mine' && styles.subTabTextActive,
              ]}
            >
              Eklediklerim ({mySpots.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.subTab, subTab === 'favs' && styles.subTabActive]}
            onPress={() => setSubTab('favs')}
          >
            <Text
              style={[
                styles.subTabText,
                subTab === 'favs' && styles.subTabTextActive,
              ]}
            >
              Favoriler ({favSpots.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.subTab, subTab === 'history' && styles.subTabActive]}
            onPress={() => setSubTab('history')}
          >
            <Text
              style={[
                styles.subTabText,
                subTab === 'history' && styles.subTabTextActive,
              ]}
            >
              Odak ({sessions.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* LİSTE İÇERİĞİ */}
        {subTab === 'mine' &&
          (mySpots.length === 0 ? (
            <Text style={styles.emptyText}>
              Henüz yeni bir çalışma alanı eklemedin.
            </Text>
          ) : (
            mySpots.map(renderSpotRow)
          ))}

        {subTab === 'favs' &&
          (favSpots.length === 0 ? (
            <Text style={styles.emptyText}>
              Favori mekânın yok. Kartlardaki kalp ikonuna basarak ekleyebilirsin.
            </Text>
          ) : (
            favSpots.map(renderSpotRow)
          ))}

        {subTab === 'history' &&
          (sessions.length === 0 ? (
            <Text style={styles.emptyText}>
              Henüz tamamlanmış odaklanma oturumun yok.
            </Text>
          ) : (
            sessions.map((s) => (
              <View key={s.id} style={styles.itemCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{s.spot_name}</Text>
                  <Text style={styles.itemSub}>
                    {getFreshnessInfo(s.created_at).label}
                  </Text>
                </View>
                <View style={styles.minBadge}>
                  <Text style={styles.minBadgeText}>{s.duration_minutes} dk</Text>
                </View>
              </View>
            ))
          ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  hero: {
    backgroundColor: '#0F172A',
    padding: 18,
    paddingBottom: 20,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  userName: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '800',
  },
  userEmail: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  logoutBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBox: {
    marginTop: 16,
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#334155',
  },
  rankLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  rankTitle: {
    color: '#F8FAFC',
    fontWeight: '800',
    fontSize: 15,
  },
  rankGoal: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  scorePill: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  scorePillText: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 12,
  },
  scroll: {
    padding: 16,
    paddingBottom: 34,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statNum: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 3,
  },
  subTabs: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  subTab: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 9,
  },
  subTabActive: {
    backgroundColor: '#FFFFFF',
  },
  subTabText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
  },
  subTabTextActive: {
    color: '#0F172A',
  },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  itemSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
  },
  minBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  minBadgeText: {
    color: '#92400E',
    fontWeight: '800',
    fontSize: 12,
  },
  emptyText: {
    textAlign: 'center',
    color: '#64748B',
    marginTop: 24,
    fontSize: 13,
  },
});