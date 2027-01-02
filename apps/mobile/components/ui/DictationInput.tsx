import type { ReactNode } from "react";
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";

import { useDictation } from "@/lib/dictation/use-dictation";
import { useTheme } from "@/providers/ThemeProvider";

const BUTTON = 44;

/** A text field with a microphone button, for anything easier to say than to type. */
export function DictationInput({
  value,
  onChangeText,
  search = false,
  style,
  bar,
  ...input
}: Omit<TextInputProps, "value" | "onChangeText"> & {
  value: string;
  onChangeText: (text: string) => void;
  /** Replaces the text and stops listening at the first pause. */
  search?: boolean;
  /** Puts the microphone in a row under the text, between these two. */
  bar?: { start: ReactNode; end: ReactNode };
}) {
  const theme = useTheme();
  const { listening, toggle } = useDictation(value, onChangeText, search);
  const microphone = (
    <Pressable
      onPress={() => void toggle()}
      accessibilityRole="button"
      accessibilityLabel={listening ? "Stop dictating" : "Dictate"}
      accessibilityState={{ selected: listening }}
      style={[styles.button, !bar && styles.corner, listening && { backgroundColor: theme.rose }]}
    >
      {listening ? (
        <Svg width={20} height={20} viewBox="0 0 12 12">
          <Rect x={3} y={3} width={6} height={6} fill={theme.bg} />
        </Svg>
      ) : (
        <Svg width={22} height={22} viewBox="0 0 12 12">
          <Path d="M4 1h4v6H4zM2 5h1v3H2zM9 5h1v3H9zM3 8h6v1H3zM5 9h2v2H5zM3 11h6v1H3z" fill={theme.text} />
        </Svg>
      )}
    </Pressable>
  );
  return (
    <View>
      <TextInput
        {...input}
        value={value}
        onChangeText={onChangeText}
        placeholder={listening ? "Listening…" : input.placeholder}
        style={[style, styles.input, !bar && styles.besideButton]}
      />
      {bar ? (
        <View style={styles.bar}>
          {bar.start}
          {microphone}
          {bar.end}
        </View>
      ) : (
        microphone
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  input: { flex: 0 },
  besideButton: { paddingRight: BUTTON + 6 },
  bar: { flexDirection: "row", alignItems: "center", gap: 4 },
  corner: { position: "absolute", right: 2, top: 2 },
  button: { width: BUTTON, height: BUTTON, alignItems: "center", justifyContent: "center" },
});
