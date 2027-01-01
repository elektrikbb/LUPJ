// The traditional German word classes plus finer distinctions used by learners.
const groups = {
  Wortarten: [
    "Nomen",
    "Verb",
    "Adjektiv",
    "Adverb",
    "Artikel",
    "Pronomen",
    "Numerale",
    "Präposition",
    "Konjunktion",
    "Interjektion",
    "Partikel",
    "Determinativ",
    "Grundform (Lemma)",
    "Stammwort",
  ],
  "Nomen und Genus": [
    "Maskulin (der)",
    "Feminin (die)",
    "Neutrum (das)",
    "Eigenname",
    "Substantivierung",
    "Substantiviertes Adjektiv",
    "Pluralwort",
  ],
  Verben: [
    "Vollverb",
    "Hilfsverb",
    "Modalverb",
    "Kopulaverb",
    "Reflexiv",
    "Trennbar",
    "Untrennbar",
    "Stark",
    "Schwach",
    "Gemischt",
    "Transitiv",
    "Intransitiv",
    "Infinitiv",
    "Partizip I",
    "Partizip II",
  ],
  "Artikel und Pronomen": [
    "Bestimmter Artikel",
    "Unbestimmter Artikel",
    "Negativartikel",
    "Possessivartikel",
    "Personalpronomen",
    "Reflexivpronomen",
    "Possessivpronomen",
    "Demonstrativpronomen",
    "Relativpronomen",
    "Interrogativpronomen",
    "Indefinitpronomen",
    "Reziprokpronomen",
  ],
  Zahlwörter: [
    "Kardinalzahl",
    "Ordinalzahl",
    "Bruchzahl",
    "Vervielfältigungszahl",
  ],
  "Adverbien und Partikeln": [
    "Lokaladverb",
    "Temporaladverb",
    "Modaladverb",
    "Kausaladverb",
    "Pronominaladverb",
    "Konjunktionaladverb",
    "Interrogativadverb",
    "Modalpartikel",
    "Gradpartikel",
    "Fokuspartikel",
    "Negationspartikel",
    "Antwortpartikel",
    "Infinitivpartikel",
  ],
  "Verbindungen und Verhältniswörter": [
    "Subjunktion",
    "Nebenordnend",
    "Wechselpräposition",
    "Postposition",
    "Zirkumposition",
    "Mit Akkusativ",
    "Mit Dativ",
    "Mit Genitiv",
  ],
  "Kasus (grammatical case)": ["Nominativ", "Akkusativ", "Dativ", "Genitiv"],
  "Weitere Einträge": [
    "Abkürzung",
    "Präfix",
    "Suffix",
    "Redewendung",
    "Wortgruppe",
    "Sonstiges",
  ],
};
export function wordTypes(container, changed) {
  const summary = container.querySelector("span");
  const inputs = [];
  const sections = [];
  for (const [name, values] of Object.entries(groups)) {
    const section = document.createElement("details");
    const heading = document.createElement("summary");
    const count = document.createElement("small");
    heading.append(name, count);
    const group = document.createElement("fieldset");
    group.setAttribute("aria-label", name);
    section.append(heading, group);
    sections.push({ group, count });
    for (const value of values) {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = value;
      label.append(input, value);
      inputs.push(input);
      group.append(label);
    }
    container.append(section);
  }
  const get = () => inputs.filter((i) => i.checked).map((i) => i.value);
  const update = () => {
    summary.textContent = get().join(" · ") || "Choose one or more";
    for (const { group, count } of sections) {
      const selected = group.querySelectorAll("input:checked").length;
      count.textContent = selected || "";
      count.hidden = !selected;
    }
  };
  container.addEventListener("change", () => {
    update();
    changed();
  });
  return {
    get,
    set(values = []) {
      for (const i of inputs) i.checked = values.includes(i.value);
      update();
    },
  };
}
