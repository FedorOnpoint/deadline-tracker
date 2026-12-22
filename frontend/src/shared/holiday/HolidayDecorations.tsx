import { useEffect, useRef, useState } from 'react';
import { animateHolidayStickers } from './holidayMotion';
import { HolidaySnowfall } from './HolidaySnowfall';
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
  const [gathered, setGathered] = useState(false);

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
        <button
          type="button"
          className="holiday-collect"
          disabled={gathered}
          onClick={() => {
            motion.current?.gather();
            setGathered(true);
          }}
        >
          {gathered ? 'Стикеры собраны' : 'Собрать стикеры'}
        </button>
        <div className="holiday-message">
          <span className="holiday-eyebrow">МАНДАРИНЫ, ПЛАНЫ И НЕМНОГО ЧУДА</span>
          <p>
            Пусть всё важное сбудется<span aria-hidden="true"> ✳</span>
          </p>
          <span className="holiday-hint">Двойное нажатие — хлоп! Вернусь через 10 секунд.</span>
        </div>
        <div className="holiday-scene" ref={scene} role="group" aria-label="Новогодние стикеры">
          {stickers.map(({ key, name }) => (
            <button
              type="button"
              className="holiday-sticker"
              data-slot={key}
              data-sticker={key}
              key={key}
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
