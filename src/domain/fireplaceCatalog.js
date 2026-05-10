import catalogSeed from "../data/fireplaceInserts.json";

export const fireplaceInserts = catalogSeed.products;

export const glazingTypes = [
  "Ravna zasteklitev",
  "Kotna zasteklitev",
  "Tristranska zasteklitev",
  "Tunelska zasteklitev",
];

export const powerRanges = [
  { id: "all", label: { en: "All power ranges", sl: "Vse moci" }, min: 0, max: Infinity },
  { id: "compact", label: { en: "Up to 8 kW", sl: "Do 8 kW" }, min: 0, max: 8 },
  { id: "medium", label: { en: "8-10 kW", sl: "8-10 kW" }, min: 8, max: 10 },
  { id: "large", label: { en: "10 kW and more", sl: "10 kW in vec" }, min: 10, max: Infinity },
];

const normalize = (value = "") => value.toString().toLowerCase();

export const formatPriceRange = (product) => {
  if (!product?.priceRange) {
    return "Za svetovanje";
  }

  const formatter = new Intl.NumberFormat("sl-SI", {
    currency: product.priceRange.currency,
    maximumFractionDigits: 0,
    style: "currency",
  });

  return `${formatter.format(product.priceRange.min)} - ${formatter.format(product.priceRange.max)}`;
};

export const filterFireplaces = (products, filters) => {
  const query = normalize(filters.query);
  const powerRange = powerRanges.find((range) => range.id === filters.powerRange) ?? powerRanges[0];

  return products.filter((product) => {
    if (filters.glazingType !== "all" && product.glazingType !== filters.glazingType) {
      return false;
    }

    if (filters.powerRange !== "all") {
      const power = product.powerKw;
      if (!power || power < powerRange.min || power > powerRange.max) {
        return false;
      }
    }

    if (!query) {
      return true;
    }

    return [product.name, product.openingSize, product.description, product.glazingType]
      .filter(Boolean)
      .some((value) => normalize(value).includes(query));
  });
};

export const buildFeasibilityWarnings = ({ intake, product }) => {
  const warnings = [];

  if (!intake.hasChimney || intake.hasChimney === "unknown") {
    warnings.push("Stanje dimnika mora preveriti svetovalec pred pripravo koncne ponudbe.");
  }

  if (intake.hasRecuperation === "yes") {
    warnings.push("Pri hisah z rekuperacijo je treba preveriti zrakotesnost kurišča in dovod zraka.");
  }

  if (!intake.roomSize) {
    warnings.push("Za boljso oceno moci manjka okvirna velikost prostora.");
  }

  if (product?.powerKw && intake.roomSize) {
    const roomSize = Number(intake.roomSize);
    if (roomSize > 65 && product.powerKw < 8) {
      warnings.push("Izbran vlozek je lahko premajhne moci za navedeno velikost prostora.");
    }
  }

  if (!product?.airIntake) {
    warnings.push("Podatek o dovodu zraka ni zanesljivo zajet iz kataloga in zahteva preverjanje.");
  }

  if (!product?.chimney) {
    warnings.push("Podatek o dimniku ni zanesljivo zajet iz kataloga in zahteva preverjanje.");
  }

  return warnings;
};
