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
  const bgColor = getBadgeBg(badgeColor);
  const fgColor = getBadgeFg(badgeColor);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}${tag ? `, ${tag}` : ''}${durationText ? `, ${durationText}` : ''}`}
      onPress={() => {
        haptics.tick();
        onPress();
      }}
      className={`bg-white rounded-2xl border border-zen-border flex-row items-center justify-between active:opacity-90 active:scale-[0.99] shadow-sm ${className}`}
      style={{ paddingVertical: 15, paddingLeft: 16, paddingRight: 16, marginBottom: 14 }}>
      {/* Left: Botanical Emblem + Title */}
      <View
        className="flex-row items-center flex-1 pr-2"
        style={{ flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 8 }}>
        <Badge color={badgeColor} size={48}>
          <BotanicalGlyph icon={icon} color={fgColor} size={24} />
        </Badge>
        <View
          className="ml-3 flex-1 justify-center"
          style={{ marginLeft: 12, flex: 1, justifyContent: 'center' }}>
          <Text
            className="text-zen-charcoal text-[16px] font-semibold"
            maxFontSizeMultiplier={1.2}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={{ fontFamily: 'serif', fontSize: 16, fontWeight: '600', color: '#222522' }}
            numberOfLines={1}>
            {title}
          </Text>
          {durationText ? (
            <Text
              className="text-zen-muted text-xs mt-0.5"
              maxFontSizeMultiplier={1.25}
              style={{ fontSize: 12, color: '#8C9289', marginTop: 2 }}
              numberOfLines={1}>
              {durationText}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Right: Category Tag Pill or Subtle Arrow */}
      {tag ? (
        <View
          style={{
            backgroundColor: bgColor,
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: 999,
            minWidth: 68,
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            marginLeft: 4,
          }}>
          <Text
            maxFontSizeMultiplier={1.2}
            style={{
              color: fgColor,
              fontSize: 11,
              fontWeight: '600',
              letterSpacing: 0.3,
              textAlign: 'center',
            }}
            numberOfLines={1}>
            {tag}
          </Text>
        </View>
      ) : (
        <ChevronRightIcon size={16} color="#A6ACA2" />
      )}
    </Pressable>
  );
}
