import { useState } from 'react';
import type { ComponentProps } from 'react';
import './phone-input.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  country?: string;
  disabled?: boolean;
};

/** country and its calling code: add the ones you need */
const CODES: Record<string, string> = Object.fromEntries('AE 971,AR 54,AT 43,AU 61,BE 32,BG 359,BR 55,CA 1,CH 41,CL 56,CN 86,CO 57,CZ 420,DE 49,DK 45,EE 372,EG 20,ES 34,FI 358,FR 33,GB 44,GR 30,HR 385,HU 36,ID 62,IE 353,IL 972,IN 91,IR 98,IS 354,IT 39,JP 81,KE 254,KR 82,LT 370,LU 352,LV 371,MA 212,MX 52,MY 60,NG 234,NL 31,NO 47,NZ 64,PH 63,PK 92,PL 48,PT 351,RO 40,RS 381,SA 966,SE 46,SG 65,SI 386,SK 421,TH 66,TN 216,TR 90,UA 380,US 1,VN 84,ZA 27'.split(',').map((c) => c.split(' ')));

/** The value is one text with the calling code, such as "+4917012345". */
export function PhoneInput({ value, onChange, country = 'US', disabled, ...rest }: Props) {
  const [picked, setPicked] = useState('');
  const fits = (c: string) => !!CODES[c] && value.startsWith('+' + CODES[c]);
  const now = !value ? (CODES[picked] ? picked : CODES[country] ? country : 'US') : [picked, country, ...Object.keys(CODES).sort((a, b) => CODES[b].length - CODES[a].length)].find(fits) ?? 'US';
  const number = value.startsWith('+' + CODES[now]) ? value.slice(CODES[now].length + 1) : value;
  const set = (c: string, n: string) => { const digits = n.replace(/\D/g, '').replace(/^0+/, ''); onChange(digits ? '+' + CODES[c] + digits : ''); };
  return (
    <div {...rest} role="group" className="phone-input">
      <select aria-label="Country code" disabled={disabled} value={now} onChange={(e) => { setPicked(e.target.value); set(e.target.value, number); }}>
        {Object.keys(CODES).map((c) => <option key={c} value={c}>{c} +{CODES[c]}</option>)}
      </select>
      <input type="tel" aria-label="Phone number" autoComplete="tel-national" placeholder="170 12345" disabled={disabled} value={number} onChange={(e) => set(now, e.target.value)} />
    </div>
  );
}
