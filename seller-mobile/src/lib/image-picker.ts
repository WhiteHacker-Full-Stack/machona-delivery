type PickedImageAsset = {
  uri: string;
  fileSize?: number | null;
};

type PickedImageResult = {
  canceled: boolean;
  assets: PickedImageAsset[];
};

const getImagePicker = async () => import('expo-image-picker');

const toImageUri = (asset: {
  uri: string;
  base64?: string | null;
  mimeType?: string | null;
}) => {
  if (asset.base64) {
    return `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`;
  }

  return asset.uri;
};

export const pickImageFromLibrary = async (): Promise<PickedImageResult> => {
  const ImagePicker = await getImagePicker();
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.7,
    allowsEditing: true,
    base64: true,
  });

  return {
    canceled: result.canceled,
    assets:
      result.assets?.map((asset) => ({
        uri: toImageUri(asset),
        fileSize: asset.fileSize ?? null,
      })) ?? [],
  };
};

export const pickImageFromCamera = async (): Promise<PickedImageResult> => {
  const ImagePicker = await getImagePicker();
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 0.7,
    allowsEditing: true,
    base64: true,
  });

  return {
    canceled: result.canceled,
    assets:
      result.assets?.map((asset) => ({
        uri: toImageUri(asset),
        fileSize: asset.fileSize ?? null,
      })) ?? [],
  };
};
