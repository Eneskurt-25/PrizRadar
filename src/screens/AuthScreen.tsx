import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';

type AuthMode = 'login' | 'register' | 'forgot';

export default function AuthScreen() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleAuth = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      Alert.alert('Eksik Bilgi', 'Lütfen e-posta ve şifre alanlarını doldur.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Zayıf Şifre', 'Şifre en az 6 karakter olmalıdır.');
      return;
    }
    if (mode === 'register') {
      if (!fullName.trim()) {
        Alert.alert('Eksik Bilgi', 'Lütfen ad soyad bilgini gir.');
        return;
      }
      if (recoveryCode.trim().length < 3) {
        Alert.alert(
          'Kurtarma Kelimesi Gerekli',
          'Şifreni unutursan diye en az 3 karakterli bir kurtarma kelimesi belirle.'
        );
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        const { error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              recovery_code: recoveryCode.trim().toLowerCase(),
            },
          },
        });
        if (error) throw error;
        Alert.alert('Hoş Geldin!', 'Hesabın oluşturuldu ve giriş yapıldı.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) throw error;
      }
    } catch (err: any) {
      const msg = err?.message || 'İşlem sırasında bir hata oluştu.';
      if (msg.toLowerCase().includes('invalid login credentials')) {
        Alert.alert('Giriş Başarısız', 'E-posta veya şifre hatalı.');
      } else if (msg.toLowerCase().includes('already registered')) {
        Alert.alert(
          'Kayıtlı Hesap',
          'Bu e-posta zaten kayıtlı. Giriş yapabilir veya şifreni yenileyebilirsin.'
        );
      } else {
        Alert.alert('Hata', msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanRecovery = recoveryCode.trim().toLowerCase();

    if (!cleanEmail || !cleanRecovery) {
      Alert.alert(
        'Eksik Bilgi',
        'Kayıtlı e-posta adresini ve kurtarma kelimeni gir.'
      );
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Zayıf Şifre', 'Yeni şifre en az 6 karakter olmalıdır.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Şifreler Eşleşmiyor', 'Girdiğin iki yeni şifre aynı olmalıdır.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('reset_password_with_recovery', {
        p_email: cleanEmail,
        p_recovery_code: cleanRecovery,
        p_new_password: newPassword,
      });

      if (error) throw error;

      if (!data) {
        Alert.alert(
          'Bilgiler Eşleşmedi',
          'E-posta adresi veya kurtarma kelimesi hatalı.'
        );
        return;
      }

      Alert.alert(
        'Şifre Yenilendi!',
        'Yeni şifren kaydedildi. Şimdi yeni şifrenle giriş yapabilirsin.'
      );
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setRecoveryCode('');
      setMode('login');
    } catch (err: any) {
      Alert.alert('Hata', err?.message || 'Şifre güncellenemedi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandBox}>
          <View style={styles.logoCircle}>
            <Ionicons name="flash" size={38} color="#0F172A" />
          </View>
          <Text style={styles.title}>PrizRadar</Text>
          <Text style={styles.subtitle}>
            Kampüste priz, sessizlik ve boş masa radarı
          </Text>
        </View>

        <View style={styles.card}>
          {mode !== 'forgot' ? (
            <>
              <View style={styles.tabRow}>
                <TouchableOpacity
                  style={[styles.tabBtn, mode === 'login' && styles.tabBtnActive]}
                  onPress={() => setMode('login')}
                >
                  <Text
                    style={[
                      styles.tabText,
                      mode === 'login' && styles.tabTextActive,
                    ]}
                  >
                    Giriş Yap
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.tabBtn,
                    mode === 'register' && styles.tabBtnActive,
                  ]}
                  onPress={() => setMode('register')}
                >
                  <Text
                    style={[
                      styles.tabText,
                      mode === 'register' && styles.tabTextActive,
                    ]}
                  >
                    Kayıt Ol
                  </Text>
                </TouchableOpacity>
              </View>

              {mode === 'register' && (
                <View style={styles.field}>
                  <Text style={styles.label}>Ad Soyad</Text>
                  <View style={styles.inputRow}>
                    <Ionicons name="person-outline" size={18} color="#64748B" />
                    <TextInput
                      style={styles.input}
                      placeholder="Örn. Enes Kurt"
                      placeholderTextColor="#94A3B8"
                      value={fullName}
                      onChangeText={setFullName}
                    />
                  </View>
                </View>
              )}

              <View style={styles.field}>
                <Text style={styles.label}>E-posta</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="mail-outline" size={18} color="#64748B" />
                  <TextInput
                    style={styles.input}
                    placeholder="ogrenci@inonu.edu.tr"
                    placeholderTextColor="#94A3B8"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Şifre</Text>
                <View style={styles.inputRow}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color="#64748B"
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="En az 6 karakter"
                    placeholderTextColor="#94A3B8"
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((prev) => !prev)}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color="#94A3B8"
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {mode === 'register' && (
                <View style={styles.field}>
                  <Text style={styles.label}>
                    Kurtarma Kelimesi (Şifreni unutursan)
                  </Text>
                  <View style={styles.inputRow}>
                    <Ionicons name="key-outline" size={18} color="#64748B" />
                    <TextInput
                      style={styles.input}
                      placeholder="Örn. sevdiğin şehir veya gizli kod"
                      placeholderTextColor="#94A3B8"
                      autoCapitalize="none"
                      value={recoveryCode}
                      onChangeText={setRecoveryCode}
                    />
                  </View>
                </View>
              )}

              {mode === 'login' && (
                <TouchableOpacity
                  style={styles.forgotLink}
                  onPress={() => {
                    setRecoveryCode('');
                    setNewPassword('');
                    setConfirmPassword('');
                    setMode('forgot');
                  }}
                >
                  <Text style={styles.forgotLinkText}>Şifremi Unuttum?</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
                onPress={handleAuth}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#0F172A" />
                ) : (
                  <>
                    <Text style={styles.submitText}>
                      {mode === 'register'
                        ? 'Hesap Oluştur'
                        : 'Radara Giriş Yap'}
                    </Text>
                    <Ionicons name="arrow-forward" size={18} color="#0F172A" />
                  </>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={styles.resetHeader}>
                <Ionicons name="key-outline" size={22} color="#F59E0B" />
                <Text style={styles.resetTitle}>Şifre Yenileme</Text>
              </View>

              <Text style={styles.resetInfo}>
                Kayıt olurken belirlediğin kurtarma kelimesini girerek yeni
                şifreni anında oluşturabilirsin.
              </Text>

              <View style={styles.field}>
                <Text style={styles.label}>Kayıtlı E-posta</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="mail-outline" size={18} color="#64748B" />
                  <TextInput
                    style={styles.input}
                    placeholder="ogrenci@inonu.edu.tr"
                    placeholderTextColor="#94A3B8"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Kurtarma Kelimesi</Text>
                <View style={styles.inputRow}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={18}
                    color="#64748B"
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Kayıtta belirlediğin kelime"
                    placeholderTextColor="#94A3B8"
                    autoCapitalize="none"
                    value={recoveryCode}
                    onChangeText={setRecoveryCode}
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Yeni Şifre</Text>
                <View style={styles.inputRow}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color="#64748B"
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="En az 6 karakter"
                    placeholderTextColor="#94A3B8"
                    secureTextEntry={!showPassword}
                    value={newPassword}
                    onChangeText={setNewPassword}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((prev) => !prev)}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color="#94A3B8"
                    />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Yeni Şifre (Tekrar)</Text>
                <View style={styles.inputRow}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color="#64748B"
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Yeni şifreni tekrar yaz"
                    placeholderTextColor="#94A3B8"
                    secureTextEntry={!showPassword}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
                onPress={handleResetPassword}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#0F172A" />
                ) : (
                  <>
                    <Text style={styles.submitText}>Şifreyi Yenile</Text>
                    <Ionicons
                      name="checkmark-circle"
                      size={18}
                      color="#0F172A"
                    />
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.backToLoginBtn}
                onPress={() => setMode('login')}
              >
                <Ionicons name="arrow-back" size={16} color="#94A3B8" />
                <Text style={styles.backToLoginText}>Giriş ekranına dön</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={styles.featureStrip}>
          <View style={styles.featurePill}>
            <Ionicons name="battery-charging" size={15} color="#F59E0B" />
            <Text style={styles.featureText}>Acil Priz Bulucu</Text>
          </View>
          <View style={styles.featurePill}>
            <Ionicons name="pulse" size={15} color="#10B981" />
            <Text style={styles.featureText}>Canlı Nabız</Text>
          </View>
          <View style={styles.featurePill}>
            <Ionicons name="timer-outline" size={15} color="#38BDF8" />
            <Text style={styles.featureText}>Odak Sayacı</Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 22,
  },
  brandBox: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoCircle: {
    width: 74,
    height: 74,
    borderRadius: 24,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 6,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 9,
  },
  tabBtnActive: {
    backgroundColor: '#334155',
  },
  tabText: {
    color: '#94A3B8',
    fontWeight: '600',
    fontSize: 14,
  },
  tabTextActive: {
    color: '#F8FAFC',
  },
  field: {
    marginBottom: 14,
  },
  label: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 12,
    height: 48,
    gap: 8,
  },
  input: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 15,
  },
  forgotLink: {
    alignSelf: 'flex-end',
    marginBottom: 12,
    marginTop: -4,
  },
  forgotLinkText: {
    color: '#F59E0B',
    fontSize: 13,
    fontWeight: '600',
  },
  resetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  resetTitle: {
    color: '#F8FAFC',
    fontSize: 19,
    fontWeight: '800',
  },
  resetInfo: {
    color: '#94A3B8',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
  },
  submitBtn: {
    marginTop: 8,
    backgroundColor: '#F59E0B',
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitText: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 15,
  },
  backToLoginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 16,
    paddingVertical: 6,
  },
  backToLoginText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  featureStrip: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 22,
  },
  featurePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  featureText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
  },
});