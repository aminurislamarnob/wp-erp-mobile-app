import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';

/**
 * Renders a ticking time string ("7:07:51 pm", "06:22:23") with every digit
 * in a fixed-width cell. Poppins has no tabular figures, so without this the
 * text width changes each second ("1" is half as wide as "0") and whatever
 * follows, like "pm", jumps around.
 */

// Widest Poppins digit is ~0.68em ("4" in Bold); 0.66 with centring keeps
// the gaps even without looking spaced out.
const DIGIT_EM = 0.66;

interface Props {
  text: string;
  style?: StyleProp<TextStyle>;
  /** Layout of the row (alignment inside a flex parent). */
  containerStyle?: StyleProp<ViewStyle>;
}

export default function TickingTime({ text, style, containerStyle }: Props) {
  const flat = StyleSheet.flatten(style) || {};
  const size = flat.fontSize ?? 14;
  // Layout props belong on the row; text props on each piece.
  const { flex, textAlign, margin, marginTop, marginBottom, marginLeft, marginRight, ...textStyle } = flat as any;
  const justify =
    textAlign === 'right' ? 'flex-end' : textAlign === 'center' ? 'center' : 'flex-start';

  // Group runs of non-digits so "pm" or " - " render as one piece.
  const parts = text.match(/\d|\D+/g) ?? [];

  return (
    <View
      style={[
        styles.row,
        { justifyContent: justify, flex, margin, marginTop, marginBottom, marginLeft, marginRight },
        containerStyle,
      ]}
      accessible
      accessibilityLabel={text}
    >
      {parts.map((p, i) =>
        /\d/.test(p) ? (
          <Text key={i} style={[textStyle, styles.digit, { width: size * DIGIT_EM }]}>
            {p}
          </Text>
        ) : (
          <Text key={i} style={textStyle}>
            {p}
          </Text>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline' },
  digit: { textAlign: 'center', letterSpacing: 0 },
});
