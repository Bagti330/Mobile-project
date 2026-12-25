import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
  type ImageStyle,
  type ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { loginAccount, registerAccount } from '../services/authService';
import { HeaderLeafBackdrop, WelcomeLeafBackdrop } from './AuthLeafDecor';

export type AuthMode = 'welcome' | 'login' | 'register';

type FocusedAuthField = 'fullName' | 'nik' | 'email' | 'password' | null;

interface AuthModalProps {
  visible: boolean;
  reasonMessage?: string | null;
  initialMode?: AuthMode;
  onClose: () => void;
  onAuthSuccess?: () => void;
}

const EARTH_HERO_IMAGE = require('../../assets/images/earth-hero.png') as ImageSourcePropType;

const WELCOME_GRADIENT_COLORS = ['#4E856B', '#2F6F5E', '#1B4337'] as const;
const HEADER_GRADIENT_COLORS = ['#3F7A61', '#2B5E4E'] as const;

const PLACEHOLDER_COLOR = '#85948E';
const ICON_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };
const BUTTON_HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

const extractErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
};

export const AuthModal = React.memo(
  ({
    visible,
    reasonMessage = null,
    initialMode = 'welcome',
    onClose,
    onAuthSuccess,
  }: AuthModalProps) => {
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const isLandscape = width > height;
    const isWideDesktop = width >= 720;

    const [mode, setMode] = useState<AuthMode>(initialMode);
    const [fullName, setFullName] = useState('');
    const [nik, setNik] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [focusedField, setFocusedField] = useState<FocusedAuthField>(null);

    const screenOpacity = useSharedValue(visible ? 1 : 0);
    const screenTranslateY = useSharedValue(visible ? 0 : 18);

    useEffect(() => {
      if (visible) {
        setMode(initialMode);
        setErrorMessage(null);
        setFocusedField(null);
      } else {
        setFocusedField(null);
      }
    }, [initialMode, visible]);

    useEffect(() => {
      if (visible) {
        screenOpacity.value = withTiming(1, {
          duration: 240,
          easing: Easing.out(Easing.cubic),
        });
        screenTranslateY.value = withTiming(0, {
          duration: 260,
          easing: Easing.out(Easing.cubic),
        });
      } else {
        screenOpacity.value = 0;
        screenTranslateY.value = 18;
      }

      return () => {
        cancelAnimation(screenOpacity);
        cancelAnimation(screenTranslateY);
      };
    }, [screenOpacity, screenTranslateY, visible]);

    const animatedContainerStyle = useAnimatedStyle(() => ({
      opacity: screenOpacity.value,
      transform: [{ translateY: screenTranslateY.value }],
    }));

    const modalFrameStyle = useMemo<ViewStyle>(() => {
      if (isWideDesktop) {
        return {
          width: Math.min(width - 48, 460),
          height: Math.min(Math.round(height * 0.9), 780),
          borderRadius: 30,
          overflow: 'hidden',
        };
      }
      return {
        flex: 1,
        width: '100%',
        height: '100%',
      };
    }, [height, isWideDesktop, width]);

    const topInsetPadding = isWideDesktop ? 18 : Math.max(insets.top + 10, 18);
    const bottomInsetPadding = isWideDesktop ? 24 : Math.max(insets.bottom + 20, 26);

    const welcomePaddingStyle = useMemo<ViewStyle>(
      () => ({
        paddingTop: topInsetPadding,
        paddingBottom: bottomInsetPadding,
        paddingHorizontal: Math.max(insets.left + 24, insets.right + 24, 24),
      }),
      [bottomInsetPadding, insets.left, insets.right, topInsetPadding]
    );

    const formHeaderStyle = useMemo<ViewStyle>(() => {
      const targetHeight = isWideDesktop
        ? 252
        : isLandscape
          ? Math.max(Math.round(height * 0.38), 182)
          : Math.max(Math.round(height * 0.35), 258);
      return {
        minHeight: targetHeight,
        paddingTop: topInsetPadding,
        paddingBottom: 38,
        paddingHorizontal: Math.max(insets.left + 22, insets.right + 22, 22),
      };
    }, [height, insets.left, insets.right, isLandscape, isWideDesktop, topInsetPadding]);

    const headerHeroSizeStyle = useMemo<ImageStyle>(() => {
      const size = isLandscape && !isWideDesktop ? 118 : 152;
      return {
        width: size,
        height: size,
      };
    }, [isLandscape, isWideDesktop]);

    const headerHeroHaloStyle = useMemo<ViewStyle>(() => {
      const haloSize = isLandscape && !isWideDesktop ? 128 : 164;
      return {
        width: haloSize,
        height: haloSize,
        borderRadius: haloSize / 2,
      };
    }, [isLandscape, isWideDesktop]);

    const formScrollContentStyle = useMemo<ViewStyle>(
      () => ({
        paddingHorizontal: Math.max(insets.left + 24, insets.right + 24, 24),
        paddingTop: 26,
        paddingBottom: bottomInsetPadding + 12,
        gap: 14,
      }),
      [bottomInsetPadding, insets.left, insets.right]
    );

    const handleGoToWelcome = useCallback(() => {
      setMode('welcome');
      setErrorMessage(null);
      setFocusedField(null);
    }, []);

    const handleGoToLogin = useCallback(() => {
      setMode('login');
      setErrorMessage(null);
      setFocusedField(null);
    }, []);

    const handleGoToRegister = useCallback(() => {
      setMode('register');
      setErrorMessage(null);
      setFocusedField(null);
    }, []);

    const handleFocusName = useCallback(() => setFocusedField('fullName'), []);
    const handleFocusNik = useCallback(() => setFocusedField('nik'), []);
    const handleFocusEmail = useCallback(() => setFocusedField('email'), []);
    const handleFocusPassword = useCallback(() => setFocusedField('password'), []);
    const handleBlurField = useCallback(() => setFocusedField(null), []);

    const handleSubmit = useCallback(async () => {
      if (mode === 'welcome') {
        return;
      }

      setErrorMessage(null);
      setIsSubmitting(true);

      try {
        if (mode === 'register') {
          await registerAccount({
            fullName,
            nik,
            email,
            password,
          });
        } else {
          await loginAccount({
            email,
            password,
          });
        }

        setPassword('');
        setErrorMessage(null);
        onClose();
        onAuthSuccess?.();
      } catch (error: unknown) {
        setErrorMessage(
          extractErrorMessage(
            error,
            mode === 'register'
              ? 'Pendaftaran akun gagal. Periksa kembali data Anda.'
              : 'Gagal masuk ke akun. Periksa email dan kata sandi Anda.'
          )
        );
      } finally {
        setIsSubmitting(false);
      }
    }, [email, fullName, mode, nik, onAuthSuccess, onClose, password]);

    const submitA11yState = useMemo(
      () => ({ disabled: isSubmitting, busy: isSubmitting }),
      [isSubmitting]
    );

    const isRegisterMode = mode === 'register';

    return (
      <Modal
        visible={visible}
        animationType="none"
        transparent={true}
        statusBarTranslucent={true}
        onRequestClose={onClose}
      >
        <View style={[styles.backdrop, isWideDesktop && styles.backdropCentered]}>
          <StatusBar style="light" animated />

          <Animated.View
            style={[styles.modalShell, modalFrameStyle, animatedContainerStyle]}
          >
            {mode === 'welcome' ? (
              <LinearGradient
                colors={WELCOME_GRADIENT_COLORS}
                start={{ x: 0.2, y: 0 }}
                end={{ x: 0.85, y: 1 }}
                style={[styles.welcomeContainer, welcomePaddingStyle]}
              >
                <WelcomeLeafBackdrop />

                <View style={styles.welcomeTopBar}>
                  <View style={styles.topActionSpacer} />
                  <Text style={styles.welcomeBrandText}>Civic Pulse</Text>
                  <TouchableOpacity
                    onPress={onClose}
                    style={styles.topCircleButton}
                    activeOpacity={0.78}
                    hitSlop={ICON_HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel="Tutup halaman akun"
                  >
                    <Text style={styles.topCircleButtonText}>×</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView
                  contentContainerStyle={styles.welcomeScrollBody}
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.heroArtworkStage}>
                    <View style={styles.heroGlowOuter} />
                    <View style={styles.heroGlowInner} />
                    <Image
                      source={EARTH_HERO_IMAGE}
                      style={styles.welcomeHeroImage}
                      resizeMode="contain"
                      accessibilityLabel="Ilustrasi bumi Civic Pulse"
                    />
                  </View>

                  <Text style={styles.welcomeTitle}>Civic Pulse</Text>
                  <Text style={styles.welcomeSubtitle}>
                    Bantu pantau, laporkan, dan jaga lingkungan kita bersama
                  </Text>
                </ScrollView>

                <View style={styles.welcomeFooter}>
                  {reasonMessage && (
                    <View style={styles.welcomeReasonPill}>
                      <Text style={styles.welcomeReasonText}>{reasonMessage}</Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={styles.coralPillButton}
                    onPress={handleGoToRegister}
                    activeOpacity={0.86}
                    hitSlop={BUTTON_HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel="Buka halaman Daftar Akun"
                  >
                    <Text style={styles.coralPillButtonText}>Daftar Akun</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.sageOutlinePillButton}
                    onPress={handleGoToLogin}
                    activeOpacity={0.86}
                    hitSlop={BUTTON_HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel="Buka halaman Masuk"
                  >
                    <Text style={styles.sageOutlinePillButtonText}>Masuk</Text>
                  </TouchableOpacity>
                </View>
              </LinearGradient>
            ) : (
              <View style={styles.formScreenRoot}>
                <LinearGradient
                  colors={HEADER_GRADIENT_COLORS}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.formHeader, formHeaderStyle]}
                >
                  <HeaderLeafBackdrop />

                  <View style={styles.formHeaderNavRow}>
                    <TouchableOpacity
                      onPress={handleGoToWelcome}
                      style={styles.topCircleButton}
                      activeOpacity={0.78}
                      hitSlop={ICON_HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel="Kembali ke halaman selamat datang"
                    >
                      <Text style={styles.backIconText}>{'<'}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={onClose}
                      style={styles.topCircleButton}
                      activeOpacity={0.78}
                      hitSlop={ICON_HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel="Tutup halaman akun"
                    >
                      <Text style={styles.topCircleButtonText}>×</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.formHeaderContentRow}>
                    <View style={styles.formHeaderTextColumn}>
                      <Text style={styles.formHeaderTitle}>
                        {isRegisterMode ? 'Daftar akun\nbaru' : 'Masuk ke\nakun Anda'}
                      </Text>
                      <Text style={styles.formHeaderSubtitle}>
                        {isRegisterMode
                          ? 'Gabung bersama pelapor Civic Pulse!'
                          : 'Selamat datang kembali!'}
                      </Text>
                    </View>

                    <View style={styles.headerHeroStage}>
                      <View
                        pointerEvents="none"
                        style={[styles.headerHeroHalo, headerHeroHaloStyle]}
                      />
                      <Image
                        source={EARTH_HERO_IMAGE}
                        style={headerHeroSizeStyle}
                        resizeMode="contain"
                        accessibilityLabel="Ilustrasi bumi Civic Pulse"
                      />
                    </View>
                  </View>
                </LinearGradient>

                <KeyboardAvoidingView
                  behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                  keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
                  style={styles.curvedFormSheet}
                >
                  <ScrollView
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={formScrollContentStyle}
                  >
                    {reasonMessage && (
                      <View style={styles.formReasonBanner}>
                        <Text style={styles.formReasonText}>{reasonMessage}</Text>
                      </View>
                    )}

                    {errorMessage && (
                      <View style={styles.errorBox} accessibilityRole="alert">
                        <Text style={styles.errorText}>{errorMessage}</Text>
                      </View>
                    )}

                    {isRegisterMode && (
                      <>
                        <View style={styles.fieldSection}>
                          <Text style={styles.label}>Nama Lengkap</Text>
                          <TextInput
                            style={[
                              styles.input,
                              focusedField === 'fullName' && styles.inputFocused,
                            ]}
                            placeholder="Nama lengkap Anda"
                            placeholderTextColor={PLACEHOLDER_COLOR}
                            value={fullName}
                            onChangeText={setFullName}
                            onFocus={handleFocusName}
                            onBlur={handleBlurField}
                            accessibilityLabel="Input nama lengkap pelapor"
                          />
                        </View>

                        <View style={styles.fieldSection}>
                          <Text style={styles.label}>NIK Pelapor (16 digit)</Text>
                          <TextInput
                            style={[
                              styles.input,
                              focusedField === 'nik' && styles.inputFocused,
                            ]}
                            placeholder="Masukkan 16 digit NIK"
                            placeholderTextColor={PLACEHOLDER_COLOR}
                            keyboardType="number-pad"
                            maxLength={16}
                            value={nik}
                            onChangeText={setNik}
                            onFocus={handleFocusNik}
                            onBlur={handleBlurField}
                            accessibilityLabel="Input 16 digit NIK pendaftaran"
                          />
                          <Text style={styles.helperText}>
                            Disimpan terenkripsi di perangkat dan tidak ditampilkan di laporan publik.
                          </Text>
                        </View>
                      </>
                    )}

                    <View style={styles.fieldSection}>
                      <Text style={styles.label}>Email</Text>
                      <TextInput
                        style={[
                          styles.input,
                          focusedField === 'email' && styles.inputFocused,
                        ]}
                        placeholder="nama@email.com"
                        placeholderTextColor={PLACEHOLDER_COLOR}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        value={email}
                        onChangeText={setEmail}
                        onFocus={handleFocusEmail}
                        onBlur={handleBlurField}
                        accessibilityLabel="Input alamat email"
                      />
                    </View>

                    <View style={styles.fieldSection}>
                      <Text style={styles.label}>Kata Sandi</Text>
                      <TextInput
                        style={[
                          styles.input,
                          focusedField === 'password' && styles.inputFocused,
                        ]}
                        placeholder={
                          isRegisterMode
                            ? 'Minimal 6 karakter'
                            : 'Masukkan kata sandi'
                        }
                        placeholderTextColor={PLACEHOLDER_COLOR}
                        secureTextEntry={true}
                        autoCapitalize="none"
                        value={password}
                        onChangeText={setPassword}
                        onFocus={handleFocusPassword}
                        onBlur={handleBlurField}
                        accessibilityLabel="Input kata sandi akun"
                      />
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.coralPillButton,
                        styles.submitSpacing,
                        isSubmitting && styles.buttonDisabled,
                      ]}
                      onPress={() => {
                        void handleSubmit();
                      }}
                      disabled={isSubmitting}
                      activeOpacity={0.86}
                      hitSlop={BUTTON_HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isRegisterMode
                          ? 'Daftar sekarang'
                          : 'Masuk ke akun'
                      }
                      accessibilityState={submitA11yState}
                    >
                      {isSubmitting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.coralPillButtonText}>
                          {isRegisterMode ? 'Daftar Sekarang' : 'Masuk'}
                        </Text>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.switchModeLink}
                      onPress={isRegisterMode ? handleGoToLogin : handleGoToRegister}
                      activeOpacity={0.75}
                      hitSlop={BUTTON_HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isRegisterMode
                          ? 'Pindah ke halaman Masuk'
                          : 'Pindah ke halaman Daftar Akun'
                      }
                    >
                      <Text style={styles.switchModePrompt}>
                        {isRegisterMode ? 'Sudah punya akun? ' : 'Belum punya akun? '}
                        <Text style={styles.switchModeAccent}>
                          {isRegisterMode ? 'Masuk' : 'Daftar'}
                        </Text>
                      </Text>
                    </TouchableOpacity>
                  </ScrollView>
                </KeyboardAvoidingView>
              </View>
            )}
          </Animated.View>
        </View>
      </Modal>
    );
  }
);

AuthModal.displayName = 'AuthModal';

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    zIndex: 9999,
    elevation: 24,
    backgroundColor: '#1B4337',
  },
  backdropCentered: {
    backgroundColor: 'rgba(20, 42, 35, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalShell: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 20,
    elevation: 24,
  },
  welcomeContainer: {
    flex: 1,
    justifyContent: 'space-between',
  },
  welcomeTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topActionSpacer: {
    width: 38,
    height: 38,
  },
  welcomeBrandText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  topCircleButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topCircleButtonText: {
    fontSize: 22,
    lineHeight: 24,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  backIconText: {
    fontSize: 18,
    lineHeight: 20,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  welcomeScrollBody: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
  },
  heroArtworkStage: {
    width: 260,
    height: 260,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  heroGlowOuter: {
    position: 'absolute',
    width: 256,
    height: 256,
    borderRadius: 128,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  heroGlowInner: {
    position: 'absolute',
    width: 204,
    height: 204,
    borderRadius: 102,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
  },
  welcomeHeroImage: {
    width: 220,
    height: 220,
  },
  welcomeTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  welcomeSubtitle: {
    fontSize: 14,
    lineHeight: 22,
    color: 'rgba(255, 255, 255, 0.86)',
    textAlign: 'center',
    marginTop: 10,
    maxWidth: 300,
  },
  welcomeFooter: {
    gap: 12,
    width: '100%',
  },
  welcomeReasonPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 2,
  },
  welcomeReasonText: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  coralPillButton: {
    width: '100%',
    height: 52,
    borderRadius: 999,
    backgroundColor: '#E07A52',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#8F3E1E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.26,
    shadowRadius: 10,
    elevation: 5,
  },
  coralPillButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  sageOutlinePillButton: {
    width: '100%',
    height: 52,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sageOutlinePillButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  formScreenRoot: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  formHeader: {
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  formHeaderNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    zIndex: 4,
  },
  formHeaderContentRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 2,
  },
  formHeaderTextColumn: {
    flex: 1,
    paddingRight: 8,
    paddingBottom: 14,
  },
  formHeaderTitle: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  formHeaderSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.86)',
    marginTop: 6,
  },
  headerHeroStage: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: -16,
    marginBottom: 8,
    marginRight: -2,
  },
  headerHeroHalo: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  curvedFormSheet: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    marginTop: -26,
    overflow: 'hidden',
  },
  formReasonBanner: {
    backgroundColor: '#EFF4F2',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  formReasonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#235347',
    lineHeight: 18,
  },
  errorBox: {
    backgroundColor: '#FDF2F2',
    borderWidth: 1,
    borderColor: '#F4D0D0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#C94A4A',
    lineHeight: 18,
  },
  fieldSection: {
    width: '100%',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E2925',
    marginBottom: 6,
  },
  input: {
    height: 48,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#1E2925',
  },
  inputFocused: {
    borderWidth: 1.5,
    borderColor: '#2F6F5E',
  },
  helperText: {
    fontSize: 11,
    color: '#64746F',
    marginTop: 5,
  },
  submitSpacing: {
    marginTop: 6,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  switchModeLink: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  switchModePrompt: {
    fontSize: 13,
    color: '#64746F',
  },
  switchModeAccent: {
    color: '#2F6F5E',
    fontWeight: '700',
  },
});
