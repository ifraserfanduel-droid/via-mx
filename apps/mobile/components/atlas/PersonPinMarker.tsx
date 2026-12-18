import type { PersonPin } from "@via-mx/shared/collab/model";
import { StyleSheet, Text, View } from "react-native";

export function PersonPinMarker({ pin, selected }: { pin: PersonPin; selected?: boolean }) {
  return (
    <View style={styles.wrap}>
      {pin.isLive ? <View style={[styles.pulse, { backgroundColor: pin.color }]} /> : null}
      <View
        style={[
          styles.avatar,
          { backgroundColor: pin.color, borderColor: selected ? "#171717" : "#fff" },
        ]}
      >
        <Text style={styles.initials}>{pin.initials}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    width: 44,
    height: 44,
  },
  pulse: {
    position: "absolute",
    width: 44,
    height: 44,
    borderRadius: 22,
    opacity: 0.35,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  initials: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "600",
  },
});