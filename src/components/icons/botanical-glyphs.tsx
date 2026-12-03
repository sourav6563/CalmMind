import { Circle, Path, Rect, Svg } from 'react-native-svg';

import type { TechniqueIcon } from '@/constants/techniques';

export type BotanicalGlyphProps = {
  icon: TechniqueIcon;
  color?: string;
  size?: number;
};

/**
 * Pure Zen Glyphs — Kanso (Simplicity) & Shibui (Understated Elegance)
 *
 * Each glyph is reduced to its bare, poetic essence:
 * 1 to 3 elements max, graceful 1.8 stroke, zero visual noise.
 *
 * - leaf: A single continuous willow leaf with gentle spine (Calm · Relax)
 * - box: Clean rounded square with centered stillness point (Box · Focus)
 * - moon: Pure nocturnal crescent moon (4-7-8 · Sleep)
 * - wind: Two serene, flowing horizontal breath waves (Slow · Reset)
 * - channels: Two mirrored flowing streams with equilibrium dot (Alternate Nostril · Balance)
 * - lotus: 3 serene blooming petals (Sacred stillness · Silent Meditation)
 * - enso: Open contemplative Zen circle (Stillness)
 * - scan: Minimal seated meditative figure (Body Scan · Relax)
 * - heart: Soft continuous heart outline (Loving Kindness · Kindness)
 * - flower: 4-directional blooming cross mandala (Open Awareness · Presence)
 * - focus: Single calm outer ring with center focus anchor (Focus)
 */
export function BotanicalGlyph({ icon, color = '#4E7158', size = 28 }: BotanicalGlyphProps) {
  const stroke = {
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 36 36">
      {/* ── 1. Leaf: Calm Breathing (Relax) ── */}
      {icon === 'leaf' && (
        <>
          <Path
            d="M9 27c0-10 8-18 18-18-1 10-8 18-18 18Z"
            {...stroke}
          />
          <Path d="M10 26c5-5 9-9 16-16" {...stroke} strokeWidth={1.4} opacity={0.6} />
        </>
      )}

      {/* ── 2. Box: Box Breathing (Focus) ── */}
      {icon === 'box' && (
        <Rect x={8} y={8} width={20} height={20} rx={5.5} {...stroke} />
      )}

      {/* ── 3. Moon: 4 - 7 - 8 (Sleep) ── */}
      {icon === 'moon' && (
        <Path
          d="M21 7.5a10.5 10.5 0 1 0 4.5 19 11 11 0 0 1-4.5-19Z"
          {...stroke}
        />
      )}

      {/* ── 4. Wind / Ripple: Slow Breathing (Reset) ── */}
      {icon === 'wind' && (
        <>
          <Path d="M7 14c3.5-2.5 7-2.5 11 0s7.5 2.5 11 0" {...stroke} />
          <Path d="M7 22c3.5-2.5 7-2.5 11 0s7.5 2.5 11 0" {...stroke} opacity={0.65} />
        </>
      )}

      {/* ── 5. Channels: Alternate Nostril (Balance) ── */}
      {icon === 'channels' && (
        <>
          <Path d="M12 8c-4 5.5-4 14.5 0 20" {...stroke} />
          <Path d="M24 8c4 5.5 4 14.5 0 20" {...stroke} />
          <Circle cx={18} cy={18} r={2} fill={color} />
        </>
      )}

      {/* ── Waves: Gentle breath flow ── */}
      {icon === 'waves' && (
        <>
          <Path d="M7 15c3-2.5 6-2.5 9 0s6 2.5 9 0" {...stroke} />
          <Path d="M7 21c3-2.5 6-2.5 9 0s6 2.5 9 0" {...stroke} opacity={0.65} />
        </>
      )}

      {/* ── Lotus: Sacred stillness ── */}
      {icon === 'lotus' && (
        <>
          <Path d="M18 8c-3 5-3 12 0 16 3-4 3-11 0-16Z" {...stroke} />
          <Path d="M15.5 21c-5-1-8-5-8-10 4 1 7 5 8 10Z" {...stroke} />
          <Path d="M20.5 21c5-1 8-5 8-10-4 1-7 5-8 10Z" {...stroke} />
          <Path
            d="M10.5 26.2c4.5 1.6 10.5 1.6 15 0"
            {...stroke}
            strokeWidth={1.6}
            opacity={0.6}
          />
        </>
      )}

      {/* ── Scan: Seated meditative posture ── */}
      {icon === 'scan' && (
        <>
          <Circle cx={18} cy={10} r={3.5} {...stroke} />
          <Path d="M12 26c1-5 3-8 6-8s5 3 6 8" {...stroke} />
          <Path d="M9 26h18" {...stroke} />
        </>
      )}

      {/* ── Heart: Loving kindness ── */}
      {icon === 'heart' && (
        <Path
          d="M18 28S8 21 8 14a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 7-10 14-10 14Z"
          {...stroke}
        />
      )}

      {/* ── Flower: Open awareness ── */}
      {icon === 'flower' && (
        <>
          <Circle cx={18} cy={18} r={2.5} fill={color} />
          <Path d="M18 8v4M18 24v4M8 18h4M24 18h4" {...stroke} />
        </>
      )}

      {/* ── Focus: Concentric steady rings ── */}
      {icon === 'focus' && (
        <>
          <Circle cx={18} cy={18} r={10} {...stroke} />
          <Circle cx={18} cy={18} r={2} fill={color} />
        </>
      )}

      {/* ── Breath: Physiological Sigh (Double-breath expansion) ── */}
      {icon === 'breath' && (
        <>
          <Path d="M12 24c2-6.5 4-10 6-10s4 3.5 6 10" {...stroke} />
          <Path d="M7 26c3.5-10.5 7-15 11-15s7.5 4.5 11 15" {...stroke} opacity={0.6} />
        </>
      )}

      {/* ── Enso: Open Zen stillness ring (Silent Meditation) ── */}
      {icon === 'enso' && (
        <Path d="M24.1 10.7a9.5 9.5 0 1 0 3.1 4.8" {...stroke} />
      )}
    </Svg>
  );
}
