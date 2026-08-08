import { Pressable, StyleSheet, View } from 'react-native';

import { palette } from '../constants/theme';

type BackButtonProps = {
  onPress: () => void;
};

export const BackButton = ({ onPress }: BackButtonProps) => (
  <Pressable onPress={onPress} style={styles.button} hitSlop={8}>
    <View style={styles.chevron} />
  </Pressable>
);

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevron: {
    width: 9,
    height: 9,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: palette.text,
    transform: [{ rotate: '45deg' }],
    marginLeft: 3,
  },
});
