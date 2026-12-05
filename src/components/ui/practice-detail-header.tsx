import React from "react";
import { Pressable, Text, View } from "react-native";

import { BotanicalGlyph } from "@/components/icons/botanical-glyphs";
import { BackArrowIcon } from "@/components/icons/ui-icons";
import { Badge, getBadgeFg } from "@/components/ui/badge";
import type { BadgeColor, TechniqueIcon } from "@/constants/techniques";

export type PracticeDetailHeaderProps = {
  icon: TechniqueIcon;
  badgeColor: BadgeColor;
  name: string;
  tagline: string;
  compact?: boolean;
  onBack: () => void;
};

/**
 * Shared Pre-Breathe / Pre-Meditate hero header.
 * Aligns the back button and centered botanical badge on one horizontal band so
 * both collapsed and expanded detail layouts fit cleanly without wasting top space.
 */
export function PracticeDetailHeader({
  icon,
  badgeColor,
  name,
  tagline,
  compact = false,
  onBack,
}: PracticeDetailHeaderProps) {
  const iconColor = getBadgeFg(badgeColor);

  return (
    <>
      {/* Back arrow sits cleanly near top-left; centered badge drops slightly lower for visual balance */}
      <View
        className={`relative flex-row items-center justify-center ${
          compact ? "pt-2.5 mb-1.5" : "pt-3 mb-2"
        }`}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          onPress={onBack}
          className="w-11 h-11 rounded-full items-center justify-center -ml-2 active:opacity-60"
          style={{ position: "absolute", left: 0, top: 0, zIndex: 10 }}
        >
          <BackArrowIcon size={18} color="#222522" />
        </Pressable>

        <Badge color={badgeColor} size={compact ? 46 : 50}>
          <BotanicalGlyph
            icon={icon}
            color={iconColor}
            size={compact ? 23 : 25}
          />
        </Badge>
      </View>

      {/* Title & Tagline */}
      <View className="items-center mb-2">
        <Text
          className="text-zen-charcoal text-[22px] leading-[29px] font-semibold text-center tracking-tight"
          style={{ fontFamily: "serif" }}
        >
          {name}
        </Text>
        <Text className="text-zen-muted text-[12.5px] text-center mt-1 px-4 leading-[18px]">
          {tagline}
        </Text>
      </View>
    </>
  );
}
