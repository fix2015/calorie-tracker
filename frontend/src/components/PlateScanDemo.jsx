import { useEffect, useState } from 'react';
import { useTranslation } from '../i18n';
import { prefersReducedMotion, useCountUp } from '../services/useCountUp';

const DAY = 2000;
const RIM = 2 * Math.PI * 186;

// A mound with loose grains; positions are fixed so the drawing never changes between renders
const Rice = () => (
  <g>
    <path d="M84 246C82 214 116 194 148 198C182 198 204 220 200 250C198 282 170 296 140 292C106 292 84 276 84 246Z" fill="#FFFAEC" stroke="#E9DDBB" strokeWidth="3" />
    {Array.from({ length: 34 }, (_, i) => {
      const r = 46 * Math.sqrt((i + 0.5) / 34);
      const x = 142 + r * Math.cos(i * 2.4);
      const y = 246 + r * 0.85 * Math.sin(i * 2.4);
      return <ellipse key={i} cx={x} cy={y} rx="7" ry="2.6" transform={`rotate(${(i * 53) % 180} ${x} ${y})`} fill="#fff" stroke="#DCCB9C" strokeWidth="1.3" />;
    })}
  </g>
);

const Tomato = ({ x, y, r }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill="#E5482F" />
    <circle cx={x} cy={y} r={r * 0.72} fill="#F47A5C" />
    {[0, 120, 240].map((a) => <ellipse key={a} cx={x} cy={y - r * 0.38} rx={r * 0.18} ry={r * 0.26} fill="#FFD9A0" transform={`rotate(${a} ${x} ${y})`} />)}
  </g>
);

const Leaf = ({ x, y, a, s = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
    <path d="M0 0C-22-18-20-52 0-68C20-52 22-18 0 0Z" fill="#58A938" />
    <path d="M0-4V-56" stroke="#A9DB7C" strokeWidth="3" strokeLinecap="round" />
  </g>
);

// Food drawings inside a 400×400 plate; `at` is where the label sits, in % of the plate box.
const MEALS = [
  {
    key: 'salmon',
    items: [
      { key: 'salmonFillet', grams: 120, kcal: 250, at: [70, 21] },
      { key: 'avocado', grams: 50, kcal: 80, at: [23, 26] },
      { key: 'rice', grams: 150, kcal: 195, at: [25, 76] },
      { key: 'tomatoes', grams: 60, kcal: 11, at: [75, 79] },
    ],
    art: (
      <>
        <g transform="rotate(18 250 165)">
          <path d="M180 140C200 112 300 108 326 140C338 158 330 196 306 206C268 220 204 216 186 198C172 184 170 156 180 140Z" fill="#F0805A" />
          {[0, 1, 2, 3].map((i) => <path key={i} d={`M${206 + i * 28} 126C${222 + i * 28} 146 ${222 + i * 28} 182 ${204 + i * 28} 206`} stroke="#FFC3A6" strokeWidth="6" fill="none" strokeLinecap="round" />)}
        </g>
        <g transform="rotate(-28 128 142)">
          <path d="M128 88C152 102 170 132 162 162C156 186 100 186 94 162C86 132 104 102 128 88Z" fill="#3F7F2B" />
          <path d="M128 98C146 110 160 134 154 158C149 176 107 176 102 158C96 134 110 110 128 98Z" fill="#DDE88E" />
          <circle cx="128" cy="150" r="17" fill="#8A5530" />
        </g>
        <Rice />
        <Tomato x={244} y={264} r={24} /><Tomato x={290} y={250} r={20} /><Tomato x={262} y={304} r={19} />
      </>
    ),
  },
  {
    key: 'porridge',
    items: [
      { key: 'banana', grams: 80, kcal: 71, at: [26, 25] },
      { key: 'peanutButter', grams: 15, kcal: 88, at: [74, 26] },
      { key: 'oats', grams: 250, kcal: 180, at: [27, 78] },
      { key: 'blueberries', grams: 40, kcal: 23, at: [75, 76] },
    ],
    art: (
      <>
        <circle cx="200" cy="200" r="128" fill="#EFDDB8" />
        <circle cx="200" cy="200" r="112" fill="#F6E8CB" />
        {[[128, 150], [160, 128], [120, 190], [158, 172], [138, 226]].map(([x, y]) => (
          <g key={`${x}${y}`}><circle cx={x} cy={y} r="23" fill="#F8D65A" /><circle cx={x} cy={y} r="18" fill="#FFF0AE" /><circle cx={x} cy={y} r="4" fill="#C9A23C" /></g>
        ))}
        <path d="M214 140C240 108 292 130 280 164C270 190 226 184 236 160C242 146 262 150 258 162" stroke="#B9763A" strokeWidth="15" fill="none" strokeLinecap="round" />
        {[[232, 238], [260, 226], [250, 262], [280, 250], [222, 272], [206, 248], [270, 280]].map(([x, y]) => (
          <g key={`${x}${y}`}><circle cx={x} cy={y} r="14" fill="#44508F" /><circle cx={x - 3} cy={y - 4} r="5" fill="#8290CC" /></g>
        ))}
      </>
    ),
  },
  {
    key: 'pizza',
    items: [
      { key: 'pizzaSlices', grams: 220, kcal: 585, at: [30, 24] },
      { key: 'olives', grams: 20, kcal: 29, at: [79, 40] },
      { key: 'salad', grams: 60, kcal: 12, at: [70, 81] },
    ],
    art: (
      <>
        <Leaf x={262} y={318} a={-28} /><Leaf x={262} y={318} a={22} /><Leaf x={272} y={312} a={68} s={0.9} /><Leaf x={250} y={322} a={-72} s={0.9} />
        {[[0, 0, 0], [84, 26, 14]].map(([dx, dy, r]) => (
          <g key={dx} transform={`translate(${dx} ${dy}) rotate(${r} 150 180)`}>
            <path d="M88 116C120 92 178 90 212 112L156 272Z" fill="#F7C64B" />
            <path d="M82 124C116 92 182 88 218 118" stroke="#D08A3C" strokeWidth="20" fill="none" strokeLinecap="round" />
            <circle cx="132" cy="146" r="14" fill="#E5482F" /><circle cx="172" cy="156" r="14" fill="#E5482F" /><circle cx="152" cy="198" r="13" fill="#E5482F" />
            <path d="M148 168q12-12 20 0q-10 10-20 0Z" fill="#58A938" />
          </g>
        ))}
        {[[304, 196], [318, 226], [296, 236]].map(([x, y]) => (
          <g key={x}><circle cx={x} cy={y} r="13" fill="#3B3340" /><circle cx={x} cy={y} r="5" fill="#8C7F92" /></g>
        ))}
      </>
    ),
  },
];

/**
 * Landing hero: a plate whose rim is the calorie ring. "Scanning" it reveals each food with grams and
 * calories and fills the rim with the meal's share of a day. Runs once on load, then only when a meal is picked.
 */
export default function PlateScanDemo() {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const meal = MEALS[index];
  // -1 = scanning; otherwise the number of foods revealed so far
  const [found, setFound] = useState(() => (prefersReducedMotion() ? 99 : -1));

  useEffect(() => {
    if (found >= meal.items.length) return undefined;
    const timer = setTimeout(() => setFound((n) => n + 1), found < 0 ? 1700 : 380);
    return () => clearTimeout(timer);
  }, [found, meal]);

  const pick = (i) => {
    setIndex(i);
    setFound(prefersReducedMotion() ? 99 : -1);
  };

  const scanning = found < 0;
  const kcal = meal.items.slice(0, Math.max(found, 0)).reduce((sum, it) => sum + it.kcal, 0);
  const shown = useCountUp(kcal);

  return (
    <div className="plate-demo">
      <div className={`plate${scanning ? ' is-scanning' : ''}`}>
        <svg viewBox="0 0 400 400" role="img" aria-label={t(`landing.meal.${meal.key}`)}>
          <circle cx="200" cy="200" r="186" className="plate-rim" />
          <circle
            cx="200" cy="200" r="186" className="plate-rim-fill" transform="rotate(-90 200 200)"
            strokeDasharray={RIM} strokeDashoffset={RIM * (1 - Math.min(1, kcal / DAY))}
          />
          <circle cx="200" cy="200" r="168" fill="#fff" />
          <circle cx="200" cy="200" r="138" fill="#F7FAF5" stroke="#E6EFE0" strokeWidth="2" />
          <g key={meal.key} className="plate-food">{meal.art}</g>
        </svg>
        <span className="plate-scanline" aria-hidden="true" />
        {meal.items.map((it, i) => i < found && (
          <span key={`${meal.key}-${it.key}`} className="plate-label" style={{ left: `${it.at[0]}%`, top: `${it.at[1]}%` }}>
            <strong>{t(`landing.food.${it.key}`)}</strong>
            <span>{it.grams} {t('unit.g')}, {it.kcal} {t('common.kcal')}</span>
          </span>
        ))}
      </div>

      <p className="plate-total">
        {scanning ? <span className="plate-total-note">{t('landing.demoScanning')}</span> : (
          <>
            <strong>{shown} {t('common.kcal')}</strong>
            <span className="plate-total-note">{t('landing.demoShare', Math.round((shown / DAY) * 100))}</span>
          </>
        )}
      </p>

      <div className="plate-picker" role="group" aria-label={t('landing.demoPick')}>
        {MEALS.map((m, i) => (
          <button key={m.key} type="button" aria-pressed={i === index} onClick={() => pick(i)}>{t(`landing.meal.${m.key}`)}</button>
        ))}
      </div>
      <p className="plate-disclaimer">{t('landing.demoNote')}</p>
    </div>
  );
}
