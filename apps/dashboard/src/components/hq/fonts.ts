// The mock's typefaces, loaded only for HQ.
import { Instrument_Sans, Instrument_Serif } from 'next/font/google';

export const hqSans = Instrument_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-hq-sans' });
export const hqSerif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], display: 'swap', variable: '--font-hq-serif' });
