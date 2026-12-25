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
  type TextStyle,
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
import { useAuthStore } from '../store/useAuthStore';
import { maskNik } from '../services/authService';
import { formatReportIndonesianDateTime } from '../utils/formatDateTime';

interface SelectedCoordinate {
  latitude: number;
  longitude: number;
}

interface AddReportModalProps {
  visible: boolean;
  onClose: () => void;
  registeredNik?: string | null;
  reporterName?: string | null;
  selectedCoordinate?: SelectedCoordinate | null;
  onChangeLocation?: () => void;
  onSubmit: (
    title: string,
    category: ReportCategory,
    severity: SeverityLevel,
    description: string,
    nik: string,
    photoUri?: string,
    createdAt?: string
  ) => void;
}

type FocusedField = 'nik' | 'title' | 'description' | null;

interface CategoryChipProps {
  value: ReportCategory;
  isSelected: boolean;
  onSelect: (value: ReportCategory) => void;
}

interface SeveritySegmentProps {
  value: SeverityLevel;
  isSelected: boolean;
  onSelect: (value: SeverityLevel) => void;
}

const REPORT_CATEGORIES: readonly ReportCategory[] = [
  'Bencana Alam',
  'Infrastruktur Rusak',
  'Fasilitas Publik',
];

const SEVERITY_LEVELS: readonly SeverityLevel[] = ['Tinggi', 'Sedang', 'Rendah'];

const PLACEHOLDER_COLOR = '#85948E';
const AUTO_TIME_REFRESH_MS = 30_000;
const CLOSE_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };
const CHIP_HIT_SLOP = { top: 6, bottom: 6, left: 4, right: 4 };
const BUTTON_HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

const getSeveritySegmentStyles = (
  severity: SeverityLevel,
  isSelected: boolean
): { container: ViewStyle; dot: ViewStyle; text: TextStyle } => {
  if (severity === 'Tinggi') {
    return {
      container: isSelected
        ? styles.severityHighActive
        : styles.severityInactiveSurface,
      dot: isSelected ? styles.severityDotActive : styles.severityDotHigh,
      text: isSelected ? styles.textWhite : styles.severityInactiveText,
    };
  }
  if (severity === 'Sedang') {
    return {
      container: isSelected
        ? styles.severityMediumActive
        : styles.severityInactiveSurface,
      dot: isSelected ? styles.severityDotActive : styles.severityDotMedium,
      text: isSelected ? styles.textWhite : styles.severityInactiveText,
    };
  }
  return {
    container: isSelected
      ? styles.severityLowActive
      : styles.severityInactiveSurface,
    dot: isSelected ? styles.severityDotActive : styles.severityDotLow,
    text: isSelected ? styles.textWhite : styles.severityInactiveText,
  };
};

const CategoryChip = React.memo(
  ({ value, isSelected, onSelect }: CategoryChipProps) => {
    const handlePress = useCallback(() => {
      onSelect(value);
    }, [onSelect, value]);

    const chipStyle = useMemo(
      () => [styles.categoryChip, isSelected && styles.categoryChipActive],
      [isSelected]
    );

    const textStyle = useMemo(
      () => [styles.categoryChipText, isSelected && styles.textWhite],
      [isSelected]
    );

    const accessibilityState = useMemo(
      () => ({ selected: isSelected }),
      [isSelected]
    );

    return (
      <TouchableOpacity
        style={chipStyle}
        onPress={handlePress}
        activeOpacity={0.8}
        hitSlop={CHIP_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={`Pilih kategori ${value}`}
        accessibilityState={accessibilityState}
      >
        <Text style={textStyle} numberOfLines={2}>
          {value}
        </Text>
      </TouchableOpacity>
    );
  }
);

CategoryChip.displayName = 'CategoryChip';

const SeveritySegment = React.memo(
  ({ value, isSelected, onSelect }: SeveritySegmentProps) => {
    const handlePress = useCallback(() => {
      onSelect(value);
    }, [onSelect, value]);

    const segmentTheme = useMemo(
      () => getSeveritySegmentStyles(value, isSelected),
      [isSelected, value]
    );

    const containerStyle = useMemo(
      () => [styles.severitySegment, segmentTheme.container],
      [segmentTheme.container]
    );

    const labelStyle = useMemo(
      () => [styles.severitySegmentText, segmentTheme.text],
      [segmentTheme.text]
    );

    const dotStyle = useMemo(
      () => [styles.severitySegmentDot, segmentTheme.dot],
      [segmentTheme.dot]
    );

    const accessibilityState = useMemo(
      () => ({ selected: isSelected }),
      [isSelected]
    );

    return (
      <TouchableOpacity
        style={containerStyle}
        onPress={handlePress}
        activeOpacity={0.8}
        hitSlop={CHIP_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={`Pilih tingkat bahaya ${value}`}
        accessibilityState={accessibilityState}
      >
        <View style={dotStyle} />
        <Text style={labelStyle}>{value}</Text>
      </TouchableOpacity>
    );
  }
);

SeveritySegment.displayName = 'SeveritySegment';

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

export const AddReportModal = React.memo(
  ({
    visible,
    onClose,
    registeredNik,
    reporterName,
    selectedCoordinate = null,
    onChangeLocation,
    onSubmit,
  }: AddReportModalProps) => {
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const isLandscape = width > height;
    const isWideScreen = width >= 640;
    const isCenteredDialog = isLandscape || isWideScreen;

    const storeNik = useAuthStore((state) => state.nik);
    const storeReporterName = useAuthStore((state) => state.reporterName);

    const effectiveRegisteredNik = (
      registeredNik !== undefined ? registeredNik : storeNik
    )?.trim() ?? '';
    const hasRegisteredNik = /^\d{16}$/.test(effectiveRegisteredNik);
    const displayReporterName =
      (reporterName !== undefined ? reporterName : storeReporterName)?.trim() ||
      'Pelapor Warga';
    const maskedRegisteredNik = useMemo(
      () => maskNik(effectiveRegisteredNik),
      [effectiveRegisteredNik]
    );

    const [nik, setNik] = useState('');
    const [title, setTitle] = useState('');
    const [category, setCategory] =
      useState<ReportCategory>('Bencana Alam');
    const [severity, setSeverity] =
      useState<SeverityLevel>('Sedang');
    const [description, setDescription] = useState('');
    const [photoUri, setPhotoUri] = useState<string | undefined>();
    const [isSaving, setIsSaving] = useState(false);
    const [focusedField, setFocusedField] = useState<FocusedField>(null);
    const [capturedAt, setCapturedAt] = useState<Date>(() => new Date());

    const modalOpacity = useSharedValue(0);
    const modalScale = useSharedValue(0.94);
    const modalTranslateY = useSharedValue(28);

    useEffect(() => {
      if (!visible) {
        return;
      }

      setCapturedAt(new Date());
      const intervalId = setInterval(() => {
        setCapturedAt(new Date());
      }, AUTO_TIME_REFRESH_MS);

      return () => {
        clearInterval(intervalId);
      };
    }, [visible]);

    useEffect(() => {
      if (visible) {
        modalOpacity.value = 0;
        modalScale.value = 0.94;
        modalTranslateY.value = 28;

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
        modalScale.value = 0.94;
        modalTranslateY.value = 28;
        setFocusedField(null);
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

    const formattedCapturedTime = useMemo(
      () => formatReportIndonesianDateTime(capturedAt),
      [capturedAt]
    );

    const formattedSelectedCoordinate = useMemo(() => {
      if (
        !selectedCoordinate ||
        !Number.isFinite(selectedCoordinate.latitude) ||
        !Number.isFinite(selectedCoordinate.longitude)
      ) {
        return null;
      }
      return `${selectedCoordinate.latitude.toFixed(6)}, ${selectedCoordinate.longitude.toFixed(6)}`;
    }, [selectedCoordinate]);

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
        maxHeight: Math.round(height * (isLandscape ? 0.9 : 0.92)),
        paddingHorizontal: isLandscape ? 20 : isWideScreen ? 24 : 20,
        paddingTop: 12,
        paddingBottom: Math.max(insets.bottom, 16),
      };
    }, [
      height,
      insets.bottom,
      insets.left,
      insets.right,
      isCenteredDialog,
      isLandscape,
      isWideScreen,
      width,
    ]);

    const scrollContentStyle = useMemo(
      () => [
        styles.scrollContent,
        { paddingBottom: Math.max(insets.bottom + 14, 22) },
      ],
      [insets.bottom]
    );

    const previewImageStyle = useMemo(
      () => [styles.previewImage, { height: isLandscape ? 120 : 168 }],
      [isLandscape]
    );

    const nikInputStyle = useMemo(
      () => [styles.input, focusedField === 'nik' && styles.inputFocused],
      [focusedField]
    );

    const titleInputStyle = useMemo(
      () => [styles.input, focusedField === 'title' && styles.inputFocused],
      [focusedField]
    );

    const textAreaStyle = useMemo(
      () => [
        styles.input,
        styles.textArea,
        { minHeight: isLandscape ? 78 : 100 },
        focusedField === 'description' && styles.inputFocused,
      ],
      [focusedField, isLandscape]
    );

    const submitButtonStyle = useMemo(
      () => [styles.submitButton, isSaving && styles.disabledButton],
      [isSaving]
    );

    const savingAccessibilityState = useMemo(
      () => ({ disabled: isSaving, busy: isSaving }),
      [isSaving]
    );

    const handleFocusNik = useCallback(() => setFocusedField('nik'), []);
    const handleFocusTitle = useCallback(() => setFocusedField('title'), []);
    const handleFocusDescription = useCallback(() => setFocusedField('description'), []);
    const handleBlurField = useCallback(() => setFocusedField(null), []);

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
      const resolvedNik = hasRegisteredNik ? effectiveRegisteredNik : nik.trim();

      if (!/^\d{16}$/.test(resolvedNik)) {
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

      const submittedAtIso = new Date().toISOString();

      onSubmit(
        title.trim(),
        category,
        severity,
        description.trim(),
        resolvedNik,
        photoUri,
        submittedAtIso
      );

      setNik('');
      setTitle('');
      setCategory('Bencana Alam');
      setSeverity('Sedang');
      setDescription('');
      setPhotoUri(undefined);
      setFocusedField(null);

      onClose();
    }, [
      category,
      description,
      effectiveRegisteredNik,
      hasRegisteredNik,
      nik,
      onClose,
      onSubmit,
      photoUri,
      severity,
      title,
    ]);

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
              styles.modalContent,
              isCenteredDialog && styles.modalContentCentered,
              modalCardDimensions,
              modalAnimatedStyle,
            ]}
          >
            <View style={styles.dragHandle} />

            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleGroup}>
                <Text style={styles.modalTitle}>
                  Buat Laporan Baru
                </Text>
                <Text style={styles.modalSubtitle}>
                  Bantu jaga lingkungan dan fasilitas kota
                </Text>
              </View>

              <TouchableOpacity
                onPress={onClose}
                style={styles.closeButton}
                activeOpacity={0.75}
                hitSlop={CLOSE_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Tutup formulir buat laporan"
              >
                <Text style={styles.closeIcon}>×</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={scrollContentStyle}
            >
              <View
                style={styles.autoTimeCard}
                accessible={true}
                accessibilityLabel={`Waktu laporan otomatis ${formattedCapturedTime}`}
              >
                <View style={styles.autoTimeTextGroup}>
                  <Text style={styles.autoTimeLabel}>Waktu Laporan</Text>
                  <Text
                    style={styles.autoTimeValue}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    {formattedCapturedTime}
                  </Text>
                </View>

                <View style={styles.autoTimeBadge}>
                  <Text style={styles.autoTimeBadgeText}>Otomatis</Text>
                </View>
              </View>

              {hasRegisteredNik ? (
                <>
                  <View
                    style={styles.verifiedAccountCard}
                    accessible={true}
                    accessibilityLabel={`Pelapor ${displayReporterName}, NIK terverifikasi otomatis dari akun`}
                  >
                    <View style={styles.verifiedAccountTopRow}>
                      <Text style={styles.verifiedReporterName} numberOfLines={1}>
                        {displayReporterName}
                      </Text>
                      <Text style={styles.verifiedMaskedNik}>
                        {maskedRegisteredNik}
                      </Text>
                    </View>
                    <Text style={styles.verifiedStatusText}>
                      NIK Terverifikasi (Otomatis dari Akun)
                    </Text>
                  </View>

                  {(formattedSelectedCoordinate || onChangeLocation) && (
                    <View
                      style={styles.locationSummaryCard}
                      accessible={true}
                      accessibilityLabel={`Lokasi kejadian ${formattedSelectedCoordinate ?? 'menggunakan GPS saat ini'}`}
                    >
                      <View style={styles.locationSummaryTextGroup}>
                        <Text style={styles.locationSummaryLabel}>
                          Lokasi Kejadian
                        </Text>
                        <Text style={styles.locationSummaryCoord}>
                          {formattedSelectedCoordinate ?? 'Menggunakan lokasi GPS saat ini'}
                        </Text>
                      </View>

                      {onChangeLocation && (
                        <TouchableOpacity
                          style={styles.changeLocationButton}
                          onPress={onChangeLocation}
                          activeOpacity={0.8}
                          hitSlop={BUTTON_HIT_SLOP}
                          accessibilityRole="button"
                          accessibilityLabel="Geser titik lokasi kejadian di peta"
                        >
                          <Text style={styles.changeLocationButtonText}>
                            Geser Titik
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  <View style={styles.fieldSection}>
                    <Text style={styles.label}>
                      Judul Laporan
                    </Text>

                    <TextInput
                      style={titleInputStyle}
                      placeholder="Contoh: Pohon Tumbang di Jl. Melati"
                      placeholderTextColor={PLACEHOLDER_COLOR}
                      value={title}
                      onChangeText={setTitle}
                      onFocus={handleFocusTitle}
                      onBlur={handleBlurField}
                      accessibilityLabel="Input judul laporan"
                    />
                  </View>
                </>
              ) : (
                <>
                  {(formattedSelectedCoordinate || onChangeLocation) && (
                    <View
                      style={styles.locationSummaryCard}
                      accessible={true}
                      accessibilityLabel={`Lokasi kejadian ${formattedSelectedCoordinate ?? 'menggunakan GPS saat ini'}`}
                    >
                      <View style={styles.locationSummaryTextGroup}>
                        <Text style={styles.locationSummaryLabel}>
                          Lokasi Kejadian
                        </Text>
                        <Text style={styles.locationSummaryCoord}>
                          {formattedSelectedCoordinate ?? 'Menggunakan lokasi GPS saat ini'}
                        </Text>
                      </View>

                      {onChangeLocation && (
                        <TouchableOpacity
                          style={styles.changeLocationButton}
                          onPress={onChangeLocation}
                          activeOpacity={0.8}
                          hitSlop={BUTTON_HIT_SLOP}
                          accessibilityRole="button"
                          accessibilityLabel="Geser titik lokasi kejadian di peta"
                        >
                          <Text style={styles.changeLocationButtonText}>
                            Geser Titik
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  <View style={isLandscape ? styles.landscapeInputRow : styles.fieldStack}>
                    <View style={isLandscape ? styles.landscapeFieldColumn : styles.fieldSection}>
                      <Text style={styles.label}>
                        NIK Pelapor (Terenkripsi Aman)
                      </Text>

                      <TextInput
                        style={nikInputStyle}
                        placeholder="Masukkan 16 digit NIK Anda"
                        placeholderTextColor={PLACEHOLDER_COLOR}
                        keyboardType="numeric"
                        maxLength={16}
                        value={nik}
                        onChangeText={setNik}
                        onFocus={handleFocusNik}
                        onBlur={handleBlurField}
                        accessibilityLabel="Input 16 digit NIK pelapor"
                      />
                    </View>

                    <View style={isLandscape ? styles.landscapeFieldColumn : styles.fieldSection}>
                      <Text style={styles.label}>
                        Judul Laporan
                      </Text>

                      <TextInput
                        style={titleInputStyle}
                        placeholder="Contoh: Pohon Tumbang di Jl. Melati"
                        placeholderTextColor={PLACEHOLDER_COLOR}
                        value={title}
                        onChangeText={setTitle}
                        onFocus={handleFocusTitle}
                        onBlur={handleBlurField}
                        accessibilityLabel="Input judul laporan"
                      />
                    </View>
                  </View>
                </>
              )}

              <View style={styles.fieldSection}>
                <Text style={styles.label}>
                  Kategori
                </Text>

                <View style={styles.categoryRow}>
                  {REPORT_CATEGORIES.map((cat) => (
                    <CategoryChip
                      key={cat}
                      value={cat}
                      isSelected={category === cat}
                      onSelect={setCategory}
                    />
                  ))}
                </View>
              </View>

              <View style={styles.fieldSection}>
                <Text style={styles.label}>
                  Tingkat Bahaya
                </Text>

                <View style={styles.severitySegmentedRow}>
                  {SEVERITY_LEVELS.map((sev) => (
                    <SeveritySegment
                      key={sev}
                      value={sev}
                      isSelected={severity === sev}
                      onSelect={setSeverity}
                    />
                  ))}
                </View>
              </View>

              <View style={styles.fieldSection}>
                <Text style={styles.label}>
                  Foto Bukti Kejadian
                </Text>

                <View style={styles.photoActionRow}>
                  <TouchableOpacity
                    style={styles.photoBtn}
                    onPress={handlePickCamera}
                    disabled={isSaving}
                    activeOpacity={0.8}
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
                    activeOpacity={0.8}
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

                    <View style={styles.previewFooter}>
                      <Text style={styles.savedText}>
                        Foto berhasil disimpan
                      </Text>

                      <TouchableOpacity
                        style={styles.removePhotoBtn}
                        onPress={handleRemovePhoto}
                        activeOpacity={0.8}
                        hitSlop={BUTTON_HIT_SLOP}
                        accessibilityRole="button"
                        accessibilityLabel="Hapus foto bukti dari formulir"
                      >
                        <Text style={styles.removePhotoText}>
                          Hapus Foto
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>

              <View style={styles.fieldSection}>
                <Text style={styles.label}>
                  Deskripsi Kejadian
                </Text>

                <TextInput
                  style={textAreaStyle}
                  placeholder="Jelaskan detail lokasi dan kondisi terkini..."
                  placeholderTextColor={PLACEHOLDER_COLOR}
                  multiline
                  numberOfLines={4}
                  value={description}
                  onChangeText={setDescription}
                  onFocus={handleFocusDescription}
                  onBlur={handleBlurField}
                  accessibilityLabel="Input deskripsi kejadian laporan"
                />
              </View>

              <TouchableOpacity
                style={submitButtonStyle}
                onPress={handleSubmit}
                disabled={isSaving}
                activeOpacity={0.85}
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
    zIndex: 9999,
    elevation: 24,
    backgroundColor: 'rgba(30, 41, 37, 0.42)',
    justifyContent: 'flex-end',
  },
  modalOverlayCentered: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
  },
  modalContent: {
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
  modalContentCentered: {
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
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 12,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EFF4F2',
  },
  modalHeaderTitleGroup: {
    flex: 1,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: '#1E2925',
    letterSpacing: -0.2,
  },
  modalSubtitle: {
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
  autoTimeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#EFF4F2',
    borderColor: '#DCE5E1',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  autoTimeTextGroup: {
    flex: 1,
    minWidth: 0,
  },
  autoTimeLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64746F',
  },
  autoTimeValue: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#1E2925',
    marginTop: 2,
  },
  autoTimeBadge: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DCE5E1',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexShrink: 0,
  },
  autoTimeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2F6F5E',
  },
  verifiedAccountCard: {
    backgroundColor: '#EFF4F2',
    borderColor: '#DCE5E1',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  verifiedAccountTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  verifiedReporterName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#1E2925',
  },
  verifiedMaskedNik: {
    fontSize: 12,
    fontWeight: '600',
    color: '#235347',
  },
  verifiedStatusText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2F6F5E',
  },
  locationSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#F6F8F7',
    borderColor: '#DCE5E1',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  locationSummaryTextGroup: {
    flex: 1,
    minWidth: 0,
  },
  locationSummaryLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64746F',
  },
  locationSummaryCoord: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E2925',
    marginTop: 2,
  },
  changeLocationButton: {
    backgroundColor: '#FFFFFF',
    borderColor: '#2F6F5E',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexShrink: 0,
  },
  changeLocationButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2F6F5E',
  },
  fieldStack: {
    gap: 14,
  },
  fieldSection: {
    width: '100%',
  },
  landscapeInputRow: {
    flexDirection: 'row',
    gap: 12,
  },
  landscapeFieldColumn: {
    flex: 1,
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
  textArea: {
    height: undefined,
    paddingVertical: 12,
    textAlignVertical: 'top',
  },
  categoryRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  categoryChip: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  categoryChipActive: {
    backgroundColor: '#2F6F5E',
    borderColor: '#235347',
  },
  categoryChipText: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '600',
    color: '#1E2925',
    textAlign: 'center',
  },
  severitySegmentedRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  severitySegment: {
    flex: 1,
    flexDirection: 'row',
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  severitySegmentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  severityDotHigh: {
    backgroundColor: '#C93B3B',
  },
  severityDotMedium: {
    backgroundColor: '#D97706',
  },
  severityDotLow: {
    backgroundColor: '#2F6F5E',
  },
  severityDotActive: {
    backgroundColor: '#FFFFFF',
  },
  severityInactiveSurface: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DCE5E1',
  },
  severitySegmentText: {
    fontSize: 13,
    fontWeight: '600',
  },
  severityInactiveText: {
    color: '#1E2925',
    fontWeight: '600',
  },
  severityHighActive: {
    backgroundColor: '#C93B3B',
    borderColor: '#B32D2D',
  },
  severityMediumActive: {
    backgroundColor: '#D97706',
    borderColor: '#B45309',
  },
  severityLowActive: {
    backgroundColor: '#2F6F5E',
    borderColor: '#235347',
  },
  textWhite: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  photoActionRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  photoBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#EFF4F2',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoBtnText: {
    color: '#2F6F5E',
    fontWeight: '600',
    fontSize: 13,
  },
  previewContainer: {
    marginTop: 10,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    backgroundColor: '#F6F8F7',
  },
  previewImage: {
    width: '100%',
  },
  previewFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  savedText: {
    color: '#3B7A66',
    fontSize: 12,
    fontWeight: '600',
  },
  savingText: {
    color: '#2F6F5E',
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
  },
  removePhotoBtn: {
    backgroundColor: '#FDF2F2',
    borderWidth: 1,
    borderColor: '#F4D0D0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  removePhotoText: {
    color: '#C94A4A',
    fontSize: 12,
    fontWeight: '600',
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
  disabledButton: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 0.2,
  },
});
