import { StyleSheet, Text } from 'react-native';

import { palette } from '../constants/theme';

export const PhonePrefix = () => <Text style={styles.text}>+998</Text>;

const styles = StyleSheet.create({
  text: {
    fontSize: 15,
    fontWeight: '700',
    color: palette.text,
  },
});
