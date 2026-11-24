/**
 * Bounds for the query options, mirrored by `QuerySlides::query_args()` in
 * PHP, which enforces them — these only shape the editor controls.
 */
export const PER_PAGE = { min: 1, max: 20 };
export const OFFSET = { min: 0, max: 100 };
