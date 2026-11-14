/** Translation keys of the unit types accepted by the API (modules/lots/lots.validation.ts LOT_TYPES). */
export const LOT_TYPE_KEYS: Record<string, string> = {
  appartement: "lotTypeApartment",
  duplex: "lotTypeDuplex",
  studio: "lotTypeStudio",
  villa: "lotTypeVilla",
  bureau: "lotTypeOffice",
  commerce: "lotTypeCommerce",
  local: "lotTypeHousing",
  parking: "lotTypeParking",
  cave: "lotTypeStorage",
  storage: "lotTypeStorage",
  box: "lotTypeBox",
  terrain: "lotTypeLand",
  autre: "lotTypeOther",
};

/** A unit type in the reader's language; an unknown code is shown as is rather than mislabelled. */
export const lotTypeLabel = (t: (key: string) => string, type: string | null | undefined) =>
  type ? (LOT_TYPE_KEYS[type] ? t(LOT_TYPE_KEYS[type]) : type) : "—";
