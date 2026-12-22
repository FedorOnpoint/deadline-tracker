import { useEffect, useRef, useState } from 'react';
import { animateHolidayStickers } from './holidayMotion';
import { HolidaySnowfall } from './HolidaySnowfall';
import { gatherEffects, type GatherEffect } from './holidayGatherEffects';
import './holiday.css';

const stickers = [
  { key: 'dumpling', name: 'Вареник в шапке' },
  { key: 'tree', name: 'Ёлочка' },
  { key: 'tangerine', name: 'Мандарин' },
  { key: 'cocoa', name: 'Какао' },
  { key: 'gift', name: 'Подарок' },
  { key: 'clock', name: 'Новогодние часы' },
] as const;

export function HolidayDecorations({ shuffleRevision }: { shuffleRevision: number }) {
  const scene = useRef<HTMLDivElement>(null);
  const [effect, setEffect] = useState<GatherEffect | 'random'>('random');

  const motion = useRef<ReturnType<typeof animateHolidayStickers> | null>(null);

  useEffect(() => {
    const animation = animateHolidayStickers(scene.current!);
    motion.current = animation;
    return () => {
      animation.dispose();
      motion.current = null;
    };
  }, []);

  useEffect(() => {
    if (shuffleRevision > 0) motion.current?.shuffle();
  }, [shuffleRevision]);

  return (
    <>
      <HolidaySnowfall />
      <div className="holiday-season">
        <div className="holiday-controls">
          <select
            className="holiday-effect-select"
            aria-label="Эффект сбора стикеров"
            value={effect}
            onChange={(event) =>
              setEffect(
                gatherEffects.find((entry) => entry.value === event.target.value)?.value ??
                  'random',
              )
            }
          >
            <option value="random">Случайный эффект</option>
            {gatherEffects.map((entry) => (
              <option value={entry.value} key={entry.value}>
                {entry.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="holiday-collect"
            onClick={() => {
              const selected =
                effect === 'random'
                  ? gatherEffects[Math.floor(Math.random() * gatherEffects.length)].value
                  : effect;
              motion.current?.gather(selected);
            }}
          >
            Собрать стикеры
          </button>
        </div>
        <div className="holiday-message">
          <span className="holiday-eyebrow">МАНДАРИНЫ, ПЛАНЫ И НЕМНОГО ЧУДА</span>
          <p>
            Пусть всё важное сбудется<span aria-hidden="true"> ✳</span>
          </p>
          <span className="holiday-hint">
            Можно перетаскивать. Двойное нажатие — хлоп! Вернусь через 10 секунд.
          </span>
        </div>
        <div className="holiday-scene" ref={scene} role="group" aria-label="Новогодние стикеры">
          {stickers.map(({ key, name }, index) => (
            <button
              type="button"
              className="holiday-sticker"
              data-slot={key}
              data-sticker={key}
              key={key}
              style={{ gridColumn: index + 1 }}
              aria-label={`Лопнуть стикер «${name}»`}
              title="Двойной клик или двойной тап. Вернётся через 10 секунд."
            >
              <span className="holiday-travel" aria-hidden="true">
                <span className="holiday-float">
                  <img
                    className="holiday-sticker-fallback"
                    src={`/holiday/${key}.png`}
                    alt=""
                    draggable="false"
                  />
                  <canvas className="holiday-sticker-art" />
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
