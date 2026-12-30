import { differenceInYears, parseISO } from "date-fns";

const ADULT_AGE = 18;

/** Anos completos em um dia. As duas datas são AAAA-MM-DD, sem fuso. */
export const ageOn = (birthDate: string, day: string) => differenceInYears(parseISO(day), parseISO(birthDate));

export const isMinorOn = (birthDate: string, day: string) => ageOn(birthDate, day) < ADULT_AGE;
