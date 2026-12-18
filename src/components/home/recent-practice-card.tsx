import { Pressable, Text, View } from 'react-native';

import { BotanicalGlyph } from '@/components/icons/botanical-glyphs';
import { ClockIcon } from '@/components/icons/ui-icons';
import { Badge, getBadgeFg } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { getMeditation, getTechnique, MEDITATIONS, TECHNIQUES } from '@/constants/techniques';
import { useHaptics } from '@/hooks/use-haptics';
import type { SavedPracticeTiming } from '@/utils/practice-preferences';
import type { RecentSessionItem } from '@/utils/recent-sessions';

export type RecentPracticeCardProps = {
  recent: RecentSessionItem;
  savedTiming?: SavedPracticeTiming | null;
  isNewUser: boolean;
  loading?: boolean;
  onPressSession: (url: string) => void;
  cardPadV?: number;
};

export function RecentPracticeCard({
  recent,
  savedTiming,
  isNewUser,
  loading = false,
  onPressSession,
  cardPadV = 14,
}: RecentPracticeCardProps) {
  const haptics = useHaptics();

  const isBreathe = recent.mode === 'breathe';
  const technique = isBreathe ? getTechnique(recent.id) ?? TECHNIQUES[0] : null;
  const meditation = !isBreathe
    ? (getMeditation(recent.id) ?? getMeditation('body-scan') ?? MEDITATIONS[0])
    : null;

  const title = technique?.name ?? meditation?.name ?? 'Box Breathing';
  const isOpenFlow = isBreathe && !!savedTiming?.isOpenFlow;
  const duration = savedTiming?.minutes ?? technique?.estimatedMinutes ?? meditation?.durationDefault ?? 2;
  const durationDisplay = isOpenFlow ? 'Open Flow' : `${duration} min`;
  const durationA11y = isOpenFlow
    ? 'Open Flow'
    : `${duration} ${duration === 1 ? 'minute' : 'minutes'}`;
  const icon = technique?.icon ?? meditation?.icon ?? 'box';
  const badgeColor = technique?.badgeColor ?? meditation?.badgeColor ?? 'sage';
  const categoryLabel = isBreathe ? 'Breath' : 'Meditation';
  const sessionUrl = isBreathe
    ? `/breathe/${technique?.id ?? 'box'}`
    : `/meditate/${meditation?.id ?? 'body-scan'}`;

  const fgColor = getBadgeFg(badgeColor);

  const handlePress = () => {
    haptics.tick();
    onPressSession(sessionUrl);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        loading
          ? 'Loading recent practice'
          : `${isNewUser ? 'Quick reset' : 'Recent practice'}: ${title}, ${categoryLabel}, ${durationA11y}. Tap to view and ${isNewUser ? 'start' : 'continue'} practice.`
      }
      disabled={loading}
      onPress={handlePress}
      className="active:scale-[0.985]">
      <Card
        className="overflow-hidden"
        style={{
          paddingVertical: cardPadV,
          paddingHorizontal: 16,
          borderRadius: 20,
          backgroundColor: '#FFFFFF',
          borderWidth: 1,
          borderColor: '#EAE6DB',
          shadowColor: '#32281E',
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.05,
          shadowRadius: 8,
          elevation: 2,
        }}>
        <View
          pointerEvents="none"
          className="flex-row items-center justify-between"
          style={{ opacity: loading ? 0 : 1 }}>
          {/* Left: Botanical Emblem + Title & Meta */}
          <View className="flex-row items-center flex-1 pr-2.5">
            <Badge color={badgeColor} size={44} className="mr-3">
              <BotanicalGlyph icon={icon} color={fgColor} size={23} />
            </Badge>

            <View className="flex-1">
              {/* Overline Status Tag */}
              <View className="flex-row items-center gap-1 mb-0.5">
                {!isNewUser && <ClockIcon size={11} color="#8B9088" />}
                <Text
                  maxFontSizeMultiplier={1.2}
                  numberOfLines={1}
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{
                    fontSize: 10,
                    fontWeight: '700',
                    letterSpacing: 0.6,
                    color: '#8B9088',
                  }}>
                  {isNewUser ? 'Quick Reset' : 'Recent Practice'}
                </Text>
              </View>

              {/* Practice Name */}
              <Text
                className="text-zen-charcoal text-lg font-semibold"
                maxFontSizeMultiplier={1.2}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                style={{
                  fontFamily: 'serif',
                  fontSize: 18,
                  fontWeight: '600',
                  color: '#222522',
                  letterSpacing: -0.2,
                }}
                numberOfLines={1}>
                {title}
              </Text>

              {/* Clean Meta: Category & Duration */}
              <Text
                className="text-zen-muted text-xs mt-0.5 font-medium"
                style={{ color: '#6B7068', fontSize: 12 }}>
                {categoryLabel} • {durationDisplay}
              </Text>
            </View>
          </View>

          {/* Right: Tactile Action Pill (non-interactive visual inside outer Pressable) */}
          <View
            pointerEvents="none"
            className="items-center justify-center px-4 py-2 rounded-full"
            style={{
              backgroundColor: '#4E7158',
              shadowColor: '#4E7158',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.18,
              shadowRadius: 4,
              elevation: 2,
            }}>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.25}
              className="text-xs font-semibold text-white tracking-wide"
              style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '600' }}>
              {isNewUser ? 'Start' : 'Continue'}
            </Text>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}
