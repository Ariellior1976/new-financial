import { useMemo, useRef, useState } from 'react';
import { Landmark, X } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useEscapeClose } from '../data/useEscapeClose';
import Term from '../glossary/Term';
import { ils } from '../portfolio/store';
import { commissionShare, feeTable, usdTax } from './calc';
import './guide.css';

type Lang = 'he' | 'en';

interface Props {
  lang: Lang;
  onClose: () => void;
  onOpenPortfolio: () => void;
}

const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);

function NumField({ label, value, onChange, min, max, step, suffix, id }: {
  label: string; value: number; onChange: (v: number) => void; min: number; max: number; step: number; suffix?: string; id: string;
}) {
  return (
    <label className="g-field" htmlFor={id}>
      <span>{label}</span>
      <span className="g-input">
        <input id={id} type="number" inputMode="decimal" min={min} max={max} step={step} value={value}
          onChange={e => onChange(clamp(Number(e.target.value), min, max))} />
        {suffix && <span className="g-suffix">{suffix}</span>}
      </span>
    </label>
  );
}

/** Moving from the virtual portfolio to real money: what costs add up to, account types, and tax. */
export default function RealMoneyGuide({ lang, onClose, onOpenPortfolio }: Props) {
  const he = lang === 'he';
  const overlayRef = useRef<HTMLDivElement>(null);
  useEscapeClose(overlayRef, onClose);
  const [tab, setTab] = useState<'costs' | 'accounts' | 'tax'>('costs');

  const tabs = [
    { id: 'costs' as const, label: he ? 'כמה עולות העמלות' : 'What fees cost' },
    { id: 'accounts' as const, label: he ? 'איפה פותחים חשבון' : 'Where to open an account' },
    { id: 'tax' as const, label: he ? 'מס על הרווח' : 'Tax on gains' },
  ];

  return (
    <div className="modal-overlay" ref={overlayRef} onClick={onClose}>
      <div className="modal-content learn-modal guide-modal" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="guide-title">
        <div className="modal-header">
          <h2 id="guide-title"><Landmark size={22} aria-hidden="true" />{he ? 'מעבר לכסף אמיתי' : 'Moving to real money'}</h2>
          <button className="close-btn" onClick={onClose} aria-label={he ? 'סגירה' : 'Close'}><X size={24} /></button>
        </div>
        <div className="g-tabs" role="tablist" aria-label={he ? 'חלקי המדריך' : 'Guide sections'}>
          {tabs.map(t => (
            <button key={t.id} type="button" role="tab" id={`g-tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`g-panel-${t.id}`}
              className={`g-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </div>
        <div className="modal-body security-body" role="tabpanel" id={`g-panel-${tab}`} aria-labelledby={`g-tab-${tab}`}>
          {tab === 'costs' && <Costs lang={lang} />}
          {tab === 'accounts' && <Accounts lang={lang} onOpenPortfolio={onOpenPortfolio} />}
          {tab === 'tax' && <Tax lang={lang} />}
          <p className="sc-note g-disclaimer">
            {he
              ? 'מידע כללי לצורכי לימוד, נכון לדצמבר 2026. הוא לא מתחשב במצב האישי שלך ואינו ייעוץ השקעות או ייעוץ מס. כללי המס והעמלות משתנים, ולשאלות על המצב שלך כדאי לפנות ליועץ מס או לרואה חשבון.'
              : 'General information for learning, as of December 2026. It does not consider your situation and is not investment or tax advice. Tax rules and fees change; for your own case, ask a tax adviser or an accountant.'}
          </p>
        </div>
      </div>
    </div>
  );
}

function Costs({ lang }: { lang: Lang }) {
  const he = lang === 'he';
  const [initial, setInitial] = useState(10000);
  const [monthly, setMonthly] = useState(500);
  const [years, setYears] = useState(20);
  const [gross, setGross] = useState(7);
  const [low, setLow] = useState(0.1);
  const [high, setHigh] = useState(1);
  const rows = useMemo(() => feeTable(initial, monthly, years, gross, low, high), [initial, monthly, years, gross, low, high]);
  const last = rows[rows.length - 1];
  const gap = last.low - last.high;
  const monthsOfDeposits = monthly > 0 ? gap / monthly : 0;
  const yearsOfDeposits = Math.round(monthsOfDeposits / 12);
  const depositsText = gap <= 0 || monthsOfDeposits < 1 ? ''
    : monthsOfDeposits < 24
      ? (he ? ` זה בערך מה שהפקדת ב-${Math.round(monthsOfDeposits)} חודשים.` : ` That is about ${Math.round(monthsOfDeposits)} months of deposits.`)
      : (he ? ` זה בערך מה שהפקדת ב-${yearsOfDeposits} שנים.` : ` That is about ${yearsOfDeposits} years of deposits.`);

  const [buy, setBuy] = useState(500);
  const [cPct, setCPct] = useState(0.1);
  const [cMin, setCMin] = useState(5);
  const c = commissionShare(buy, cPct, cMin);

  return (
    <>
      <section className="sc-section">
        <h3 className="sc-title">{he ? 'כמה עולים דמי ניהול לאורך זמן' : 'What a management fee costs over time'}</h3>
        <p className="g-p">
          {he
            ? <>ה<Term id="management-fee">דמי ניהול</Term> יורדים מהכסף כל שנה, גם בשנים של הפסד. אפשר לשנות את המספרים ולראות מה קורה לסכום בסוף התקופה.</>
            : <>A <Term id="management-fee">management fee</Term> comes off your money every year, losing years included. Change the numbers to see what happens to the final amount.</>}
        </p>
        <div className="g-form">
          <NumField id="g-initial" label={he ? 'סכום בהתחלה' : 'Starting amount'} value={initial} onChange={setInitial} min={0} max={10_000_000} step={1000} suffix="₪" />
          <NumField id="g-monthly" label={he ? 'הפקדה בכל חודש' : 'Monthly deposit'} value={monthly} onChange={setMonthly} min={0} max={100_000} step={100} suffix="₪" />
          <NumField id="g-years" label={he ? 'מספר שנים' : 'Years'} value={years} onChange={v => setYears(Math.round(v) || 1)} min={1} max={50} step={1} />
          <NumField id="g-gross" label={he ? 'תשואה שנתית לפני דמי ניהול' : 'Yearly return before fees'} value={gross} onChange={setGross} min={-10} max={20} step={0.5} suffix="%" />
          <NumField id="g-low" label={he ? 'דמי ניהול נמוכים' : 'Low fee'} value={low} onChange={setLow} min={0} max={5} step={0.05} suffix="%" />
          <NumField id="g-high" label={he ? 'דמי ניהול גבוהים' : 'High fee'} value={high} onChange={setHigh} min={0} max={5} step={0.05} suffix="%" />
        </div>
        <p className="sc-note">
          {he
            ? 'לשם השוואה: בקרן מחקה מדד דמי הניהול הם לרוב עשיריות האחוז, ובקרן מנוהלת אחוז ויותר. בכרטיס של כל קרן באתר מופיע השיעור שלה.'
            : 'For comparison: index funds usually charge tenths of a percent, actively managed funds one percent or more. Each fund\'s card on this site shows its rate.'}
        </p>

        <div className="g-results" aria-live="polite">
          <div className="fact"><div className="fact-label">{he ? `עם ${low}% בשנה` : `At ${low}% a year`}</div><div className="fact-value">{ils(last.low, lang)}</div></div>
          <div className="fact"><div className="fact-label">{he ? `עם ${high}% בשנה` : `At ${high}% a year`}</div><div className="fact-value">{ils(last.high, lang)}</div></div>
          <div className="fact"><div className="fact-label">{he ? 'סך כל ההפקדות' : 'Total deposited'}</div><div className="fact-value">{ils(last.deposited, lang)}</div></div>
        </div>
        {Math.abs(gap) >= 1 && (
          <p className="profile-note">
            {he
              ? <>ההפרש אחרי {years} שנים הוא <strong>{ils(Math.abs(gap), lang)}</strong>.{depositsText}</>
              : <>After {years} years the difference is <strong>{ils(Math.abs(gap), lang)}</strong>.{depositsText}</>}
          </p>
        )}

        <div className="g-chart" role="img" aria-label={he
          ? `גרף: הסכום לאורך ${years} שנים בשני שיעורי דמי הניהול. בסוף: ${ils(last.low, lang)} מול ${ils(last.high, lang)}.`
          : `Chart: the amount over ${years} years at both fee rates. At the end: ${ils(last.low, lang)} against ${ils(last.high, lang)}.`}>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={rows} margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--panel-border)" />
              <XAxis dataKey="year" stroke="var(--text-muted)" reversed={he} tickFormatter={y => (he ? `שנה ${y}` : `Y${y}`)} minTickGap={24} />
              <YAxis stroke="var(--text-muted)" width={64} orientation={he ? 'right' : 'left'} tickFormatter={x => Number(x).toLocaleString()} />
              <Tooltip
                contentStyle={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 8 }}
                labelFormatter={y => (he ? `שנה ${y}` : `Year ${y}`)}
                formatter={(x, n) => [ils(Number(x), lang), n]}
              />
              <Area name={he ? `דמי ניהול ${low}%` : `${low}% fee`} dataKey="low" stroke="var(--accent)" fill="var(--accent)" fillOpacity={0.18} strokeWidth={2} isAnimationActive={false} />
              <Area name={he ? `דמי ניהול ${high}%` : `${high}% fee`} dataKey="high" stroke="#94a3b8" fill="#94a3b8" fillOpacity={0.12} strokeWidth={2} isAnimationActive={false} />
              <Area name={he ? 'סך ההפקדות' : 'Deposited'} dataKey="deposited" stroke="#94a3b8" strokeDasharray="5 4" fill="none" strokeWidth={1.5} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <p className="sc-note">
          {he
            ? 'הנחות החישוב: הפקדה בתחילת כל חודש, ותשואה קבועה בכל שנה. בפועל התשואה משתנה משנה לשנה ויכולה להיות שלילית. התשואה שבחרת אינה תחזית.'
            : 'Assumptions: a deposit at the start of each month and the same return every year. Real returns change from year to year and can be negative. The return you chose is not a forecast.'}
        </p>
      </section>

      <section className="sc-section">
        <h3 className="sc-title">{he ? 'עמלת מינימום על קנייה קטנה' : 'A minimum commission on a small buy'}</h3>
        <p className="g-p">
          {he
            ? <>הרבה גופים גובים <Term id="commission">עמלת קנייה</Term> באחוזים, אבל לא פחות מסכום קבוע. בקנייה קטנה הסכום הקבוע הוא שקובע.</>
            : <>Many providers charge a <Term id="commission">commission</Term> as a percentage, but no less than a fixed amount. On a small buy, the fixed amount decides.</>}
        </p>
        <div className="g-form">
          <NumField id="g-buy" label={he ? 'סכום הקנייה' : 'Purchase amount'} value={buy} onChange={setBuy} min={0} max={1_000_000} step={100} suffix="₪" />
          <NumField id="g-cpct" label={he ? 'עמלה באחוזים' : 'Commission %'} value={cPct} onChange={setCPct} min={0} max={2} step={0.01} suffix="%" />
          <NumField id="g-cmin" label={he ? 'עמלת מינימום' : 'Minimum fee'} value={cMin} onChange={setCMin} min={0} max={100} step={1} suffix="₪" />
        </div>
        <p className="profile-note" aria-live="polite">
          {he
            ? <>העמלה תהיה {ils(c.fee, lang, 2)}, שהם <strong>{c.share.toFixed(2)}%</strong> מהקנייה. המחיר צריך לעלות בשיעור הזה רק כדי להחזיר את העמלה, ועוד פעם דומה במכירה.</>
            : <>The fee is {ils(c.fee, lang, 2)}, which is <strong>{c.share.toFixed(2)}%</strong> of the buy. The price has to rise that much just to cover it, and about the same again when you sell.</>}
        </p>
      </section>
    </>
  );
}

const ACCOUNTS: { id: string; name: Record<Lang, string>; rows: Record<Lang, string>[] }[] = [
  {
    id: 'bank',
    name: { he: 'חשבון מסחר בבנק', en: 'A trading account at a bank' },
    rows: [
      { he: 'נפתח ליד חשבון העו״ש, בדרך כלל באתר או באפליקציה של הבנק.', en: 'Opened next to your current account, usually on the bank\'s site or app.' },
      { he: 'מפוקח בישראל. הבנק מנכה את המס בעצמו ומעביר אותו לרשות המסים.', en: 'Supervised in Israel. The bank withholds the tax and passes it to the Tax Authority.' },
      { he: 'העמלות ודמי המשמרת לרוב גבוהים יותר, ואפשר לבקש הנחה. כדאי לבדוק גם את עמלת המרת המטבע לניירות ערך בחו״ל.', en: 'Commissions and custody fees are often higher, and you can ask for a discount. Check the currency conversion fee for foreign securities too.' },
    ],
  },
  {
    id: 'il-broker',
    name: { he: 'בית השקעות או ברוקר ישראלי', en: 'An Israeli brokerage' },
    rows: [
      { he: 'חברה שעיסוקה מסחר בניירות ערך. החשבון נפתח באינטרנט ומעבירים אליו כסף מהבנק.', en: 'A firm whose business is trading securities. You open the account online and transfer money from your bank.' },
      { he: 'מפוקח בישראל, וגם כאן המס מנוכה אוטומטית.', en: 'Supervised in Israel, and here too the tax is withheld for you.' },
      { he: 'העמלות לרוב נמוכות מבבנק. חלק מהגופים לא גובים דמי משמרת. קנייה בחו״ל כרוכה בהמרה לדולרים ובעמלה עליה.', en: 'Fees are usually lower than at a bank. Some charge no custody fee. Buying abroad involves converting to dollars and a fee for that.' },
    ],
  },
  {
    id: 'foreign',
    name: { he: 'ברוקר זר', en: 'A foreign broker' },
    rows: [
      { he: 'חברה מחו״ל שמאפשרת לתושבי ישראל לפתוח חשבון. הכסף מועבר אליה בהעברה בינלאומית.', en: 'A company abroad that lets Israeli residents open an account. Money goes there by international transfer.' },
      { he: 'מפוקח במדינה שלו ולא בישראל. כדאי לבדוק מי הרגולטור ומה מבטח את הכסף אם החברה נסגרת.', en: 'Supervised in its own country, not in Israel. Check who the regulator is and what protects the money if the firm closes.' },
      { he: 'המס לא מנוכה. צריך לדווח לרשות המסים ולשלם בעצמך, ולרוב גם להגיש דוח שנתי.', en: 'Tax is not withheld. You report to the Tax Authority and pay it yourself, and usually file an annual return.' },
      { he: 'העמלות לרוב הנמוכות מבין השלושה. לפי החוק בארה״ב, מי שאינו תושב ארה״ב ומחזיק מניות אמריקאיות בשווי של יותר מ-60,000 דולר עלול לחייב את היורשים במס עיזבון אמריקאי.', en: 'Fees are often the lowest of the three. Under US law, a non-US resident holding over $60,000 of US stocks may leave heirs liable for US estate tax.' },
    ],
  },
];

function Accounts({ lang, onOpenPortfolio }: { lang: Lang; onOpenPortfolio: () => void }) {
  const he = lang === 'he';
  return (
    <>
      <section className="sc-section">
        <h3 className="sc-title">{he ? 'שלושה סוגים של חשבון מסחר' : 'Three kinds of trading account'}</h3>
        <p className="g-p">
          {he
            ? 'אותה מניה או קרן נקנית באותו מחיר בכל אחד מהם. ההבדלים הם בעמלות, במי שמפקח על הגוף, ובמי שמטפל במס. האתר לא משווה חברות מסוימות.'
            : 'The same stock or fund costs the same in each. The differences are the fees, who supervises the firm, and who deals with the tax. This site does not compare specific companies.'}
        </p>
        <div className="g-accounts">
          {ACCOUNTS.map(a => (
            <article key={a.id} className="g-account">
              <h4>{a.name[lang]}</h4>
              <ul>{a.rows.map((r, i) => <li key={i}>{r[lang]}</li>)}</ul>
            </article>
          ))}
        </div>
      </section>
      <section className="sc-section">
        <h3 className="sc-title">{he ? 'מה לבדוק לפני שפותחים' : 'What to check before opening one'}</h3>
        <ul className="g-list">
          <li>{he ? 'שהגוף מחזיק ברישיון. רשות ניירות ערך מפרסמת באתר שלה את רשימות בעלי הרישיון בישראל.' : 'That the firm is licensed. The Israel Securities Authority publishes the lists of licence holders on its site.'}</li>
          <li>{he ? <>כל העלויות יחד: <Term id="commission">עמלת קנייה ומכירה</Term>, <Term id="custody-fee">דמי משמרת</Term>, <Term id="fx-fee">עמלת המרת מטבע</Term>, ועמלת מינימום.</> : <>All costs together: <Term id="commission">commission</Term>, <Term id="custody-fee">custody fee</Term>, <Term id="fx-fee">currency conversion fee</Term> and any minimum.</>}</li>
          <li>{he ? 'מי מנכה את המס. אם אף אחד, הדיווח עליך.' : 'Who withholds the tax. If nobody does, reporting is up to you.'}</li>
          <li>{he ? <>למניות אמריקאיות: טופס <Term id="w8ben">W-8BEN</Term>. בלעדיו מנוכה בארה״ב מס גבוה יותר על דיבידנדים.</> : <>For US stocks: form <Term id="w8ben">W-8BEN</Term>. Without it, more tax is withheld in the US on dividends.</>}</li>
          <li>{he ? 'גוף שמבטיח תשואה, או לוחץ להפקיד מהר, הוא סימן אזהרה.' : 'A firm that promises returns or pushes you to deposit quickly is a warning sign.'}</li>
        </ul>
        <p className="sc-note">
          {he ? 'לפני חשבון אמיתי כדאי לבדוק גם קרן השתלמות וקופת גמל להשקעה, שיש להן הטבות מס.' : 'Before a real account, also look at a study fund and an investment provident fund, which have tax benefits.'}
        </p>
        <button type="button" className="link-btn" onClick={onOpenPortfolio}>{he ? 'עוד לא בטוחים? אפשר להמשיך לתרגל בתיק הווירטואלי' : 'Not sure yet? Keep practising in the virtual portfolio'}</button>
      </section>
    </>
  );
}

function Tax({ lang }: { lang: Lang }) {
  const he = lang === 'he';
  const [buyUSD, setBuyUSD] = useState(2500);
  const [buyRate, setBuyRate] = useState(3.6);
  const [sellUSD, setSellUSD] = useState(3200);
  const [sellRate, setSellRate] = useState(3.8);
  const r = usdTax(buyUSD, buyRate, sellUSD, sellRate);
  const usdGainAtSell = r.gainUSD * sellRate;
  const fxPart = r.gainILS - usdGainAtSell;
  // Plain digits for the equation: the Hebrew currency format adds direction marks that scramble it.
  const n0 = (v: number) => Math.round(v).toLocaleString('en-US');
  const eq = (amount: number, rate: number, total: number) => `$${n0(amount)} × ${rate} = ₪${n0(total)}`;
  const usd = (v: number) => v.toLocaleString(he ? 'he-IL' : 'en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

  return (
    <>
      <section className="sc-section">
        <h3 className="sc-title">{he ? 'מה צריך לדעת על המס' : 'What to know about the tax'}</h3>
        <ul className="g-list">
          <li>{he ? <>על רווח ממכירת נייר ערך משלמים <Term id="capital-gains-tax">מס רווח הון</Term> של 25% לרוב המשקיעים. מי שיש לו הכנסה שנתית גבוהה משלם גם מס יסף.</> : <>Gains from selling a security are subject to <Term id="capital-gains-tax">capital gains tax</Term> of 25% for most investors. People with a high yearly income also pay a surtax.</>}</li>
          <li>{he ? 'המס משולם רק כשמוכרים. כל עוד מחזיקים, אין מס על הרווח.' : 'The tax is paid only on sale. While you hold, there is no tax on the gain.'}</li>
          <li>{he ? <>הפסד שמומש באותה שנה מקטין את הרווח החייב במס. זה נקרא <Term id="loss-offset">קיזוז הפסדים</Term>.</> : <>A loss realised in the same year reduces the taxable gain. This is called <Term id="loss-offset">loss offsetting</Term>.</>}</li>
          <li>{he ? 'על דיבידנד משלמים 25%. במניות אמריקאיות הוא מנוכה בארה״ב אם מילאת W-8BEN.' : 'Dividends are taxed at 25%. For US stocks it is withheld in the US if you filled in W-8BEN.'}</li>
          <li>{he ? 'בבנק ובבית השקעות ישראלי המס מנוכה בשבילך. בברוקר זר מדווחים ומשלמים לבד.' : 'At an Israeli bank or brokerage the tax is withheld for you. With a foreign broker you report and pay yourself.'}</li>
        </ul>
      </section>

      <section className="sc-section">
        <h3 className="sc-title">{he ? 'דוגמה: מניה שנקנתה בדולרים' : 'Example: a stock bought in dollars'}</h3>
        <p className="g-p">
          {he
            ? 'המס בישראל מחושב בשקלים. לכן גם שינוי בשער הדולר משנה את הרווח שעליו משלמים מס, גם אם המניה עצמה לא זזה.'
            : 'Israeli tax is worked out in shekels. So a change in the dollar rate changes the taxable gain, even if the stock itself did not move.'}
        </p>
        <div className="g-form">
          <NumField id="g-buyusd" label={he ? 'סכום הקנייה' : 'Bought for'} value={buyUSD} onChange={setBuyUSD} min={0} max={10_000_000} step={100} suffix="$" />
          <NumField id="g-buyrate" label={he ? 'שער הדולר בקנייה' : 'Dollar rate at purchase'} value={buyRate} onChange={setBuyRate} min={0.5} max={10} step={0.05} suffix="₪" />
          <NumField id="g-sellusd" label={he ? 'סכום המכירה' : 'Sold for'} value={sellUSD} onChange={setSellUSD} min={0} max={10_000_000} step={100} suffix="$" />
          <NumField id="g-sellrate" label={he ? 'שער הדולר במכירה' : 'Dollar rate at sale'} value={sellRate} onChange={setSellRate} min={0.5} max={10} step={0.05} suffix="₪" />
        </div>
        <dl className="trade-breakdown g-breakdown" aria-live="polite">
          <div><dt>{he ? 'עלות בשקלים' : 'Cost in shekels'}</dt><dd>{eq(buyUSD, buyRate, r.costILS)}</dd></div>
          <div><dt>{he ? 'תמורה בשקלים' : 'Proceeds in shekels'}</dt><dd>{eq(sellUSD, sellRate, r.proceedsILS)}</dd></div>
          <div><dt>{r.gainILS >= 0 ? (he ? 'רווח בשקלים' : 'Gain in shekels') : (he ? 'הפסד בשקלים' : 'Loss in shekels')}</dt><dd>{ils(Math.abs(r.gainILS), lang)}</dd></div>
          <div className="g-total"><dt>{he ? 'מס של 25%' : '25% tax'}</dt><dd>{ils(r.taxILS, lang)}</dd></div>
        </dl>
        {Math.abs(fxPart) >= 1 && (
          <p className="profile-note">
            {he
              ? fxPart > 0
                ? `הרווח במניה עצמה, ${usd(r.gainUSD)}, שווה ${ils(usdGainAtSell, lang)} בשער של היום. עוד ${ils(fxPart, lang)} מהרווח החייב במס באו מעליית הדולר.`
                : `הרווח במניה עצמה, ${usd(r.gainUSD)}, שווה ${ils(usdGainAtSell, lang)} בשער של היום. ירידת הדולר הקטינה את הרווח החייב במס ב-${ils(-fxPart, lang)}.`
              : fxPart > 0
                ? `The gain on the stock itself, ${usd(r.gainUSD)}, is worth ${ils(usdGainAtSell, lang)} at today's rate. Another ${ils(fxPart, lang)} of the taxable gain came from the dollar rising.`
                : `The gain on the stock itself, ${usd(r.gainUSD)}, is worth ${ils(usdGainAtSell, lang)} at today's rate. The dollar's fall cut the taxable gain by ${ils(-fxPart, lang)}.`}
          </p>
        )}
        <p className="sc-note">
          {he
            ? 'זה החישוב הבסיסי. בחוק יש כללים נוספים, למשל לגבי אינפלציה ולגבי חישוב במטבע חוץ במקרים מסוימים, והם יכולים לשנות את התוצאה. העמלות בקנייה ובמכירה מוכרות כהוצאה ומקטינות את הרווח.'
            : 'This is the basic calculation. The law has further rules, for example on inflation and on computing in foreign currency in some cases, which can change the result. Buy and sell commissions count as expenses and reduce the gain.'}
        </p>
      </section>
    </>
  );
}
