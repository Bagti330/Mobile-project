import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
  Alert,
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
import * as FileSystem from 'expo-file-system/legacy';

import {
  ReportCategory,
  SeverityLevel,
} from '../types/report';

interface AddReportModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (
    title: string,
    category: ReportCategory,
    severity: SeverityLevel,
    description: string,
    nik: string,
    photoUri?: string
  ) => void;
}

interface OptionChipProps<T extends string> {
  value: T;
  isSelected: boolean;
  activeStyle: ViewStyle;
  accessibilityLabel: string;
  onSelect: (value: T) => void;
}

const REPORT_CATEGORIES: readonly ReportCategory[] = [
  'Bencana Alam',
  'Infrastruktur Rusak',
  'Fasilitas Publik',
];

const SEVERITY_LEVELS: readonly SeverityLevel[] = ['Tinggi', 'Sedang', 'Rendah'];

const CLOSE_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };
const CHIP_HIT_SLOP = { top: 6, bottom: 6, left: 4, right: 4 };
const BUTTON_HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

const OptionChipInner = <T extends string>({
  value,
  isSelected,
  activeStyle,
  accessibilityLabel,
  onSelect,
}: OptionChipProps<T>) => {
  const handlePress = useCallback(() => {
    onSelect(value);
  }, [onSelect, value]);

  const chipStyle = useMemo(
    () => [styles.chip, isSelected && activeStyle],
    [activeStyle, isSelected]
  );

  const labelStyle = useMemo(
    () => [styles.chipText, isSelected && styles.textWhite],
    [isSelected]
  );

  const accessibilityState = useMemo(() => ({ selected: isSelected }), [isSelected]);

  return (
    <TouchableOpacity
      style={chipStyle}
      onPress={handlePress}
      hitSlop={CHIP_HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
    >
      <Text style={labelStyle}>{value}</Text>
    </TouchableOpacity>
  );
};

const OptionChip = React.memo(OptionChipInner) as typeof OptionChipInner;

const saveEvidencePhoto = async (
  sourceUri: string
): Promise<string> => {
  if (Platform.OS === 'web') {
    return sourceUri;
  }

  const documentDirectory = FileSystem.documentDirectory;

  if (!documentDirectory) {
    throw new Error('Document directory tidak tersedia.');
  }

  const folder = `${documentDirectory}evidence/`;
  const folderInfo = await FileSystem.getInfoAsync(folder);

  if (!folderInfo.exists) {
    await FileSystem.makeDirectoryAsync(folder, {
      intermediates: true,
    });
  }

  const fileName = `evidence_${Date.now()}.jpg`;
  const destination = `${folder}${fileName}`;

  await FileSystem.copyAsync({
    from: sourceUri,
    to: destination,
  });

  return destination;
};

const getSeverityActiveStyle = (severity: SeverityLevel): ViewStyle => {
  if (severity === 'Tinggi') {
    return styles.bgRed;
  }
  if (severity === 'Sedang') {
    return styles.bgOrange;
  }
  return styles.chipActive;
};

export const AddReportModal = React.memo(
  ({
    visible,
    onClose,
    onSubmit,
  }: AddReportModalProps) => {
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const isLandscape = width > height;
    const isWideScreen = width >= 640;
    const isCenteredDialog = isLandscape || isWideScreen;

    const [nik, setNik] = useState('');
    const [title, setTitle] = useState('');
    const [category, setCategory] =
      useState<ReportCategory>('Bencana Alam');
    const [severity, setSeverity] =
      useState<SeverityLevel>('Sedang');
    const [description, setDescription] = useState('');
    const [photoUri, setPhotoUri] = useState<string | undefined>();
    const [isSaving, setIsSaving] = useState(false);

    const modalOpacity = useSharedValue(0);
    const modalScale = useSharedValue(0.92);
    const modalTranslateY = useSharedValue(24);

    useEffect(() => {
      if (visible) {
        modalOpacity.value = 0;
        modalScale.value = 0.92;
        modalTranslateY.value = 24;

        modalOpacity.value = withTiming(1, {
          duration: 220,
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
        modalScale.value = 0.92;
        modalTranslateY.value = 24;
      }

      return () => {
        cancelAnimation(modalOpacity);
        cancelAnimation(modalScale);
        cancelAnimation(modalTranslateY);
      };
    }, [visible, modalOpacity, modalScale, modalTranslateY]);

    const modalAnimatedStyle = useAnimatedStyle(() => ({
      opacity: modalOpacity.value,
      transform: [
        { translateY: modalTranslateY.value },
        { scale: modalScale.value },
      ],
    }));

    const overlayStyle = useMemo(
      () => [styles.modalOverlay, isCenteredDialog && styles.modalOverlayCentered],
      [isCenteredDialog]
    );

    const modalCardDimensions = useMemo<ViewStyle>(() => {
      const horizontalSafePadding = Math.max(insets.left + insets.right, 32);
      return {
        width: isCenteredDialog
          ? Math.min(width - horizontalSafePadding, 620)
          : width,
        maxHeight: Math.round(height * (isLandscape ? 0.88 : 0.9)),
        paddingHorizontal: isLandscape ? 18 : isWideScreen ? 24 : 20,
        paddingTop: isLandscape ? 14 : 20,
        paddingBottom: isCenteredDialog
          ? isLandscape
            ? 14
            : 20
          : Math.max(insets.bottom, 20),
      };
    }, [height, insets.bottom, insets.left, insets.right, isCenteredDialog, isLandscape, isWideScreen, width]);

    const previewImageStyle = useMemo(
      () => [styles.previewImage, { height: isLandscape ? 120 : 160 }],
      [isLandscape]
    );

    const textAreaStyle = useMemo(
      () => [styles.input, styles.textArea, { height: isLandscape ? 70 : 85 }],
      [isLandscape]
    );

    const submitButtonStyle = useMemo(
      () => [styles.submitButton, isSaving && styles.disabledButton],
      [isSaving]
    );

    const savingAccessibilityState = useMemo(
      () => ({ disabled: isSaving, busy: isSaving }),
      [isSaving]
    );

    const handlePickImage = useCallback(async (useCamera: boolean) => {
      try {
        if (useCamera) {
          const permission =
            await ImagePicker.requestCameraPermissionsAsync();

          if (!permission.granted) {
            Alert.alert(
              'Izin Ditolak',
              'Aplikasi memerlukan izin kamera untuk mengambil foto bukti laporan.'
            );

            return;
          }
        }

        const result = useCamera
          ? await ImagePicker.launchCameraAsync({
              allowsEditing: true,
              aspect: [4, 3],
              quality: 0.7,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ImagePicker.MediaTypeOptions.Images,
              allowsEditing: true,
              aspect: [4, 3],
              quality: 0.7,
            });

        if (result.canceled || !result.assets?.length) {
          return;
        }

        setIsSaving(true);

        const savedUri = await saveEvidencePhoto(
          result.assets[0].uri
        );

        setPhotoUri(savedUri);

        if (Platform.OS !== 'web') {
          Alert.alert(
            'Berhasil',
            'Foto bukti berhasil disimpan di penyimpanan aplikasi.'
          );
        }
      } catch (error: unknown) {
        console.error('Photo error:', error);

        Alert.alert(
          'Gagal',
          'Foto tidak dapat diambil atau disimpan.'
        );
      } finally {
        setIsSaving(false);
      }
    }, []);

    const handlePickCamera = useCallback(() => {
      void handlePickImage(true);
    }, [handlePickImage]);

    const handlePickGallery = useCallback(() => {
      void handlePickImage(false);
    }, [handlePickImage]);

    const handleRemovePhoto = useCallback(() => {
      setPhotoUri(undefined);
    }, []);

    const handleSubmit = useCallback(() => {
      if (!/^\d{16}$/.test(nik.trim())) {
        Alert.alert(
          'Validasi NIK',
          'Mohon masukkan 16 digit NIK yang valid.'
        );

        return;
      }

      if (!title.trim() || !description.trim()) {
        Alert.alert(
          'Form Belum Lengkap',
          'Mohon isi judul dan deskripsi laporan.'
        );

        return;
      }

      onSubmit(
        title.trim(),
        category,
        severity,
        description.trim(),
        nik.trim(),
        photoUri
      );

      setNik('');
      setTitle('');
      setCategory('Bencana Alam');
      setSeverity('Sedang');
      setDescription('');
      setPhotoUri(undefined);

      onClose();
    }, [category, description, nik, onClose, onSubmit, photoUri, severity, title]);

    return (
      <Modal
        visible={visible}
        animationType="none"
        transparent={true}
        onRequestClose={onClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 24 : 0}
          style={overlayStyle}
        >
          <Animated.View
            style={[
              styles.modalContent,
              isCenteredDialog && styles.modalContentCentered,
              modalCardDimensions,
              modalAnimatedStyle,
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Buat Laporan Baru
              </Text>

              <TouchableOpacity
                onPress={onClose}
                hitSlop={CLOSE_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Tutup formulir buat laporan"
              >
                <Text style={styles.closeIcon}>X</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollContent}
            >
              <View style={isLandscape ? styles.landscapeInputRow : undefined}>
                <View style={isLandscape ? styles.landscapeFieldColumn : undefined}>
                  <Text style={styles.label}>
                    NIK Pelapor (Terenkripsi Aman)
                  </Text>

                  <TextInput
                    style={styles.input}
                    placeholder="Masukkan 16 digit NIK Anda"
                    keyboardType="numeric"
                    maxLength={16}
                    value={nik}
                    onChangeText={setNik}
                    accessibilityLabel="Input 16 digit NIK pelapor"
                  />
                </View>

                <View style={isLandscape ? styles.landscapeFieldColumn : undefined}>
                  <Text style={styles.label}>
                    Judul Laporan
                  </Text>

                  <TextInput
                    style={styles.input}
                    placeholder="Contoh: Pohon Tumbang di Jl. Melati"
                    value={title}
                    onChangeText={setTitle}
                    accessibilityLabel="Input judul laporan"
                  />
                </View>
              </View>

              <Text style={styles.label}>
                Kategori
              </Text>

              <View style={styles.chipRow}>
                {REPORT_CATEGORIES.map((cat) => (
                  <OptionChip
                    key={cat}
                    value={cat}
                    isSelected={category === cat}
                    activeStyle={styles.chipActive}
                    accessibilityLabel={`Pilih kategori ${cat}`}
                    onSelect={setCategory}
                  />
                ))}
              </View>

              <Text style={styles.label}>
                Tingkat Bahaya
              </Text>

              <View style={styles.chipRow}>
                {SEVERITY_LEVELS.map((sev) => (
                  <OptionChip
                    key={sev}
                    value={sev}
                    isSelected={severity === sev}
                    activeStyle={getSeverityActiveStyle(sev)}
                    accessibilityLabel={`Pilih tingkat bahaya ${sev}`}
                    onSelect={setSeverity}
                  />
                ))}
              </View>

              <Text style={styles.label}>
                Foto Bukti Kejadian
              </Text>

              <View style={styles.photoActionRow}>
                <TouchableOpacity
                  style={styles.photoBtn}
                  onPress={handlePickCamera}
                  disabled={isSaving}
                  hitSlop={BUTTON_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel="Ambil foto bukti menggunakan kamera"
                  accessibilityState={savingAccessibilityState}
                >
                  <Text style={styles.photoBtnText}>
                    Ambil Foto
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.photoBtn}
                  onPress={handlePickGallery}
                  disabled={isSaving}
                  hitSlop={BUTTON_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel="Pilih foto bukti dari galeri"
                  accessibilityState={savingAccessibilityState}
                >
                  <Text style={styles.photoBtnText}>
                    Pilih Galeri
                  </Text>
                </TouchableOpacity>
              </View>

              {isSaving && (
                <Text style={styles.savingText}>
                  Menyimpan foto...
                </Text>
              )}

              {photoUri && (
                <View style={styles.previewContainer}>
                  <Image
                    source={{ uri: photoUri }}
                    style={previewImageStyle}
                    accessibilityLabel="Pratinjau foto bukti kejadian"
                  />

                  <Text style={styles.savedText}>
                    Foto berhasil disimpan
                  </Text>

                  <TouchableOpacity
                    style={styles.removePhotoBtn}
                    onPress={handleRemovePhoto}
                    hitSlop={BUTTON_HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel="Hapus foto bukti dari formulir"
                  >
                    <Text style={styles.removePhotoText}>
                      Hapus Foto dari Form
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              <Text style={styles.label}>
                Deskripsi Kejadian
              </Text>

              <TextInput
                style={textAreaStyle}
                placeholder="Jelaskan detail lokasi dan kondisi terkini..."
                multiline
                numberOfLines={4}
                value={description}
                onChangeText={setDescription}
                accessibilityLabel="Input deskripsi kejadian laporan"
              />

              <TouchableOpacity
                style={submitButtonStyle}
                onPress={handleSubmit}
                disabled={isSaving}
                activeOpacity={0.8}
                hitSlop={BUTTON_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Kirim laporan"
                accessibilityState={savingAccessibilityState}
              >
                <Text style={styles.submitButtonText}>
                  Kirim Laporan
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }
);

AddReportModal.displayName = 'AddReportModal';

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },

  modalOverlayCentered: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
  },

  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },

  modalContentCentered: {
    borderRadius: 20,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },

  scrollContent: {
    paddingBottom: 24,
  },

  landscapeInputRow: {
    flexDirection: 'row',
    gap: 12,
  },

  landscapeFieldColumn: {
    flex: 1,
  },

  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0f172a',
  },

  closeIcon: {
    fontSize: 18,
    color: '#94a3b8',
    fontWeight: 'bold',
  },

  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginTop: 12,
    marginBottom: 6,
  },

  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
  },

  textArea: {
    textAlignVertical: 'top',
  },

  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },

  chipActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },

  chipText: {
    fontSize: 12,
    color: '#475569',
  },

  bgRed: {
    backgroundColor: '#ef4444',
    borderColor: '#ef4444',
  },

  bgOrange: {
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
  },

  textWhite: {
    color: '#ffffff',
    fontWeight: 'bold',
  },

  photoActionRow: {
    flexDirection: 'row',
    gap: 10,
  },

  photoBtn: {
    flex: 1,
    backgroundColor: '#e0f2fe',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#bae6fd',
  },

  photoBtnText: {
    color: '#0369a1',
    fontWeight: '600',
    fontSize: 13,
  },

  previewContainer: {
    marginTop: 10,
    alignItems: 'center',
  },

  previewImage: {
    width: '100%',
    borderRadius: 10,
  },

  savedText: {
    color: '#16a34a',
    fontSize: 12,
    marginTop: 6,
  },

  savingText: {
    color: '#0369a1',
    marginTop: 8,
    fontSize: 12,
  },

  removePhotoBtn: {
    marginTop: 6,
    backgroundColor: '#fee2e2',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
  },

  removePhotoText: {
    color: '#b91c1c',
    fontSize: 12,
    fontWeight: '600',
  },

  submitButton: {
    backgroundColor: '#0284c7',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 12,
  },

  disabledButton: {
    opacity: 0.5,
  },

  submitButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 15,
  },
});
