// Languages below this share of a project's code are not shown.
const MIN_PERCENT = 10;

export const mainLanguages = (languages) =>
  (languages || []).filter(({ percent }) => percent >= MIN_PERCENT);

// Tags without the languages that are too small to show.
export const visibleTags = ({ tags, code_languages }) => {
  const hidden = new Set(
    (code_languages || [])
      .filter(({ percent }) => percent < MIN_PERCENT)
      .map(({ name }) => name.toLowerCase()),
  );
  return (tags || []).filter(({ name }) => !hidden.has(name.toLowerCase()));
};
