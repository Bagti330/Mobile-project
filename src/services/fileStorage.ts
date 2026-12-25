import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

export async function saveEvidencePhoto(
  sourceUri: string
): Promise<string> {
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
}

export async function saveAvatarPhoto(
  sourceUri: string
): Promise<string> {
  const normalizedSource = sourceUri.trim();
  if (!normalizedSource) {
    throw new Error('URI foto profil tidak valid.');
  }

  if (Platform.OS === 'web') {
    return normalizedSource;
  }

  const documentDirectory = FileSystem.documentDirectory;

  if (!documentDirectory) {
    throw new Error('Document directory tidak tersedia.');
  }

  const folder = `${documentDirectory}avatar/`;
  const folderInfo = await FileSystem.getInfoAsync(folder);

  if (!folderInfo.exists) {
    await FileSystem.makeDirectoryAsync(folder, {
      intermediates: true,
    });
  }

  const destination = `${folder}profile_avatar.jpg`;

  if (normalizedSource === destination) {
    return destination;
  }

  const existingInfo = await FileSystem.getInfoAsync(destination);
  if (existingInfo.exists) {
    await FileSystem.deleteAsync(destination, { idempotent: true });
  }

  await FileSystem.copyAsync({
    from: normalizedSource,
    to: destination,
  });

  return destination;
}
