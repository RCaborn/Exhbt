/** The most the roadmap builder takes in each field (also the measuring script's heavy roadmap input). A file of its own, so that the ads page doesn't bring the schemas' library with it. */
export const ROADMAP_INPUT_MAX = { targetRole: 300, advert: 8_000, cvText: 20_000, situationDetail: 200, education: 1_000, skills: 1_000 } as const;
