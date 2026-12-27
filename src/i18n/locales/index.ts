import { EN_LOCALE } from '../en';
import { registerLocale } from '../index';
import type { SkyClockLocalePack } from '../types';
import { AR_LOCALE } from './ar';
import { BN_LOCALE } from './bn';
import { DE_LOCALE } from './de';
import { ES_LOCALE } from './es';
import { FR_LOCALE } from './fr';
import { HI_LOCALE } from './hi';
import { JA_LOCALE } from './ja';
import { PT_LOCALE } from './pt';
import { TR_LOCALE } from './tr';
import { UR_LOCALE } from './ur';
import { ZH_LOCALE } from './zh';

export {
  AR_LOCALE,
  BN_LOCALE,
  DE_LOCALE,
  ES_LOCALE,
  FR_LOCALE,
  HI_LOCALE,
  JA_LOCALE,
  PT_LOCALE,
  TR_LOCALE,
  UR_LOCALE,
  ZH_LOCALE,
};

export const ALL_LOCALES: readonly SkyClockLocalePack[] = [
  EN_LOCALE,
  UR_LOCALE,
  AR_LOCALE,
  ES_LOCALE,
  FR_LOCALE,
  DE_LOCALE,
  PT_LOCALE,
  ZH_LOCALE,
  JA_LOCALE,
  HI_LOCALE,
  TR_LOCALE,
  BN_LOCALE,
];

export function registerAllLocales(): void {
  for (const pack of ALL_LOCALES) {
    registerLocale(pack);
  }
}

registerAllLocales();
