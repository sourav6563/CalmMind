import { BookOpen, ChevronDown, ChevronUp } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { useHaptics } from "@/hooks/use-haptics";

export type HowToPracticeCardProps = {
  steps: string[];
  handHint?: string;
};

/**
 * Clean, simple collapsible "How to practice" card.
 * Toggles open and closed instantaneously with zero layout animation glitches.
 */
export function HowToPracticeCard({ steps, handHint }: HowToPracticeCardProps) {
  const haptics = useHaptics();
  const [isExpanded, setIsExpanded] = useState(false);

  const handleToggle = () => {
    haptics.tick();
    setIsExpanded((prev) => !prev);
  };

  return (
    <View className="bg-white/90 rounded-3xl border border-zen-border py-3 px-3.5 mb-2 shadow-2xs">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isExpanded }}
        accessibilityLabel="How to practice"
        onPress={handleToggle}
        className="flex-row items-center justify-between active:opacity-75"
      >
        <View className="flex-row items-center gap-2.5">
          <View className="w-6 h-6 rounded-full bg-zen-sage/10 items-center justify-center">
            <BookOpen size={13} color="#4E7158" strokeWidth={1.8} />
          </View>
          <Text className="text-zen-charcoal text-[13px] font-semibold">
            How to practice
          </Text>
          <Text className="text-zen-muted text-[11.5px]">
            ({steps.length} steps)
          </Text>
        </View>
        <View className="flex-row items-center gap-1">
          {isExpanded ? (
            <ChevronUp size={15} color="#8B968E" />
          ) : (
            <ChevronDown size={15} color="#8B968E" />
          )}
        </View>
      </Pressable>

      {isExpanded && (
        <View className="mt-2 pt-2 border-t border-zen-border/50 gap-2">
          {steps.map((step, idx) => (
            <View key={idx} className="flex-row items-start">
              <View className="w-5 h-5 rounded-full bg-zen-sage/12 items-center justify-center mr-2.5 mt-0.5 shrink-0">
                <Text className="text-zen-sage text-[11px] font-semibold">
                  {idx + 1}
                </Text>
              </View>
              <Text className="text-zen-charcoal text-[12.5px] leading-[18px] flex-1">
                {step}
              </Text>
            </View>
          ))}

          {handHint && (
            <View className="flex-row items-start pt-2 border-t border-zen-border/40">
              <View className="w-1.5 h-1.5 rounded-full bg-zen-sage shrink-0 ml-1 mt-1.5 mr-2.5" />
              <Text className="text-zen-muted text-xs leading-[17px] flex-1">
                <Text className="font-semibold text-zen-charcoal">
                  Hand position:{" "}
                </Text>
                {handHint}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
