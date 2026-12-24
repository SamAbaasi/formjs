import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './country-select.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  language?: string;
  first?: string;
  only?: string;
  disabled?: boolean;
};

/** the codes of ISO 3166; the names come from the browser */
const CODES = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
/** "de", "pt-BR"; English when it is not a language */
const known = (language: string) => { try { return Intl.getCanonicalLocales(language)[0] || 'en'; } catch { return 'en'; } };
const nameOf = (code: string, language: string) => (code ? new Intl.DisplayNames([known(language)], { type: 'region' }).of(code) || code : '');

/** Type a name or its two letters. The value is the code, such as "NL". */
export function CountrySelect({ value, onChange, language = 'en', first = '', only = '', disabled, ...rest }: Props) {
  const [text, setText] = useState(nameOf(value, language)), [left, setLeft] = useState(false), sent = useRef(value), id = useId();
  const listed = (code: string, list: string) => list.toUpperCase().includes(code);
  const countries = CODES.filter((c) => !only || listed(c, only)).map((code) => ({ code, name: nameOf(code, language) }))
    .sort((a, b) => Number(listed(b.code, first)) - Number(listed(a.code, first)) || a.name.localeCompare(b.name, known(language)));
  // a value from outside
  useEffect(() => { if (value !== sent.current) { sent.current = value; setText(nameOf(value, language)); } }, [value, language]);
  const find = (typed: string) => { const t = typed.trim().toLowerCase(); return countries.find((c) => c.name.toLowerCase() === t || c.code.toLowerCase() === t)?.code ?? ''; };
  const set = (typed: string) => { setText(typed); sent.current = find(typed); onChange(sent.current); };
  return (
    <div className="country-select">
      <input {...rest} type="text" list={id} autoComplete="off" placeholder="Type to find" disabled={disabled} value={text} onFocus={() => setLeft(false)} onChange={(e) => set(e.target.value)} onBlur={() => { setLeft(true); if (value) setText(nameOf(value, language)); }} />
      <datalist id={id}>{countries.map((c) => <option key={c.code} value={c.name}>{c.code}</option>)}</datalist>
      {left && text && !value && <p role="alert">Choose a country from the list.</p>}
    </div>
  );
}
