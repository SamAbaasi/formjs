import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './tax-residences.css';

type Residence = { country: string; number: string; reason: string };
/** "de", "pt-BR"; English when it is not a language */
const known = (language: string) => { try { return Intl.getCanonicalLocales(language)[0] || 'en'; } catch { return 'en'; } };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Residence[];
  onChange: (value: Residence[]) => void;
  most?: number;
  language?: string;
  disabled?: boolean;
};

/** the codes of ISO 3166; the names come from the browser */
const CODES = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');

/** Every country where somebody pays tax, with the number there, or why there is none. */
export function TaxResidences({ value, onChange, most = 5, language = 'en', disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const names = new Intl.DisplayNames([known(language)], { type: 'region' }), countries = CODES.map((code) => ({ code, name: names.of(code) || code })).sort((a, b) => a.name.localeCompare(b.name, known(language)));
  const rows = now.length ? now : [{ country: '', number: '', reason: '' }];
  const send = (next: Residence[]) => { setNow(next); sent.current = next.filter((r) => r.country && (r.number.trim() || r.reason.trim())); onChange(sent.current); };
  const set = (i: number, part: Partial<Residence>) => send(rows.map((r, k) => (k === i ? { ...r, ...part } : r)));
  return (
    <div {...rest} role="group" className="tax-residences">
      {rows.map((r, i) => (
        <div key={i}>
          <select aria-label={`Country ${i + 1}`} disabled={disabled} value={r.country} onChange={(e) => set(i, { country: e.target.value })}>
            <option value="">Country</option>
            {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
          <input type="text" aria-label={`Tax number ${i + 1}`} placeholder="Tax number" disabled={disabled} value={r.number} onChange={(e) => set(i, { number: e.target.value })} />
          {rows.length > 1 && <button type="button" className="drop" aria-label={`Remove country ${i + 1}`} disabled={disabled} onClick={() => send(rows.filter((_, k) => k !== i))}>×</button>}
          {r.country && !r.number.trim() && <input type="text" className="why" aria-label={`Why is there no number ${i + 1}`} placeholder="No number? Say why." disabled={disabled} value={r.reason} onChange={(e) => set(i, { reason: e.target.value })} />}
        </div>
      ))}
      {rows.length < most && <button type="button" className="add" disabled={disabled} onClick={() => send([...rows, { country: '', number: '', reason: '' }])}>Add a country</button>}
    </div>
  );
}
