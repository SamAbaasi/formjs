import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './id-document.css';

type Option = { value: string; label: string };
type Document = { kind: string; number: string; country: string; expires: string };
/** "de", "pt-BR"; English when it is not a language */
const known = (language: string) => { try { return Intl.getCanonicalLocales(language)[0] || 'en'; } catch { return 'en'; } };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Document | null;
  onChange: (value: Document | null) => void;
  options: Option[];
  monthsLeft?: number;
  language?: string;
  disabled?: boolean;
};

/** the codes of ISO 3166; the names come from the browser */
const CODES = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
const day = (d: Date) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

/** A passport or a card. The value stays empty until all four parts are there and the document is still valid. */
export function IdDocument({ value, onChange, options, monthsLeft = 0, language = 'en', disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const names = new Intl.DisplayNames([known(language)], { type: 'region' }), countries = CODES.map((code) => ({ code, name: names.of(code) || code })).sort((a, b) => a.name.localeCompare(b.name, known(language)));
  const d = now ?? { kind: options[0]?.value ?? '', number: '', country: '', expires: '' };
  const [today] = useState(() => new Date()), needed = day(new Date(today.getFullYear(), today.getMonth() + monthsLeft, today.getDate()));
  const set = (part: Partial<Document>) => {
    const next = { ...d, ...part };
    setNow(next);
    sent.current = Object.values(next).every(Boolean) && next.expires >= needed ? next : null;
    onChange(sent.current);
  };
  return (
    <div {...rest} role="group" className="id-document">
      <label>Document<select disabled={disabled} value={d.kind} onChange={(e) => set({ kind: e.target.value })}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
      <label>Number<input type="text" autoComplete="off" disabled={disabled} value={d.number} onChange={(e) => set({ number: e.target.value.toUpperCase().replace(/\s/g, '') })} /></label>
      <label>Country<select disabled={disabled} value={d.country} onChange={(e) => set({ country: e.target.value })}><option value="" />{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
      <label>Valid until<input type="date" disabled={disabled} value={d.expires} onChange={(e) => set({ expires: e.target.value })} /></label>
      {d.expires > '1000' && d.expires < needed && <p role="alert" className="wrong">{d.expires < day(today) ? 'This document has expired.' : `It has to be valid for ${monthsLeft} more months.`}</p>}
    </div>
  );
}
