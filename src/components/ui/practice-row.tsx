import React from 'react';
import { Pressable, View } from 'react-native';

import { BotanicalGlyph } from '@/components/icons/botanical-glyphs';
import { ChevronRightIcon } from '@/components/icons/ui-icons';
import { Badge, getBadgeBg, getBadgeFg } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';
import type { BadgeColor, TechniqueIcon } from '@/constants/techniques';
import { useHaptics } from '@/hooks/use-haptics';

export type PracticeRowProps = {
  title: string;
  tag?: string;
  durationText?: string;
  icon: TechniqueIcon;
  badgeColor?: BadgeColor;
  onPress: () => void;
  className?: string;
};

export function PracticeRow({
  title,
  tag,
  durationText,
  icon,
  badgeColor = 'sage',
  onPress,
  className = '',
}: PracticeRowProps) {
  const haptics = useHaptics();
  const fgColor = getBadgeFg(badgeColor);
  const bgColor = getBadgeBg(badgeColor);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}${tag ? `, ${tag}` : ''}${durationText ? `, ${durationText}` : ''}`}
      onPress={() => {
        haptics.tick();
        onPress();
      }}
      className={`bg-white rounded-2xl border border-zen-border flex-row items-center justify-between active:opacity-90 active:scale-[0.99] shadow-sm ${className}`}
      style={{
        paddingVertical: 16,
        paddingHorizontal: 18,
        marginBottom: 16,
      }}>
      {/* Left: Botanical Emblem + Title with Integrated Soft Pill */}
      <View className="flex-row items-center flex-1 pr-3">
        <Badge color={badgeColor} size={48}>
          <BotanicalGlyph icon={icon} color={fgColor} size={24} />
        </Badge>
        <View className="ml-3.5 flex-1 justify-center">
          <Text
            className="text-zen-charcoal text-[16.5px] font-semibold"
            style={{ fontFamily: 'serif' }}
            numberOfLines={1}>
            {title}
          </Text>
          {tag ? (
            <View
              style={{
                alignSelf: 'flex-start',
                backgroundColor: bgColor,
                paddingHorizontal: 8.5,
                paddingVertical: 3,
                borderRadius: 8,
                marginTop: 6,
              }}>
              <Text
                style={{
                  color: fgColor,
                  fontSize: 11,
                  fontWeight: '600',
                  letterSpacing: 0.3,
                }}>
                {tag}
              </Text>
            </View>
          ) : durationText ? (
            <Text className="text-zen-muted text-xs mt-0.5">
              {durationText}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Right: Uncluttered Quiet Action Chevron */}
      <ChevronRightIcon size={16} color="#A6ACA2" />
    </Pressable>
  );
}
