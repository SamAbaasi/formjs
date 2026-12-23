import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './iban-input.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  countries?: string;
  disabled?: boolean;
};

/** how long an IBAN is in each country */
const LENGTH = 'AD24 AE23 AL28 AT20 AZ28 BA20 BE16 BG22 BH22 BI27 BR29 BY28 CH21 CR22 CY28 CZ24 DE22 DJ27 DK18 DO28 EE20 EG29 ES24 FI18 FK18 FO18 FR27 GB22 GE22 GI23 GL18 GR27 GT28 HN28 HR21 HU28 IE22 IL23 IQ23 IR26 IS26 IT27 JO30 KW30 KZ20 LB28 LC32 LI21 LT20 LU20 LV21 LY25 MC27 MD24 ME22 MK19 MN20 MR27 MT31 MU30 NI28 NL18 NO15 OM23 PK24 PL28 PS29 PT25 QA29 RO24 RS22 RU33 SA24 SC31 SD18 SE24 SI19 SK24 SM27 SO23 ST25 SV28 TL23 TN24 TR26 UA29 VA22 VG24 XK20 YE30';
const tidy = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');
const group = (iban: string) => iban.replace(/(.{4})(?=.)/g, '$1 ');
/** ISO 13616: letters count as 10 to 35, and the rest of a division by 97 is 1 */
const rest97 = (text: string) => [...text].reduce((rest, c) => Number(`${rest}${parseInt(c, 36)}`) % 97, 0);
const wrong = (iban: string, countries: string) => {
  if (!iban) return '';
  const country = iban.slice(0, 2), long = Number(LENGTH.split(' ').find((l) => l.startsWith(country))?.slice(2));
  if (!long || iban.length < 2) return `An IBAN does not start with ${country}.`;
  if (countries && !countries.toUpperCase().includes(country)) return `Only an account in ${countries.toUpperCase()} is possible here.`;
  if (iban.length !== long) return `This IBAN is too ${iban.length < long ? 'short' : 'long'}: ${country} has ${long} characters, not ${iban.length}.`;
  return rest97(iban.slice(4) + iban.slice(0, 4)) === 1 ? '' : 'This IBAN has a typing error.';
};

/** The value stays empty until the IBAN is right. It checks the number, not that the account exists. */
export function IbanInput({ value, onChange, countries = '', disabled, ...rest }: Props) {
  const [text, setText] = useState(group(value)), [left, setLeft] = useState(false), sent = useRef(value);
  // a value from outside
  useEffect(() => { if (value !== sent.current) { sent.current = value; setText(group(value)); } }, [value]);
  const clean = tidy(text), error = wrong(clean, countries);
  const set = (typed: string) => { const next = tidy(typed); setText(typed); sent.current = wrong(next, countries) ? '' : next; onChange(sent.current); };
  return (
    <div className="iban-input">
      <div>
        <input {...rest} type="text" placeholder="DE89 3704 0044 0532 0130 00" autoCapitalize="characters" spellCheck={false} disabled={disabled} value={text} aria-invalid={left && error ? true : rest['aria-invalid']} onFocus={() => setLeft(false)} onChange={(e) => set(e.target.value)} onBlur={() => { setLeft(true); setText(group(clean)); }} />
        {clean && !error && <span aria-hidden="true">✓</span>}
      </div>
      {left && error && <p role="alert">{error}</p>}
    </div>
  );
}
