import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { loginAccount, registerAccount } from '../services/authService';

type AuthMode = 'login' | 'register';
type FocusedAuthField = 'fullName' | 'nik' | 'email' | 'password' | null;

interface AuthModalProps {
  visible: boolean;
  reasonMessage?: string | null;
  initialMode?: AuthMode;
  onClose: () => void;
  onAuthSuccess?: () => void;
}

const PLACEHOLDER_COLOR = '#85948E';
const CLOSE_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };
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
    initialMode = 'login',
    onClose,
    onAuthSuccess,
  }: AuthModalProps) => {
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const isLandscape = width > height;
    const isCenteredDialog = isLandscape || width >= 640;

    const [mode, setMode] = useState<AuthMode>(initialMode);
    const [fullName, setFullName] = useState('');
    const [nik, setNik] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [focusedField, setFocusedField] = useState<FocusedAuthField>(null);

    const modalOpacity = useSharedValue(0);
    const modalScale = useSharedValue(0.94);
    const modalTranslateY = useSharedValue(24);

    useEffect(() => {
      if (visible) {
        setMode(initialMode);
        setErrorMessage(null);
        modalOpacity.value = 0;
        modalScale.value = 0.94;
        modalTranslateY.value = 24;

        modalOpacity.value = withTiming(1, {
          duration: 210,
          easing: Easing.out(Easing.cubic),
        });
        modalScale.value = withSpring(1, {
          damping: 18,
          stiffness: 240,
          mass: 0.8,
        });
        modalTranslateY.value = withSpring(0, {
          damping: 20,
          stiffness: 240,
          mass: 0.8,
        });
      } else {
        modalOpacity.value = 0;
        modalScale.value = 0.94;
        modalTranslateY.value = 24;
        setFocusedField(null);
      }

      return () => {
        cancelAnimation(modalOpacity);
        cancelAnimation(modalScale);
        cancelAnimation(modalTranslateY);
      };
    }, [initialMode, modalOpacity, modalScale, modalTranslateY, visible]);

    const modalAnimatedStyle = useAnimatedStyle(() => ({
      opacity: modalOpacity.value,
      transform: [
        { translateY: modalTranslateY.value },
        { scale: modalScale.value },
      ],
    }));

    const overlayStyle = useMemo(
      () => [styles.overlay, isCenteredDialog && styles.overlayCentered],
      [isCenteredDialog]
    );

    const cardDimensionsStyle = useMemo<ViewStyle>(() => {
      const horizontalSafe = Math.max(insets.left + insets.right, 32);
      return {
        width: isCenteredDialog ? Math.min(width - horizontalSafe, 520) : width,
        maxHeight: Math.round(height * (isLandscape ? 0.92 : 0.9)),
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: Math.max(insets.bottom, 16),
      };
    }, [height, insets.bottom, insets.left, insets.right, isCenteredDialog, isLandscape, width]);

    const scrollContentStyle = useMemo(
      () => [
        styles.scrollContent,
        { paddingBottom: Math.max(insets.bottom + 12, 20) },
      ],
      [insets.bottom]
    );

    const handleSelectLogin = useCallback(() => {
      setMode('login');
      setErrorMessage(null);
    }, []);

    const handleSelectRegister = useCallback(() => {
      setMode('register');
      setErrorMessage(null);
    }, []);

    const handleFocusName = useCallback(() => setFocusedField('fullName'), []);
    const handleFocusNik = useCallback(() => setFocusedField('nik'), []);
    const handleFocusEmail = useCallback(() => setFocusedField('email'), []);
    const handleFocusPassword = useCallback(() => setFocusedField('password'), []);
    const handleBlurField = useCallback(() => setFocusedField(null), []);

    const handleSubmit = useCallback(async () => {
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
              ? 'Pendaftaran akun gagal. Periksa data Anda.'
              : 'Gagal masuk ke akun. Periksa email dan kata sandi.'
          )
        );
      } finally {
        setIsSubmitting(false);
      }
    }, [email, fullName, mode, nik, onAuthSuccess, onClose, password]);

    const loginTabA11yState = useMemo(
      () => ({ selected: mode === 'login' }),
      [mode]
    );
    const registerTabA11yState = useMemo(
      () => ({ selected: mode === 'register' }),
      [mode]
    );
    const submitA11yState = useMemo(
      () => ({ disabled: isSubmitting, busy: isSubmitting }),
      [isSubmitting]
    );

    return (
      <Modal
        visible={visible}
        animationType="none"
        transparent={true}
        statusBarTranslucent={true}
        onRequestClose={onClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
          style={overlayStyle}
        >
          <Animated.View
            style={[
              styles.modalCard,
              isCenteredDialog && styles.modalCardCentered,
              cardDimensionsStyle,
              modalAnimatedStyle,
            ]}
          >
            <View style={styles.dragHandle} />

            <View style={styles.header}>
              <View style={styles.headerTitleGroup}>
                <Text style={styles.title}>Akun Pelapor</Text>
                <Text style={styles.subtitle}>
                  Masuk atau daftarkan akun dengan NIK terenkripsi
                </Text>
              </View>

              <TouchableOpacity
                onPress={onClose}
                style={styles.closeButton}
                activeOpacity={0.75}
                hitSlop={CLOSE_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Tutup halaman akun"
              >
                <Text style={styles.closeIcon}>×</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={scrollContentStyle}
            >
              {reasonMessage && (
                <View style={styles.reasonBanner}>
                  <Text style={styles.reasonText}>{reasonMessage}</Text>
                </View>
              )}

              <View style={styles.tabTrack}>
                <TouchableOpacity
                  style={[
                    styles.tabButton,
                    mode === 'login' && styles.tabButtonActive,
                  ]}
                  onPress={handleSelectLogin}
                  activeOpacity={0.85}
                  hitSlop={BUTTON_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel="Tab Masuk"
                  accessibilityState={loginTabA11yState}
                >
                  <Text
                    style={[
                      styles.tabText,
                      mode === 'login' && styles.tabTextActive,
                    ]}
                  >
                    Masuk
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.tabButton,
                    mode === 'register' && styles.tabButtonActive,
                  ]}
                  onPress={handleSelectRegister}
                  activeOpacity={0.85}
                  hitSlop={BUTTON_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel="Tab Daftar Akun"
                  accessibilityState={registerTabA11yState}
                >
                  <Text
                    style={[
                      styles.tabText,
                      mode === 'register' && styles.tabTextActive,
                    ]}
                  >
                    Daftar Akun
                  </Text>
                </TouchableOpacity>
              </View>

              {errorMessage && (
                <View style={styles.errorBox} accessibilityRole="alert">
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              )}

              {mode === 'register' && (
                <>
                  <View style={styles.fieldSection}>
                    <Text style={styles.label}>Nama Lengkap</Text>
                    <TextInput
                      style={[
                        styles.input,
                        focusedField === 'fullName' && styles.inputFocused,
                      ]}
                      placeholder="Masukkan nama lengkap Anda"
                      placeholderTextColor={PLACEHOLDER_COLOR}
                      value={fullName}
                      onChangeText={setFullName}
                      onFocus={handleFocusName}
                      onBlur={handleBlurField}
                      accessibilityLabel="Input nama lengkap pelapor"
                    />
                  </View>

                  <View style={styles.fieldSection}>
                    <Text style={styles.label}>NIK (16 Digit Angka)</Text>
                    <TextInput
                      style={[
                        styles.input,
                        focusedField === 'nik' && styles.inputFocused,
                      ]}
                      placeholder="Masukkan 16 digit NIK Anda"
                      placeholderTextColor={PLACEHOLDER_COLOR}
                      keyboardType="numeric"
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
                  placeholder="Minimal 6 karakter"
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
                  styles.submitButton,
                  isSubmitting && styles.submitButtonDisabled,
                ]}
                onPress={() => {
                  void handleSubmit();
                }}
                disabled={isSubmitting}
                activeOpacity={0.85}
                hitSlop={BUTTON_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel={
                  mode === 'register' ? 'Daftar dan masuk akun' : 'Masuk ke akun'
                }
                accessibilityState={submitA11yState}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitButtonText}>
                    {mode === 'register' ? 'Daftar & Masuk' : 'Masuk'}
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }
);

AuthModal.displayName = 'AuthModal';

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    zIndex: 9999,
    elevation: 24,
    backgroundColor: 'rgba(30, 41, 37, 0.42)',
    justifyContent: 'flex-end',
  },
  overlayCentered: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: '#DCE5E1',
    shadowColor: '#1E2925',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 24,
  },
  modalCardCentered: {
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#DCE5E1',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
  },
  dragHandle: {
    width: 42,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#CBD5D1',
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 12,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EFF4F2',
  },
  headerTitleGroup: {
    flex: 1,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: '#1E2925',
  },
  subtitle: {
    fontSize: 12,
    color: '#64746F',
    marginTop: 2,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EFF4F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    fontSize: 22,
    lineHeight: 24,
    color: '#1E2925',
    fontWeight: '600',
  },
  scrollContent: {
    gap: 14,
  },
  reasonBanner: {
    backgroundColor: '#EFF4F2',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  reasonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#235347',
    lineHeight: 18,
  },
  tabTrack: {
    flexDirection: 'row',
    backgroundColor: '#F6F8F7',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    borderRadius: 14,
    padding: 4,
    gap: 6,
  },
  tabButton: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonActive: {
    backgroundColor: '#2F6F5E',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64746F',
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  errorBox: {
    backgroundColor: '#FDF2F2',
    borderWidth: 1,
    borderColor: '#F4D0D0',
    borderRadius: 12,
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
    height: 46,
    backgroundColor: '#F6F8F7',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#1E2925',
  },
  inputFocused: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#2F6F5E',
  },
  helperText: {
    fontSize: 11,
    color: '#64746F',
    marginTop: 5,
  },
  submitButton: {
    width: '100%',
    height: 50,
    borderRadius: 14,
    backgroundColor: '#2F6F5E',
    borderWidth: 1,
    borderColor: '#235347',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    shadowColor: '#235347',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: {
    opacity: 0.65,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});
