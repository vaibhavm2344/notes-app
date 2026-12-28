export const NO_FILTERS = { from: "", to: "", withArchive: false };

export const countFilters = ({ from, to, withArchive }) => (from || to ? 1 : 0) + (withArchive ? 1 : 0);
