import React from "react";
import { Pressable, View } from "react-native";

import { PlayPauseIcon } from "@/components/icons/ui-icons";
import { Text } from "@/components/ui/text";
import { useHaptics } from "@/hooks/use-haptics";

export type SessionScrubberProps = {
  elapsedSeconds?: number;
  totalSeconds?: number;
  isPaused: boolean;
  onTogglePause: () => void;
  className?: string;
  disabled?: boolean;
};

export function SessionScrubber({
  isPaused,
  onTogglePause,
  className = "",
  disabled = false,
}: SessionScrubberProps) {
  const haptics = useHaptics();

  return (
    <View
      className={`w-full items-center justify-center ${className}`}
      importantForAccessibility={disabled ? "no-hide-descendants" : "auto"}
      accessibilityElementsHidden={disabled}
      style={disabled ? { opacity: 0, pointerEvents: "none" } : undefined}
    >
      {/* Centered Frosted Play / Pause Button */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isPaused ? "Resume session" : "Pause session"}
        disabled={disabled}
        hitSlop={16}
        pressRetentionOffset={24}
        onPress={() => {
          if (disabled) return;
          haptics.tick();
          onTogglePause();
        }}
        className="w-12 h-12 rounded-full bg-white/90 border border-zen-border/90 items-center justify-center active:scale-95 shadow-sm"
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
        }}
      >
        <PlayPauseIcon isPlaying={!isPaused} size={16} color="#222522" />
      </Pressable>

      {/* Fixed-height bottom slot: shows "Paused" hint with zero layout shift */}
      <View className="h-8 mt-2 items-center justify-center">
        {isPaused ? (
          <Text className="text-zen-sage text-xs font-semibold tracking-wide">
            Paused
          </Text>
        ) : null}
      </View>
    </View>
  );
}
