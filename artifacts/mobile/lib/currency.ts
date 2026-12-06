/**
 * Unit written after an amount: Arabic screens use « د.م. » (as the Intl ar-MA currency format
 * does), the other languages the ISO code « MAD ». Several screens hard-coded « MAD » in Arabic.
 */
export const currencyUnit = (lang: string): string => (lang === "ar" ? "د.م." : "MAD");

/** « MAD/j », « MAD/day », « د.م./يوم »… for daily rates. */
export const perDayUnit = (lang: string): string =>
  lang === "ar" ? "د.م./يوم" : lang === "en" ? "MAD/day" : lang === "es" ? "MAD/día" : "MAD/j";

/** « MAD/mois », « MAD/an », « د.م./شهر »… for subscription prices. */
export const perPeriodUnit = (lang: string, period: "month" | "year"): string => {
  if (lang === "ar") return period === "year" ? "د.م./سنة" : "د.م./شهر";
  if (lang === "en") return period === "year" ? "MAD/year" : "MAD/month";
  if (lang === "es") return period === "year" ? "MAD/año" : "MAD/mes";
  return period === "year" ? "MAD/an" : "MAD/mois";
};
