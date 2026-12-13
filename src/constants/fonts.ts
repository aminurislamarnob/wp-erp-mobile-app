import { StyleSheet } from 'react-native';
import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
} from '@expo-google-fonts/poppins';

/** Font files loaded at startup (see App.tsx). */
export const fontAssets = {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
};

// Poppins runs heavier than the system font, so each requested weight maps one
// step lighter (700 → SemiBold, 800 → Bold) to keep the same visual weight.
const FAMILY_BY_WEIGHT: Record<string, string> = {
  '100': 'Poppins_400Regular',
  '200': 'Poppins_400Regular',
  '300': 'Poppins_400Regular',
  '400': 'Poppins_400Regular',
  normal: 'Poppins_400Regular',
  '500': 'Poppins_500Medium',
  '600': 'Poppins_500Medium',
  '700': 'Poppins_600SemiBold',
  bold: 'Poppins_600SemiBold',
  '800': 'Poppins_700Bold',
  '900': 'Poppins_800ExtraBold',
};

type Weight = '400' | '500' | '600' | '700' | '800' | '900';

/**
 * Style for a given weight. Custom fonts ship one file per weight, so the
 * weight is picked by family name rather than `fontWeight` (which would make
 * the platform fake a bold on top of the file, or ignore the family).
 */
export function font(weight: Weight = '400') {
  return { fontFamily: FAMILY_BY_WEIGHT[weight] };
}

function withFont(style: any): any {
  if (!style || typeof style !== 'object' || Array.isArray(style)) return style;
  const isText = 'fontSize' in style || 'fontWeight' in style;
  if (!isText || style.fontFamily) return style;
  const { fontWeight, ...rest } = style;
  const family = FAMILY_BY_WEIGHT[String(fontWeight ?? '400')] ?? FAMILY_BY_WEIGHT['400'];
  return { ...rest, fontFamily: family };
}

let installed = false;

/**
 * Give every text style in the app the Poppins family that matches its
 * `fontWeight`, without editing each screen's StyleSheet. Must run before
 * any module-level `StyleSheet.create` call.
 */
export function installAppFont() {
  if (installed) return;
  installed = true;
  const create = StyleSheet.create.bind(StyleSheet);
  (StyleSheet as any).create = (styles: Record<string, any>) => {
    const out: Record<string, any> = {};
    for (const key of Object.keys(styles)) out[key] = withFont(styles[key]);
    return create(out);
  };
}
