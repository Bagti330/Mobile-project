import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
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
import * as ImagePicker from 'expo-image-picker';

import { useAuthStore } from '../store/useAuthStore';
import { requestCameraPermission } from '../services/permissions';
import {
  getAccountInitials,
  logoutAccount,
  maskNik,
  uploadAndSaveProfileAvatar,
} from '../services/authService';

interface AccountModalProps {
  visible: boolean;
  onClose: () => void;
  onLoggedOut?: () => void;
}

const CLOSE_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };
const BUTTON_HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

const extractErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
};

export const AccountModal = React.memo(
  ({ visible, onClose, onLoggedOut }: AccountModalProps) => {
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const isLandscape = width > height;
    const isCenteredDialog = isLandscape || width >= 640;

    const userId = useAuthStore((state) => state.userId);
    const reporterName = useAuthStore((state) => state.reporterName);
    const email = useAuthStore((state) => state.email);
    const nik = useAuthStore((state) => state.nik);
    const avatarUri = useAuthStore((state) => state.avatarUri);

    const [isUpdatingPhoto, setIsUpdatingPhoto] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [avatarVersion, setAvatarVersion] = useState(0);
    const [statusError, setStatusError] = useState<string | null>(null);

    const modalOpacity = useSharedValue(0);
    const modalScale = useSharedValue(0.94);
    const modalTranslateY = useSharedValue(24);

    useEffect(() => {
      if (visible) {
        setStatusError(null);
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
      }

      return () => {
        cancelAnimation(modalOpacity);
        cancelAnimation(modalScale);
        cancelAnimation(modalTranslateY);
      };
    }, [modalOpacity, modalScale, modalTranslateY, visible]);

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

    const initials = useMemo(
      () => getAccountInitials(reporterName),
      [reporterName]
    );

    const maskedNikText = useMemo(() => maskNik(nik), [nik]);

    const handlePickAvatar = useCallback(
      async (useCamera: boolean) => {
        setStatusError(null);
        try {
          if (useCamera) {
            const granted = await requestCameraPermission();
            if (!granted) {
              return;
            }
          }

          const result = useCamera
            ? await ImagePicker.launchCameraAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.7,
              })
            : await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.7,
              });

          if (result.canceled || !result.assets?.length) {
            return;
          }

          setIsUpdatingPhoto(true);
          await uploadAndSaveProfileAvatar({
            userId,
            localUri: result.assets[0].uri,
          });
          setAvatarVersion((prev) => prev + 1);
        } catch (error: unknown) {
          setStatusError(
            extractErrorMessage(
              error,
              'Gagal memperbarui foto profil. Silakan coba lagi.'
            )
          );
        } finally {
          setIsUpdatingPhoto(false);
        }
      },
      [userId]
    );

    const handleTakePhoto = useCallback(() => {
      void handlePickAvatar(true);
    }, [handlePickAvatar]);

    const handleSelectGallery = useCallback(() => {
      void handlePickAvatar(false);
    }, [handlePickAvatar]);

    const executeLogout = useCallback(async () => {
      setIsLoggingOut(true);
      setStatusError(null);
      try {
        await logoutAccount();
        onClose();
        onLoggedOut?.();
      } catch (error: unknown) {
        setStatusError(
          extractErrorMessage(error, 'Gagal keluar dari akun.')
        );
      } finally {
        setIsLoggingOut(false);
      }
    }, [onClose, onLoggedOut]);

    const handleConfirmLogout = useCallback(() => {
      if (Platform.OS === 'web') {
        void executeLogout();
        return;
      }

      Alert.alert(
        'Keluar Akun',
        'Apakah Anda yakin ingin keluar dari akun pelapor ini?',
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Keluar',
            style: 'destructive',
            onPress: () => {
              void executeLogout();
            },
          },
        ]
      );
    }, [executeLogout]);

    const photoBusyA11yState = useMemo(
      () => ({ disabled: isUpdatingPhoto, busy: isUpdatingPhoto }),
      [isUpdatingPhoto]
    );

    return (
      <Modal
        visible={visible}
        animationType="none"
        transparent={true}
        statusBarTranslucent={true}
        onRequestClose={onClose}
      >
        <View style={overlayStyle}>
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
                <Text style={styles.title}>Profil Akun</Text>
                <Text style={styles.subtitle}>
                  Kelola foto profil dan identitas pelapor
                </Text>
              </View>

              <TouchableOpacity
                onPress={onClose}
                style={styles.closeButton}
                activeOpacity={0.75}
                hitSlop={CLOSE_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Tutup profil akun"
              >
                <Text style={styles.closeIcon}>×</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={scrollContentStyle}
            >
              <View style={styles.avatarSection}>
                <View style={styles.avatarCircle}>
                  {avatarUri ? (
                    <Image
                      key={`${avatarUri}-${avatarVersion}`}
                      source={{ uri: avatarUri }}
                      style={styles.avatarImage}
                      accessibilityLabel="Foto profil pelapor"
                    />
                  ) : (
                    <Text style={styles.avatarInitials}>{initials}</Text>
                  )}

                  {isUpdatingPhoto && (
                    <View style={styles.avatarLoadingOverlay}>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    </View>
                  )}
                </View>

                <Text style={styles.profileName}>
                  {reporterName ?? 'Pelapor Warga'}
                </Text>
                <Text style={styles.profileEmail}>
                  {email ?? 'Sesi Lokal Terenkripsi'}
                </Text>

                <View style={styles.photoActionRow}>
                  <TouchableOpacity
                    style={styles.photoButton}
                    onPress={handleTakePhoto}
                    disabled={isUpdatingPhoto}
                    activeOpacity={0.8}
                    hitSlop={BUTTON_HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel="Ambil foto profil menggunakan kamera"
                    accessibilityState={photoBusyA11yState}
                  >
                    <Text style={styles.photoButtonText}>Ambil Foto</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.photoButton}
                    onPress={handleSelectGallery}
                    disabled={isUpdatingPhoto}
                    activeOpacity={0.8}
                    hitSlop={BUTTON_HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel="Pilih foto profil dari galeri"
                    accessibilityState={photoBusyA11yState}
                  >
                    <Text style={styles.photoButtonText}>Pilih Galeri</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {statusError && (
                <View style={styles.errorBox} accessibilityRole="alert">
                  <Text style={styles.errorText}>{statusError}</Text>
                </View>
              )}

              <View style={styles.infoCard}>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Nama Lengkap</Text>
                  <Text style={styles.infoValue}>
                    {reporterName ?? 'Pelapor Warga'}
                  </Text>
                </View>

                <View style={styles.infoDivider} />

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Email</Text>
                  <Text style={styles.infoValue}>
                    {email ?? 'Akun Lokal Perangkat'}
                  </Text>
                </View>

                <View style={styles.infoDivider} />

                <View style={styles.infoRow}>
                  <View style={styles.nikHeaderRow}>
                    <Text style={styles.infoLabel}>Identitas Kependudukan</Text>
                    <View style={styles.nikStatusBadge}>
                      <Text style={styles.nikStatusText}>
                        NIK Terdaftar & Terenkripsi
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.nikMaskedValue}>{maskedNikText}</Text>
                </View>
              </View>

              <TouchableOpacity
                style={[
                  styles.logoutButton,
                  isLoggingOut && styles.logoutButtonDisabled,
                ]}
                onPress={handleConfirmLogout}
                disabled={isLoggingOut}
                activeOpacity={0.85}
                hitSlop={BUTTON_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Keluar dari akun pelapor"
              >
                {isLoggingOut ? (
                  <ActivityIndicator size="small" color="#C94A4A" />
                ) : (
                  <Text style={styles.logoutButtonText}>Keluar Akun</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    );
  }
);

AccountModal.displayName = 'AccountModal';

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
  avatarSection: {
    alignItems: 'center',
    gap: 6,
  },
  avatarCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#EFF4F2',
    borderWidth: 2,
    borderColor: '#DCE5E1',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 4,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitials: {
    fontSize: 30,
    fontWeight: '700',
    color: '#2F6F5E',
  },
  avatarLoadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(30, 41, 37, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E2925',
  },
  profileEmail: {
    fontSize: 13,
    color: '#64746F',
    marginBottom: 8,
  },
  photoActionRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  photoButton: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#EFF4F2',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2F6F5E',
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
  },
  infoCard: {
    backgroundColor: '#F6F8F7',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  infoRow: {
    gap: 4,
  },
  infoDivider: {
    height: 1,
    backgroundColor: '#DCE5E1',
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64746F',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E2925',
  },
  nikHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  nikStatusBadge: {
    backgroundColor: '#EFF4F2',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  nikStatusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2F6F5E',
  },
  nikMaskedValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#235347',
    letterSpacing: 0.6,
    marginTop: 2,
  },
  logoutButton: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FDF2F2',
    borderWidth: 1,
    borderColor: '#F4D0D0',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  logoutButtonDisabled: {
    opacity: 0.6,
  },
  logoutButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#C94A4A',
  },
});
