import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export type Picked = { name: string; size: number; type: string; read: () => Promise<Blob | ArrayBuffer> };
export async function pickFile(): Promise<Picked | null> {
  const r = await DocumentPicker.getDocumentAsync({ base64: false });
  const a = r.canceled ? null : r.assets[0];
  if (!a) return null;
  return { name: a.name, size: a.size ?? 0, type: a.mimeType ?? '', read: async () => a.file ?? new File(a.uri).arrayBuffer() };
}
/** A receipt photo, made small enough to send quickly. */
export async function pickReceipt(from: 'camera' | 'library'): Promise<{ uri: string; base64: string } | null> {
  if (from === 'camera' && Platform.OS !== 'web' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error('Allow the camera in your settings to take a photo');
  const r = from === 'camera' ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  if (r.canceled) return null;
  const a = r.assets[0], long = Math.max(a.width, a.height), ctx = ImageManipulator.manipulate(a.uri);
  if (long > 1500) ctx.resize(a.width >= a.height ? { width: 1500 } : { height: 1500 });
  const out = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });
  return { uri: out.uri, base64: out.base64 ?? '' };
}
