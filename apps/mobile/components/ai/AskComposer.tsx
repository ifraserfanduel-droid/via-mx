import type { PreferredAi } from "@via-mx/shared/domain/types";
import { Pressable, StyleSheet, Text, View, type TextInputProps } from "react-native";
import Svg, { Path } from "react-native-svg";

import { AiBrandLogos } from "@/components/icons/AiBrandLogos";
import { DictationInput } from "@/components/ui/DictationInput";
import { useTheme } from "@/providers/ThemeProvider";

/** The main way to ask: one box holding the question, the microphone and the send button. */
export function AskComposer({
  value,
  onChangeText,
  onFocus,
  onTouch,
  onSend,
  placeholder,
  provider,
  providerName,
}: {
  value: string;
  onChangeText: (text: string) => void;
  onFocus: TextInputProps["onFocus"];
  onTouch: () => void;
  onSend: () => void;
  placeholder: string;
  provider: PreferredAi;
  providerName: string;
}) {
  const theme = useTheme();
  const ready = value.trim().length > 0;
  return (
    <View onTouchStart={onTouch} style={[styles.box, { borderColor: theme.brand, backgroundColor: theme.map }]}>
      <DictationInput
        multiline
        value={value}
        onChangeText={onChangeText}
        onFocus={onFocus}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        accessibilityLabel="Your question"
        style={[styles.input, { color: theme.text }]}
        bar={{
          start: (
            <View style={styles.target}>
              <AiBrandLogos provider={provider} size={16} color={theme.muted} />
              <Text style={[styles.targetText, { color: theme.muted }]}>Asks {providerName}</Text>
            </View>
          ),
          end: (
            <Pressable
              disabled={!ready}
              onPress={onSend}
              accessibilityRole="button"
              accessibilityLabel={`Send to ${providerName}`}
              accessibilityState={{ disabled: !ready }}
              style={[styles.send, ready ? { backgroundColor: theme.brand, borderColor: theme.brand } : { borderColor: theme.hairline, opacity: 0.5 }]}
            >
              <Svg width={22} height={22} viewBox="0 0 12 12">
                <Path d="M5 2h2v1h1v1h1v1h1v1H8V5H7v5H5V5H4v1H2V5h1V4h1V3h1z" fill={ready ? "#fff" : theme.muted} />
              </Svg>
            </Pressable>
          ),
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 2, borderRadius: 2, padding: 6 },
  input: {
    minHeight: 72,
    maxHeight: 168,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 8,
    fontSize: 17,
    lineHeight: 24,
    fontFamily: "System",
    textAlignVertical: "top",
  },
  target: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 8 },
  targetText: { fontSize: 13, fontFamily: "System" },
  send: { width: 44, height: 44, borderWidth: 2, borderRadius: 2, alignItems: "center", justifyContent: "center" },
});
